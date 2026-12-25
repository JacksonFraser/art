import { v } from 'convex/values'
import { query } from './_generated/server'
import { artworkCard, toCard, toCards } from './model'
import { medium } from './schema'
import { buyingOpen } from './stripe'

const MAX_PAGE = 200

/** Artworks on show, newest first. */
export const list = query({
  args: {
    medium: v.optional(medium),
    availableOnly: v.optional(v.boolean()),
    limit: v.number(),
  },
  returns: v.object({ artworks: v.array(artworkCard), hasMore: v.boolean() }),
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(Math.floor(args.limit), 1), MAX_PAGE)
    const table = ctx.db.query('artworks')
    const { medium, availableOnly } = args

    const matching =
      medium && availableOnly
        ? table.withIndex('by_medium_and_availability', (q) =>
            q
              .eq('onShow', true)
              .eq('medium', medium)
              .eq('availability', 'available'),
          )
        : medium
          ? table.withIndex('by_medium', (q) =>
              q.eq('onShow', true).eq('medium', medium),
            )
          : availableOnly
            ? table.withIndex('by_availability', (q) =>
                q.eq('onShow', true).eq('availability', 'available'),
              )
            : table.withIndex('by_on_show', (q) => q.eq('onShow', true))

    // One extra row says whether there is another page.
    const rows = await matching.order('desc').take(limit + 1)
    return {
      artworks: await toCards(ctx, rows.slice(0, limit)),
      hasMore: rows.length > limit && limit < MAX_PAGE,
    }
  },
})

export const bySlug = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      artwork: artworkCard,
      description: v.string(),
      materials: v.string(),
      /** For sale, by an artist who can be paid, in a gallery that's open. */
      canBuy: v.boolean(),
      moreByArtist: v.array(artworkCard),
    }),
  ),
  handler: async (ctx, { slug }) => {
    const artwork = await ctx.db
      .query('artworks')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()
    if (!artwork?.onShow) return null

    const card = await toCard(ctx, artwork)
    if (!card) return null

    const artist = await ctx.db.get(artwork.artistId)
    const others = await ctx.db
      .query('artworks')
      .withIndex('by_artist_on_show', (q) =>
        q.eq('artistId', artwork.artistId).eq('onShow', true),
      )
      .order('desc')
      .take(5)

    return {
      artwork: card,
      description: artwork.description,
      materials: artwork.materials,
      canBuy:
        buyingOpen() &&
        artwork.availability === 'available' &&
        artist?.payoutsReady === true,
      moreByArtist: await toCards(
        ctx,
        others.filter((other) => other._id !== artwork._id).slice(0, 4),
      ),
    }
  },
})
