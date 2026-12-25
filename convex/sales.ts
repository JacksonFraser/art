import { ConvexError, v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import { artistOf, currentUser, requireArtist } from './access'
import { tellAboutOrder } from './emails'
import { giveBack } from './orders'
import { deliverTo, orderStatus } from './schema'
import { SEND_WITHIN_MS } from './stripe'
import { text } from './studio'

/** What an artist sees and does once somebody has bought their work. */

/** The artist's own sales, newest first. */
export const mine = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.id('orders'),
      status: orderStatus,
      title: v.string(),
      imageUrl: v.union(v.null(), v.string()),
      shareCents: v.number(),
      sendBy: v.number(),
      tracking: v.optional(v.string()),
      problem: v.optional(v.string()),
      paidOutAt: v.optional(v.number()),
      /** Only while there's something to deliver. */
      buyer: v.optional(
        v.object({
          name: v.string(),
          email: v.string(),
          deliverTo: v.optional(deliverTo),
        }),
      ),
    }),
  ),
  handler: async (ctx) => {
    const user = await currentUser(ctx)
    const artist = user && (await artistOf(ctx, user._id))
    if (!artist) return []
    const orders = await ctx.db
      .query('orders')
      .withIndex('by_artist', (q) => q.eq('artistId', artist._id))
      .order('desc')
      .take(200)

    const sales = []
    for (const order of orders) {
      // Someone who never paid, or paid too late, didn't buy it.
      if (order.paidAt === undefined) continue
      const sold =
        order.status === 'paid' ||
        order.status === 'sent' ||
        order.status === 'arrived'
      const artwork = await ctx.db.get('artworks', order.artworkId)
      sales.push({
        id: order._id,
        status: order.status,
        title: artwork?.title ?? 'An artwork that’s no longer here',
        imageUrl: artwork && (await ctx.storage.getUrl(artwork.image.storageId)),
        shareCents: order.amountCents - order.galleryCents,
        sendBy: order.paidAt + SEND_WITHIN_MS,
        tracking: order.tracking,
        problem: order.problem,
        paidOutAt: order.paidOutAt,
        buyer: sold
          ? {
              name: order.buyerName,
              email: order.buyerEmail,
              deliverTo: order.deliverTo,
            }
          : undefined,
      })
    }
    return sales
  },
})

async function requireUnsent(ctx: MutationCtx, orderId: Id<'orders'>) {
  const artist = await requireArtist(ctx)
  const order = await ctx.db.get('orders', orderId)
  // Someone else's sale looks the same as one that doesn't exist.
  if (order?.artistId !== artist._id) {
    throw new ConvexError('That sale isn’t yours.')
  }
  if (order.status !== 'paid') {
    throw new ConvexError('This sale has already moved on.')
  }
  return order
}

export const markSent = mutation({
  args: { orderId: v.id('orders'), tracking: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { orderId, tracking }) => {
    const order = await requireUnsent(ctx, orderId)
    if (order.disputed) {
      throw new ConvexError(
        'The buyer’s bank has questioned this payment, so don’t send it yet.',
      )
    }
    await ctx.db.patch('orders', orderId, {
      status: 'sent',
      sentAt: Date.now(),
      tracking: tracking?.trim()
        ? text('The tracking number', tracking, 200)
        : undefined,
    })
    await tellAboutOrder(ctx, orderId, 'sent')
    return null
  },
})

/** The artist can't send it after all, so the patron gets their money back. */
export const callOff = mutation({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }) => {
    await giveBack(ctx, await requireUnsent(ctx, orderId))
    return null
  },
})
