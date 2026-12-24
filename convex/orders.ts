import { ConvexError, v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import { internal } from './_generated/api'
import type { MutationCtx } from './_generated/server'
import { env, internalMutation, mutation, query } from './_generated/server'
import { orderStatus } from './schema'

/**
 * Selling, up to the point where money changes hands. Nobody can start an order
 * until BUYING is `open`. A payment provider plugs in at two places: `start`
 * sends the buyer to it, and its confirmation calls `markPaid`.
 */

/** Stripe Checkout sessions can't expire sooner than 30 minutes. */
const HOLD_MS = 30 * 60 * 1000

/**
 * Hold an artwork while one buyer pays. Convex runs each mutation as a single
 * transaction, so two buyers can never hold the same artwork.
 */
export const start = mutation({
  args: { slug: v.string(), buyerName: v.string(), buyerEmail: v.string() },
  returns: v.id('orders'),
  handler: async (ctx, args): Promise<Id<'orders'>> => {
    if (env.BUYING !== 'open') {
      throw new ConvexError('Buying online isn’t open yet.')
    }
    const buyerName = args.buyerName.trim()
    const buyerEmail = args.buyerEmail.trim().toLowerCase()
    if (!buyerName || buyerName.length > 120) {
      throw new ConvexError('Enter your name.')
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) {
      throw new ConvexError('Enter an email address we can write to.')
    }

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

    const holdEndsAt = Date.now() + HOLD_MS
    const orderId = await ctx.db.insert('orders', {
      artworkId: artwork._id,
      buyerName,
      buyerEmail,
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

/** The buyer changed their mind. Knowing the order's id is the proof it's theirs. */
export const cancel = mutation({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }) => {
    await release(ctx, orderId, 'cancelled')
    return null
  },
})

export const buyingIsOpen = query({
  args: {},
  returns: v.boolean(),
  handler: async () => env.BUYING === 'open',
})

/** What the buyer sees of their order. Leaves out their name and address. */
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
    const id = ctx.db.normalizeId('orders', args.orderId)
    const order = id && (await ctx.db.get(id))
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
