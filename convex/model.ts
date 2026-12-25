import type { PaginationOptions } from 'convex/server'
import { v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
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
  /** Only while it's in an auction. */
  auction: v.optional(
    v.object({
      endsAt: v.number(),
      /** The highest bid, or where bidding starts. */
      priceCents: v.number(),
      bidCount: v.number(),
    }),
  ),
})

/** Whether work that nobody has bought or bid on is for sale. */
export const restingAvailability = (priceCents: number | undefined) =>
  priceCents === undefined ? ('notForSale' as const) : ('available' as const)

/** The auction an artwork is in now, if it's in one. */
export async function runningAuction(ctx: QueryCtx, artwork: Doc<'artworks'>) {
  if (artwork.availability !== 'auction') return null
  const latest = await ctx.db
    .query('auctions')
    .withIndex('by_artwork', (q) => q.eq('artworkId', artwork._id))
    .order('desc')
    .first()
  return latest?.status === 'running' ? latest : null
}

export async function toCard(ctx: QueryCtx, artwork: Doc<'artworks'>) {
  const [artist, url, auction] = await Promise.all([
    ctx.db.get('artists', artwork.artistId),
    ctx.storage.getUrl(artwork.image.storageId),
    runningAuction(ctx, artwork),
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
    auction: auction
      ? {
          endsAt: auction.endsAt,
          priceCents: auction.top?.amountCents ?? auction.startCents,
          bidCount: auction.bidCount,
        }
      : undefined,
  }
}

export async function toCards(ctx: QueryCtx, artworks: Doc<'artworks'>[]) {
  const cards = await Promise.all(artworks.map((a) => toCard(ctx, a)))
  return cards.filter((card) => card !== null)
}

/**
 * The page somebody asked for, but never more of it than one query can read.
 * They get the rest by asking for the next page.
 */
export const atMost = (most: number, asked: PaginationOptions) => ({
  ...asked,
  numItems: Math.min(asked.numItems, most),
})

/** An artist's whole shelf fits in one transaction. */
export const MAX_ARTWORKS = 200

export const artworksBy = (ctx: QueryCtx, artistId: Id<'artists'>) =>
  ctx.db
    .query('artworks')
    .withIndex('by_artist', (q) => q.eq('artistId', artistId))
    .order('desc')
    .take(MAX_ARTWORKS)

/**
 * Work out again what the public may see of an artist. Call it after anything
 * that adds, removes, hides or publishes, so no caller has to remember the rule.
 */
export async function syncVisibility(ctx: MutationCtx, artistId: Id<'artists'>) {
  const artist = await ctx.db.get('artists', artistId)
  if (!artist) return

  let anyOnShow = false
  for (const artwork of await artworksBy(ctx, artistId)) {
    const onShow = artwork.published && !artwork.hidden && !artist.hidden
    anyOnShow ||= onShow
    if (artwork.onShow !== onShow) await ctx.db.patch('artworks', artwork._id, { onShow })
  }
  if (artist.onShow !== anyOnShow) {
    await ctx.db.patch('artists', artistId, { onShow: anyOnShow })
  }
}

export function slugify(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** A web address for the page that nothing else in the table has. */
export async function freeSlug(
  ctx: QueryCtx,
  table: 'artists' | 'artworks',
  text: string,
) {
  const base = slugify(text) || 'untitled'
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    const taken = await ctx.db
      .query(table)
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .first()
    if (!taken) return slug
  }
}
