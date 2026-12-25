import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import { internal } from './_generated/api'
import type { MutationCtx, QueryCtx } from './_generated/server'
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from './_generated/server'
import { currentUser, patronOf, requirePatron } from './access'
import { tellAboutOrder } from './emails'
import { restingAvailability } from './model'
import { deliverTo, orderStatus } from './schema'
import {
  ARRIVES_WITHIN_MS,
  CHECKOUT_MS,
  HOLD_MS,
  SEND_WITHIN_MS,
  buyingOpen,
  galleryShare,
} from './stripe'
import { text } from './studio'

/**
 * Where an order stands. Everything here is a transaction on our own data;
 * `payments.ts` does the talking to Stripe.
 *
 *   awaitingPayment > paid > sent > arrived, and then the artist is paid
 *
 * An order can turn to `refundDue` until it has arrived, and never after. So
 * the money for one order only ever goes one way.
 */

type Order = Doc<'orders'>

/** Somebody has to sort something out before the money can move. */
const isPaused = (order: Order) =>
  order.problem !== undefined || order.disputed === true

/**
 * Hold an artwork while one patron pays. Convex runs each mutation as a single
 * transaction, so two patrons can never hold the same artwork.
 */
export const hold = internalMutation({
  args: { slug: v.string() },
  returns: v.object({
    orderId: v.id('orders'),
    title: v.string(),
    artist: v.string(),
    email: v.string(),
    amountCents: v.number(),
  }),
  handler: async (ctx, args) => {
    if (!buyingOpen()) throw new ConvexError('Buying online isn’t open yet.')
    const patron = await requirePatron(ctx)

    const artwork = await ctx.db
      .query('artworks')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .unique()
    if (
      !artwork?.onShow ||
      artwork.availability !== 'available' ||
      artwork.priceCents === undefined
    ) {
      throw new ConvexError('Someone got there first. This one isn’t for sale now.')
    }

    const artist = await ctx.db.get('artists', artwork.artistId)
    if (artist?.userId === patron.userId) {
      throw new ConvexError('This one is your own work.')
    }
    if (!artist?.payoutsReady) {
      throw new ConvexError('The artist can’t be paid yet, so it can’t be bought.')
    }

    // One at a time, or someone could keep the whole gallery off sale for free.
    const holding = await ctx.db
      .query('orders')
      .withIndex('by_patron_and_status', (q) =>
        q.eq('patronId', patron._id).eq('status', 'awaitingPayment'),
      )
      .first()
    if (holding) {
      throw new ConvexError(
        'You’re already holding another artwork. Pay for it or let it go first.',
      )
    }

    const holdEndsAt = Date.now() + HOLD_MS
    const amountCents = artwork.priceCents
    const orderId = await ctx.db.insert('orders', {
      artworkId: artwork._id,
      artistId: artist._id,
      patronId: patron._id,
      buyerName: patron.name,
      buyerEmail: patron.email,
      amountCents,
      galleryCents: galleryShare(amountCents),
      status: 'awaitingPayment',
      holdEndsAt,
    })
    await ctx.db.patch('artworks', artwork._id, { availability: 'reserved' })
    await ctx.scheduler.runAt(holdEndsAt, internal.orders.release, {
      orderId,
      status: 'expired',
    })
    return {
      orderId,
      title: artwork.title,
      artist: artist.name,
      email: patron.email,
      amountCents,
    }
  },
})

export const saveCheckout = internalMutation({
  args: {
    orderId: v.id('orders'),
    checkout: v.object({ id: v.string(), url: v.string() }),
  },
  returns: v.null(),
  handler: async (ctx, { orderId, checkout }) => {
    await ctx.db.patch('orders', orderId, { checkout })
    return null
  },
})

/** Put the artwork back on sale, unless the order has moved on already. */
export const release = internalMutation({
  args: {
    orderId: v.id('orders'),
    status: v.union(v.literal('expired'), v.literal('cancelled')),
  },
  returns: v.null(),
  handler: async (ctx, { orderId, status }) => {
    const order = await ctx.db.get('orders', orderId)
    if (order?.status !== 'awaitingPayment') return null
    await ctx.db.patch('orders', orderId, { status })
    const artwork = await ctx.db.get('artworks', order.artworkId)
    if (artwork) {
      await ctx.db.patch('artworks', artwork._id, {
        availability: restingAvailability(artwork.priceCents),
      })
    }
    if (order.auctionId) {
      await ctx.db.patch('auctions', order.auctionId, { status: 'unpaid' })
      await tellAboutOrder(ctx, orderId, 'unpaid')
    }
    return null
  },
})

