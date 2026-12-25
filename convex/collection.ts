import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { currentUser, patronOf, requireUser } from './access'
import { artworkCard, toCard } from './model'
import { orderStatus } from './schema'
import { text } from './studio'

/** What a patron can do with their own details and the work they've bought. */

export const patronFields = { name: v.string(), email: v.string() }

/** Register as a patron on the first save, and change the details after that. */
export const saveDetails = mutation({
  args: patronFields,
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const details = {
      name: text('Your name', args.name, 120),
      email: args.email.trim().toLowerCase(),
    }
    if (
      details.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)
    ) {
      throw new ConvexError('Enter an email address we can write to.')
    }

    const patron = await patronOf(ctx, user._id)
    if (patron) await ctx.db.patch('patrons', patron._id, details)
    else await ctx.db.insert('patrons', { ...details, userId: user._id })
    return null
  },
})

/** Work this patron has bought or is holding, newest first. */
export const mine = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.id('orders'),
      status: orderStatus,
      amountCents: v.number(),
      artwork: v.union(v.null(), artworkCard),
    }),
  ),
  handler: async (ctx) => {
    const user = await currentUser(ctx)
    const patron = user && (await patronOf(ctx, user._id))
    if (!patron) return []
    const orders = await ctx.db
      .query('orders')
      .withIndex('by_patron', (q) => q.eq('patronId', patron._id))
      .order('desc')
      .take(200)
    return await Promise.all(
      orders
        .filter(({ status }) => status !== 'expired' && status !== 'cancelled')
        .map(async (order) => {
          const artwork = await ctx.db.get('artworks', order.artworkId)
          return {
            id: order._id,
            status: order.status,
            amountCents: order.amountCents,
            artwork: artwork && (await toCard(ctx, artwork)),
          }
        }),
    )
  },
})
