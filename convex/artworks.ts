import { paginationOptsValidator, paginationResultValidator } from 'convex/server'
import { v } from 'convex/values'
import { query } from './_generated/server'
import { artworkCard, atMost, toCard, toCards } from './model'
import { medium } from './schema'
import { buyingOpen } from './stripe'

/** Artworks on show, newest first. */
export const list = query({
  args: {
    medium: v.optional(medium),
    /** `forSale` takes in auctions too, after everything with a price. */
    only: v.optional(v.union(v.literal('forSale'), v.literal('auctions'))),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(artworkCard),
  handler: async (ctx, { medium, only, paginationOpts }) => {
    const artworks = ctx.db.query('artworks')
    // `auction` and `available` come next to each other in the index, so one
    // range holds both.
    const from = 'auction'
    const to = only === 'auctions' ? 'auction' : 'available'

    let matching
    if (only && medium) {
      matching = artworks.withIndex('by_medium_and_availability', (q) =>
        q
          .eq('onShow', true)
          .eq('medium', medium)
          .gte('availability', from)
          .lte('availability', to),
      )
    } else if (only) {
      matching = artworks.withIndex('by_availability', (q) =>
        q.eq('onShow', true).gte('availability', from).lte('availability', to),
      )
    } else if (medium) {
      matching = artworks.withIndex('by_medium', (q) =>
        q.eq('onShow', true).eq('medium', medium),
      )
    } else {
      matching = artworks.withIndex('by_on_show', (q) => q.eq('onShow', true))
    }
    const found = await matching
      .order('desc')
      .paginate(atMost(200, paginationOpts))
    return { ...found, page: await toCards(ctx, found.page) }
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

    const artist = await ctx.db.get('artists', artwork.artistId)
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
