import { ConvexError, v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import { internal } from './_generated/api'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { env, internalMutation, mutation, query } from './_generated/server'
import { currentUser, patronOf, requirePatron } from './access'
import { orderStatus } from './schema'

/**
 * Selling, up to the point where money changes hands. Nobody can start an order
 * until BUYING is `open`. A payment provider plugs in at two places: `start`
 * sends the buyer to it, and its confirmation calls `markPaid`.
 */

/** Stripe Checkout sessions can't expire sooner than 30 minutes. */
const HOLD_MS = 30 * 60 * 1000

/**
 * Hold an artwork while one patron pays. Convex runs each mutation as a single
 * transaction, so two patrons can never hold the same artwork.
 */
export const start = mutation({
  args: { slug: v.string() },
  returns: v.id('orders'),
  handler: async (ctx, args): Promise<Id<'orders'>> => {
    if (env.BUYING !== 'open') {
      throw new ConvexError('Buying online isn’t open yet.')
    }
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

    const artist = await ctx.db.get(artwork.artistId)
    if (artist?.userId === patron.userId) {
      throw new ConvexError('This one is your own work.')
    }

    const holdEndsAt = Date.now() + HOLD_MS
    const orderId = await ctx.db.insert('orders', {
      artworkId: artwork._id,
      patronId: patron._id,
      buyerName: patron.name,
      buyerEmail: patron.email,
      amountCents: artwork.priceCents,
      status: 'awaitingPayment',
      holdEndsAt,
    })
    await ctx.db.patch(artwork._id, { availability: 'reserved' })
    await ctx.scheduler.runAt(holdEndsAt, internal.orders.releaseHold, {
      orderId,
    })
    return orderId
  },
})

/** Put the artwork back on sale, unless the order has moved on already. */
async function release(
  ctx: MutationCtx,
  orderId: Id<'orders'>,
  status: 'expired' | 'cancelled',
) {
  const order = await ctx.db.get(orderId)
  if (order?.status !== 'awaitingPayment') return
  await ctx.db.patch(orderId, { status })
  await ctx.db.patch(order.artworkId, { availability: 'available' })
}

export const releaseHold = internalMutation({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }) => {
    await release(ctx, orderId, 'expired')
    return null
  },
})

/** The order, if it belongs to whoever is asking. */
async function ownOrder(ctx: QueryCtx, orderId: string) {
  const user = await currentUser(ctx)
  const patron = user && (await patronOf(ctx, user._id))
  const id = patron && ctx.db.normalizeId('orders', orderId)
  const order = id && (await ctx.db.get(id))
  return order && order.patronId === patron._id ? order : null
}

/** The patron changed their mind. */
export const cancel = mutation({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }) => {
    // Someone else's order looks the same as one that doesn't exist.
    if (!(await ownOrder(ctx, orderId))) {
      throw new ConvexError('That order isn’t yours.')
    }
    await release(ctx, orderId, 'cancelled')
    return null
  },
})

export const buyingIsOpen = query({
  args: {},
  returns: v.boolean(),
  handler: async () => env.BUYING === 'open',
})

/** A patron's own order. Nobody else can read it. */
export const get = query({
  args: { orderId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      id: v.id('orders'),
      status: orderStatus,
      amountCents: v.number(),
      holdEndsAt: v.number(),
      artwork: v.union(v.null(), v.object({ title: v.string(), slug: v.string() })),
    }),
  ),
  handler: async (ctx, args) => {
    const order = await ownOrder(ctx, args.orderId)
    if (!order) return null
    const artwork = await ctx.db.get(order.artworkId)
    return {
      id: order._id,
      status: order.status,
      amountCents: order.amountCents,
      holdEndsAt: order.holdEndsAt,
      artwork: artwork && { title: artwork.title, slug: artwork.slug },
    }
  },
})

/**
 * Record a confirmed payment. Providers can send the same confirmation more
 * than once, and it can arrive after the hold has run out.
 */
export const markPaid = internalMutation({
  args: { orderId: v.id('orders'), paymentReference: v.string() },
  returns: v.union(v.literal('paid'), v.literal('refundDue')),
  handler: async (ctx, { orderId, paymentReference }) => {
    const order = await ctx.db.get(orderId)
    if (!order) throw new ConvexError('No such order.')
    if (order.status === 'paid' || order.status === 'refundDue') {
      return order.status
    }

    const artwork = await ctx.db.get(order.artworkId)
    const stillTheirs =
      order.status === 'awaitingPayment' ||
      (artwork?.availability === 'available' && artwork.onShow)
    const status = stillTheirs ? 'paid' : 'refundDue'

    await ctx.db.patch(orderId, {
      status,
      paymentReference,
      paidAt: Date.now(),
    })
    if (stillTheirs) {
      await ctx.db.patch(order.artworkId, { availability: 'sold' })
    }
    return status
  },
})
