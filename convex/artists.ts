import { paginationOptsValidator, paginationResultValidator } from 'convex/server'
import { v } from 'convex/values'
import { query } from './_generated/server'
import { artworkCard, atMost, toCards } from './model'

const artistFields = {
  name: v.string(),
  slug: v.string(),
  location: v.optional(v.string()),
  bio: v.string(),
}

/** Artists with something on show, by name. */
export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({ ...artistFields, latest: v.array(artworkCard) }),
  ),
  handler: async (ctx, { paginationOpts }) => {
    const artists = await ctx.db
      .query('artists')
      .withIndex('by_on_show', (q) => q.eq('onShow', true))
      .paginate(atMost(100, paginationOpts))
    const page = await Promise.all(
      artists.page.map(async ({ _id, name, slug, location, bio }) => {
        const artworks = await ctx.db
          .query('artworks')
          .withIndex('by_artist_on_show', (q) =>
            q.eq('artistId', _id).eq('onShow', true),
          )
          .order('desc')
          .take(3)
        return { name, slug, location, bio, latest: await toCards(ctx, artworks) }
      }),
    )
    return { ...artists, page }
  },
})

export const bySlug = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({ ...artistFields, artworks: v.array(artworkCard) }),
  ),
  handler: async (ctx, args) => {
    const artist = await ctx.db
      .query('artists')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .unique()
    if (!artist || artist.hidden) return null

    const artworks = await ctx.db
      .query('artworks')
      .withIndex('by_artist_on_show', (q) =>
        q.eq('artistId', artist._id).eq('onShow', true),
      )
      .order('desc')
      .take(200)
    const { name, slug, location, bio } = artist
    return { name, slug, location, bio, artworks: await toCards(ctx, artworks) }
  },
})