/** The order, if it belongs to whoever is asking. */
async function ownOrder(ctx: QueryCtx, orderId: string) {
  const user = await currentUser(ctx)
  const patron = user && (await patronOf(ctx, user._id))
  const id = patron && ctx.db.normalizeId('orders', orderId)
  const order = id && (await ctx.db.get('orders', id))
  return order && order.patronId === patron._id ? order : null
}

async function requireOwnOrder(ctx: QueryCtx, orderId: string) {
  const order = await ownOrder(ctx, orderId)
  // Someone else's order looks the same as one that doesn't exist.
  if (!order) throw new ConvexError('That order isn’t yours.')
  return order
}

/** An order somebody won but couldn't be charged for, so they can pay it. */
export const ownWin = internalQuery({
  args: { orderId: v.id('orders') },
  returns: v.object({
    orderId: v.id('orders'),
    title: v.string(),
    artist: v.string(),
    email: v.string(),
    amountCents: v.number(),
    checkoutId: v.optional(v.string()),
  }),
  handler: async (ctx, { orderId }) => {
    const order = await requireOwnOrder(ctx, orderId)
    if (order.status !== 'awaitingPayment' || !order.chargeFailedAt) {
      throw new ConvexError('There’s nothing to pay on this order.')
    }
    const [artwork, artist] = await Promise.all([
      ctx.db.get('artworks', order.artworkId),
      ctx.db.get('artists', order.artistId),
    ])
    return {
      orderId,
      title: artwork?.title ?? 'An artwork',
      artist: artist?.name ?? 'an artist',
      email: order.buyerEmail,
      amountCents: order.amountCents,
      checkoutId: order.checkout?.id,
    }
  },
})

/** What to charge a winner, or null once it's been settled either way. */
export const winToCharge = internalQuery({
  args: { orderId: v.id('orders') },
  returns: v.union(
    v.null(),
    v.object({
      title: v.string(),
      amountCents: v.number(),
      customer: v.optional(v.string()),
      card: v.optional(v.string()),
    }),
  ),
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get('orders', orderId)
    if (
      !order?.auctionId ||
      order.status !== 'awaitingPayment' ||
      order.chargeFailedAt
    ) {
      return null
    }
    const [patron, artwork] = await Promise.all([
      ctx.db.get('patrons', order.patronId),
      ctx.db.get('artworks', order.artworkId),
    ])
    return {
      title: artwork?.title ?? 'An artwork',
      amountCents: order.amountCents,
      customer: patron?.stripeCustomerId,
      card: order.cardId,
    }
  },
})

export const markChargeFailed = internalMutation({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get('orders', orderId)
    if (order?.status !== 'awaitingPayment' || order.chargeFailedAt) return null
    await ctx.db.patch('orders', orderId, { chargeFailedAt: Date.now() })
    await tellAboutOrder(ctx, orderId, 'refused')
    return null
  },
})

/** The payment page of the caller's own order, while it can still be paid. */
export const ownCheckout = internalQuery({
  args: { orderId: v.string() },
  returns: v.object({
    orderId: v.id('orders'),
    checkoutId: v.union(v.null(), v.string()),
    won: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const order = await requireOwnOrder(ctx, args.orderId)
    const canPay = order.status === 'awaitingPayment'
    return {
      orderId: order._id,
      checkoutId: (canPay && order.checkout?.id) || null,
      won: order.auctionId !== undefined,
    }
  },
})

export const buyingIsOpen = query({
  args: {},
  returns: v.boolean(),
  handler: async () => buyingOpen(),
})

const howCharged = (order: Order) =>
  order.chargeFailedAt ? ('refused' as const) : ('charging' as const)

/** A patron's own order. Nobody else can read it. */
export const get = query({
  args: { orderId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      id: v.id('orders'),
      status: orderStatus,
      amountCents: v.number(),
      /** Stripe's payment page, and when it closes. */
      payAt: v.optional(v.string()),
      payBy: v.number(),
      /** Set when they won it: whether their card still has to go through. */
      won: v.optional(v.union(v.literal('charging'), v.literal('refused'))),
      /** When they get their money back if the artist hasn't sent it. */
      sendBy: v.optional(v.number()),
      deliverTo: v.optional(deliverTo),
      tracking: v.optional(v.string()),
      problem: v.optional(v.string()),
      /** When it counts as arrived if the patron says nothing. */
      settlesAt: v.optional(v.number()),
      artwork: v.union(v.null(), v.object({ title: v.string(), slug: v.string() })),
      artist: v.union(v.null(), v.string()),
    }),
  ),
  handler: async (ctx, args) => {
    const order = await ownOrder(ctx, args.orderId)
    if (!order) return null
    const [artwork, artist] = await Promise.all([
      ctx.db.get('artworks', order.artworkId),
      ctx.db.get('artists', order.artistId),
    ])
    return {
      id: order._id,
      status: order.status,
      amountCents: order.amountCents,
      payAt: order.status === 'awaitingPayment' ? order.checkout?.url : undefined,
      payBy: order.auctionId
        ? order.holdEndsAt
        : order.holdEndsAt - HOLD_MS + CHECKOUT_MS,
      won: order.auctionId && howCharged(order),
      sendBy: order.paidAt && order.paidAt + SEND_WITHIN_MS,
      deliverTo: order.deliverTo,
      tracking: order.tracking,
      problem: order.problem,
      settlesAt:
        order.sentAt && !isPaused(order)
          ? order.sentAt + ARRIVES_WITHIN_MS
          : undefined,
      artwork: artwork && { title: artwork.title, slug: artwork.slug },
      artist: artist && artist.name,
    }
  },
})

