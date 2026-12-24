import { v } from 'convex/values'
import { query } from './_generated/server'
import { artworkCard, toCards } from './model'

const artistFields = {
  name: v.string(),
  slug: v.string(),
  location: v.optional(v.string()),
  bio: v.string(),
}

/** Artists with something on show, by name. */
export const list = query({
  args: {},
  returns: v.array(
    v.object({ ...artistFields, latest: v.array(artworkCard) }),
  ),
  handler: async (ctx) => {
    const artists = await ctx.db
      .query('artists')
      .withIndex('by_name')
      .take(200)
    const withWork = await Promise.all(
      artists.map(async ({ _id, name, slug, location, bio }) => {
        const artworks = await ctx.db
          .query('artworks')
          .withIndex('by_artist', (q) =>
            q.eq('artistId', _id).eq('published', true),
          )
          .order('desc')
          .take(3)
        return { name, slug, location, bio, latest: await toCards(ctx, artworks) }
      }),
    )
    return withWork.filter((artist) => artist.latest.length > 0)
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
    if (!artist) return null

    const artworks = await ctx.db
      .query('artworks')
      .withIndex('by_artist', (q) =>
        q.eq('artistId', artist._id).eq('published', true),
      )
      .order('desc')
      .take(200)
    const { name, slug, location, bio } = artist
    return { name, slug, location, bio, artworks: await toCards(ctx, artworks) }
  },
})
