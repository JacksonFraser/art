import { v } from 'convex/values'
import { internalMutation, internalQuery } from './_generated/server'
import { sampleArtists } from './samples'

/** Temporary: supports one test of the live database, then goes away. */

export const TEST_DOMAIN = '@gallery-check.invalid'

export const counts = internalQuery({
  args: {},
  returns: v.record(v.string(), v.number()),
  handler: async (ctx) => ({
    users: (await ctx.db.query('users').collect()).length,
    artists: (await ctx.db.query('artists').collect()).length,
    artworks: (await ctx.db.query('artworks').collect()).length,
    orders: (await ctx.db.query('orders').collect()).length,
    pictures: (await ctx.db.system.query('_storage').collect()).length,
    waiting: (
      await ctx.db.system.query('_scheduled_functions').collect()
    ).filter((job) => job.state.kind === 'pending').length,
  }),
})

/** Delete the test's own records and nothing else. */
export const clean = internalMutation({
  args: { uploads: v.array(v.id('_storage')) },
  returns: v.null(),
  handler: async (ctx, { uploads }) => {
    const orders = (await ctx.db.query('orders').collect()).filter((order) =>
      order.buyerEmail.endsWith(TEST_DOMAIN),
    )
    const orderIds = new Set<string>(orders.map((order) => order._id))
    const jobs = await ctx.db.system.query('_scheduled_functions').collect()
    for (const job of jobs) {
      const [args] = job.args as [{ orderId?: string }?]
      if (job.state.kind === 'pending' && orderIds.has(args?.orderId ?? '')) {
        await ctx.scheduler.cancel(job._id)
      }
    }
    for (const order of orders) await ctx.db.delete(order._id)

    const users = (await ctx.db.query('users').collect()).filter((user) =>
      user.email?.endsWith(TEST_DOMAIN),
    )
    const userIds = new Set<string>(users.map((user) => user._id))
    const sampleNames = new Set(sampleArtists.map((artist) => artist.name))
    for (const artist of await ctx.db.query('artists').collect()) {
      const ours = artist.userId
        ? userIds.has(artist.userId)
        : sampleNames.has(artist.name)
      if (!ours) continue
      const artworks = await ctx.db
        .query('artworks')
        .withIndex('by_artist', (q) => q.eq('artistId', artist._id))
        .collect()
      for (const artwork of artworks) {
        await ctx.storage.delete(artwork.image.storageId)
        await ctx.db.delete(artwork._id)
      }
      await ctx.db.delete(artist._id)
    }
    for (const user of users) await ctx.db.delete(user._id)
    for (const id of uploads) {
      if (await ctx.db.system.get(id)) await ctx.storage.delete(id)
    }
    return null
  },
})