/**
 * Record a confirmed payment. Stripe can send the same confirmation more than
 * once, and it can arrive after the hold has run out.
 */
export const markPaid = internalMutation({
  args: {
    /** Whatever the payment says it's for. It could be from another shop. */
    orderId: v.string(),
    paymentReference: v.string(),
    amountCents: v.number(),
    deliverTo: v.optional(deliverTo),
  },
  returns: v.null(),
  handler: async (ctx, { paymentReference, amountCents, ...args }) => {
    const id = ctx.db.normalizeId('orders', args.orderId)
    const order = id && (await ctx.db.get('orders', id))
    // Already recorded, or nothing to do with the gallery.
    if (!order || order.paymentReference) return null
    if (amountCents !== order.amountCents) {
      throw new Error(`Order ${order._id} was paid with the wrong amount.`)
    }

    const artwork = await ctx.db.get('artworks', order.artworkId)
    const stillTheirs =
      order.status === 'awaitingPayment' ||
      (artwork?.availability === 'available' && artwork.onShow)

    await ctx.db.patch('orders', order._id, {
      status: stillTheirs ? 'paid' : 'refundDue',
      paymentReference,
      deliverTo: args.deliverTo ?? order.deliverTo,
      paidAt: stillTheirs ? Date.now() : undefined,
    })
    if (stillTheirs) {
      await ctx.db.patch('artworks', order.artworkId, { availability: 'sold' })
      await tellAboutOrder(ctx, order._id, 'paid')
    } else {
      await ctx.scheduler.runAfter(0, internal.payments.refund, {
        orderId: order._id,
      })
    }
    return null
  },
})

/** The patron has it, so the artist gets paid. There's no way back from here. */
export const confirmArrival = mutation({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }) => {
    await arrive(ctx, await requireOwnOrder(ctx, orderId))
    return null
  },
})

export async function arrive(ctx: MutationCtx, order: Order) {
  if (order.status === 'arrived') return
  if (order.status !== 'sent') throw new ConvexError('It hasn’t been sent yet.')
  await ctx.db.patch('orders', order._id, {
    status: 'arrived',
    problem: undefined,
    arrivedAt: Date.now(),
  })
  await ctx.scheduler.runAfter(0, internal.payments.payArtist, {
    orderId: order._id,
  })
}

/** Something's wrong, so the money stays put until the gallery settles it. */
export const reportProblem = mutation({
  args: { orderId: v.id('orders'), problem: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const order = await requireOwnOrder(ctx, args.orderId)
    if (order.status !== 'paid' && order.status !== 'sent') {
      throw new ConvexError('This order is already settled.')
    }
    const problem = text('What’s wrong', args.problem, 1000)
    await ctx.db.patch('orders', order._id, { problem })
    // Saying it again only changes what the pages show.
    if (!order.problem) await tellAboutOrder(ctx, order._id, 'problem')
    return null
  },
})

/**
 * Undo a sale and give the patron all of their money back. The artwork isn't
 * for sale until its artist gives it a price again, since it may be damaged or
 * still in the post.
 */
export async function giveBack(ctx: MutationCtx, order: Order) {
  if (order.status !== 'paid' && order.status !== 'sent') {
    throw new ConvexError('It’s too late to refund this one here.')
  }
  if (order.disputed) {
    throw new ConvexError('The patron’s bank is already deciding this one.')
  }
  await ctx.db.patch('orders', order._id, { status: 'refundDue' })
  await takeOffSale(ctx, order.artworkId)
  await ctx.scheduler.runAfter(0, internal.payments.refund, {
    orderId: order._id,
  })
}

