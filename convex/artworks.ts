import type { NamedTableInfo, Query } from 'convex/server'
import { v } from 'convex/values'
import type { DataModel } from './_generated/dataModel'
import { query } from './_generated/server'
import { artworkCard, toCard, toCards } from './model'
import { medium } from './schema'
import { buyingOpen } from './stripe'

const MAX_PAGE = 200

/** Artworks on show, newest first. */
export const list = query({
  args: {
    medium: v.optional(medium),
    /** `forSale` takes in auctions too. */
    only: v.optional(v.union(v.literal('forSale'), v.literal('auctions'))),
    limit: v.number(),
  },
  returns: v.object({ artworks: v.array(artworkCard), hasMore: v.boolean() }),
  handler: async (ctx, { medium, only, ...args }) => {
    const limit = Math.min(Math.max(Math.floor(args.limit), 1), MAX_PAGE)
    // One extra row says whether there is another page.
    const newest = (matching: ArtworkQuery) =>
      matching.order('desc').take(limit + 1)
    const table = () => ctx.db.query('artworks')
    const standing = (availability: 'available' | 'auction') =>
      newest(
        medium
          ? table().withIndex('by_medium_and_availability', (q) =>
              q
                .eq('onShow', true)
                .eq('medium', medium)
                .eq('availability', availability),
            )
          : table().withIndex('by_availability', (q) =>
              q.eq('onShow', true).eq('availability', availability),
            ),
      )

    let rows
    if (only === 'auctions') {
      rows = await standing('auction')
    } else if (only === 'forSale') {
      const both = [await standing('available'), await standing('auction')]
      rows = both.flat().sort((a, b) => b.addedAt - a.addedAt)
    } else {
      rows = await newest(
        medium
          ? table().withIndex('by_medium', (q) =>
              q.eq('onShow', true).eq('medium', medium),
            )
          : table().withIndex('by_on_show', (q) => q.eq('onShow', true)),
      )
    }
    return {
      artworks: await toCards(ctx, rows.slice(0, limit)),
      hasMore: rows.length > limit && limit < MAX_PAGE,
    }
  },
})

type ArtworkQuery = Query<NamedTableInfo<DataModel, 'artworks'>>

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
