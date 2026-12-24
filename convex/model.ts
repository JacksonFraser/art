import { v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { availability, medium } from './schema'

/** What a visitor may see of an artwork wherever it hangs in a list. */
export const artworkCard = v.object({
  slug: v.string(),
  title: v.string(),
  artist: v.object({ name: v.string(), slug: v.string() }),
  medium,
  year: v.number(),
  widthCm: v.number(),
  heightCm: v.number(),
  image: v.object({
    url: v.string(),
    width: v.number(),
    height: v.number(),
    alt: v.string(),
  }),
  availability,
  priceCents: v.optional(v.number()),
})

export async function toCard(ctx: QueryCtx, artwork: Doc<'artworks'>) {
  const [artist, url] = await Promise.all([
    ctx.db.get(artwork.artistId),
    ctx.storage.getUrl(artwork.image.storageId),
  ])
  // An artwork that lost its artist or its picture has nothing to show.
  if (!artist || !url) return null

  const { width, height, alt } = artwork.image
  return {
    slug: artwork.slug,
    title: artwork.title,
    artist: { name: artist.name, slug: artist.slug },
    medium: artwork.medium,
    year: artwork.year,
    widthCm: artwork.widthCm,
    heightCm: artwork.heightCm,
    image: { url, width, height, alt },
    availability: artwork.availability,
    priceCents: artwork.priceCents,
  }
}

export async function toCards(ctx: QueryCtx, artworks: Doc<'artworks'>[]) {
  const cards = await Promise.all(artworks.map((a) => toCard(ctx, a)))
  return cards.filter((card) => card !== null)
}
