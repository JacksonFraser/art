import { v } from 'convex/values'
import { internal } from './_generated/api'
import { internalAction, internalMutation, internalQuery } from './_generated/server'
import { slugify } from './model'
import { sampleArtists, sampleArtworks } from './samples'

/** Hang the sample artworks in an empty gallery: `npm run seed`. */
export const run = internalAction({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    if (!(await ctx.runQuery(internal.seed.isEmpty))) {
      return 'The gallery already has artists in it, so nothing was added.'
    }

    const images = []
    for (const artwork of sampleArtworks) {
      const { width, height } = pixels(artwork.widthCm, artwork.heightCm)
      const picture = new Blob([artwork.draw(width, height)], {
        type: 'image/svg+xml',
      })
      images.push({
        storageId: await ctx.storage.store(picture),
        width,
        height,
      })
    }
    await ctx.runMutation(internal.seed.insert, { images })
    return `Added ${sampleArtists.length} artists and ${sampleArtworks.length} artworks.`
  },
})

export const isEmpty = internalQuery({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => (await ctx.db.query('artists').first()) === null,
})

export const insert = internalMutation({
  args: {
    images: v.array(
      v.object({
        storageId: v.id('_storage'),
        width: v.number(),
        height: v.number(),
      }),
    ),
  },
  returns: v.null(),
  handler: async (ctx, { images }) => {
    const artistIds = new Map(
      await Promise.all(
        sampleArtists.map(
          async (artist) =>
            [
              artist.name,
              await ctx.db.insert('artists', {
                ...artist,
                slug: slugify(artist.name),
                hidden: false,
                onShow: true,
              }),
            ] as const,
        ),
      ),
    )

    const day = 24 * 60 * 60 * 1000
    const newest = Date.now()
    for (const [i, sample] of sampleArtworks.entries()) {
      const { artist, priceDollars, sold, alt, draw: _, ...details } = sample
      const image = images[i]
      if (!image) throw new Error(`No picture for “${sample.title}”`)
      await ctx.db.insert('artworks', {
        ...details,
        artistId: artistIds.get(artist)!,
        slug: slugify(sample.title),
        image: { ...image, alt },
        published: true,
        hidden: false,
        onShow: true,
        addedAt: newest - (sampleArtworks.length - 1 - i) * day,
        availability: sold
          ? 'sold'
          : priceDollars === undefined
            ? 'notForSale'
            : 'available',
        priceCents: priceDollars && priceDollars * 100,
      })
    }
    return null
  },
})

/** 1200 pixels on the longer side, in the artwork's own proportions. */
function pixels(widthCm: number, heightCm: number) {
  const scale = 1200 / Math.max(widthCm, heightCm)
  return {
    width: Math.round(widthCm * scale),
    height: Math.round(heightCm * scale),
  }
}
