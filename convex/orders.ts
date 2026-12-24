import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import { internalMutation } from './_generated/server'

/**
 * Selling, up to the point where money changes hands.
 *
 * These are internal on purpose: nothing on the public internet can call them
 * until a payment provider is connected. Checkout will call `hold`, and the
 * provider's confirmation will call `markPaid`.
 */

/** Stripe Checkout sessions can't expire sooner than 30 minutes. */
const HOLD_MS = 30 * 60 * 1000

/**
 * Hold an artwork while one buyer pays. Convex runs each mutation as a single
 * transaction, so two buyers can never hold the same artwork.
 */
export const hold = internalMutation({
  args: {
    artworkId: v.id('artworks'),
    buyerName: v.string(),
    buyerEmail: v.string(),
  },
  returns: v.id('orders'),
  handler: async (ctx, args) => {
    const artwork = await ctx.db.get(args.artworkId)
    if (
      !artwork?.published ||
      artwork.availability !== 'available' ||
      artwork.priceCents === undefined
    ) {
      throw new ConvexError('This artwork is not available to buy.')
    }

    const holdEndsAt = Date.now() + HOLD_MS
    const orderId = await ctx.db.insert('orders', {
      ...args,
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

/** Put an artwork back on sale when its buyer didn't pay in time. */
export const releaseHold = internalMutation({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get(orderId)
    if (order?.status !== 'awaitingPayment') return null

    await ctx.db.patch(orderId, { status: 'expired' })
    await ctx.db.patch(order.artworkId, { availability: 'available' })
    return null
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
      (artwork?.availability === 'available' && artwork.published)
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