async function takeOffSale(ctx: MutationCtx, artworkId: Id<'artworks'>) {
  const artwork = await ctx.db.get('artworks', artworkId)
  if (artwork?.availability !== 'sold') return
  await ctx.db.patch('artworks', artworkId, {
    availability: 'notForSale',
    priceCents: undefined,
  })
}

const byPayment = (ctx: QueryCtx, paymentReference: string) =>
  ctx.db
    .query('orders')
    .withIndex('by_payment', (q) => q.eq('paymentReference', paymentReference))
    .unique()

/** Stripe says the money went back, whether we asked or the gallery did there. */
export const markRefunded = internalMutation({
  args: { paymentReference: v.string() },
  returns: v.null(),
  handler: async (ctx, { paymentReference }) => {
    const order = await byPayment(ctx, paymentReference)
    if (!order || order.status === 'refunded') return null
    // A refund that was due has already dealt with the artwork.
    if (order.status !== 'refundDue') await takeOffSale(ctx, order.artworkId)
    await ctx.db.patch('orders', order._id, { status: 'refunded', disputed: undefined })
    await tellAboutOrder(ctx, order._id, 'refunded')
    return null
  },
})

export const setDisputed = internalMutation({
  args: { paymentReference: v.string(), disputed: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { paymentReference, disputed }) => {
    const order = await byPayment(ctx, paymentReference)
    if (order) await ctx.db.patch('orders', order._id, { disputed: disputed || undefined })
    return null
  },
})

const canPayOut = (order: Order) =>
  order.status === 'arrived' && !order.paidOutAt && !order.disputed

/** What the artist is owed for an order, or null when nothing is due. */
export const payoutDue = internalQuery({
  args: { orderId: v.id('orders') },
  returns: v.union(
    v.null(),
    v.object({
      paymentReference: v.string(),
      stripeAccountId: v.string(),
      shareCents: v.number(),
    }),
  ),
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get('orders', orderId)
    if (!order?.paymentReference || !canPayOut(order)) return null
    const artist = await ctx.db.get('artists', order.artistId)
    if (!artist?.stripeAccountId) return null
    return {
      paymentReference: order.paymentReference,
      stripeAccountId: artist.stripeAccountId,
      shareCents: order.amountCents - order.galleryCents,
    }
  },
})

export const markPaidOut = internalMutation({
  args: { orderId: v.id('orders'), payoutReference: v.string() },
  returns: v.null(),
  handler: async (ctx, { orderId, payoutReference }) => {
    const order = await ctx.db.get('orders', orderId)
    if (!order || order.paidOutAt) return null
    await ctx.db.patch('orders', orderId, { payoutReference, paidOutAt: Date.now() })
    await tellAboutOrder(ctx, orderId, 'paidOut')
    return null
  },
})

export const refundOwed = internalQuery({
  args: { orderId: v.id('orders') },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get('orders', orderId)
    return (order?.status === 'refundDue' && order.paymentReference) || null
  },
})

/** Orders that aren't finished with, oldest first. */
export const stillHolding = (
  ctx: QueryCtx,
  status: 'awaitingPayment' | 'paid' | 'sent' | 'arrived' | 'refundDue',
) =>
  ctx.db
    .query('orders')
    .withIndex('by_standing', (q) =>
      q.eq('status', status).eq('paidOutAt', undefined),
    )
    .take(200)

/**
 * Runs every hour. It moves on whatever everyone has forgotten about, so the
 * gallery never holds money for long, and tries again where Stripe didn't
 * answer. Paying and refunding can both be repeated safely.
 */
export const settle = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now()

    for (const order of await stillHolding(ctx, 'awaitingPayment')) {
      if (!order.auctionId || order.chargeFailedAt) continue
      await ctx.scheduler.runAfter(0, internal.payments.chargeWinner, {
        orderId: order._id,
      })
    }
    for (const order of await stillHolding(ctx, 'paid')) {
      const late = order.paidAt! + SEND_WITHIN_MS <= now
      if (late && !isPaused(order)) await giveBack(ctx, order)
    }
    for (const order of await stillHolding(ctx, 'sent')) {
      const settled = order.sentAt! + ARRIVES_WITHIN_MS <= now
      if (settled && !isPaused(order)) await arrive(ctx, order)
    }
    for (const order of await stillHolding(ctx, 'arrived')) {
      if (!canPayOut(order)) continue
      await ctx.scheduler.runAfter(0, internal.payments.payArtist, {
        orderId: order._id,
      })
    }
    for (const order of await stillHolding(ctx, 'refundDue')) {
      await ctx.scheduler.runAfter(0, internal.payments.refund, {
        orderId: order._id,
      })
    }
    return null
  },
})
