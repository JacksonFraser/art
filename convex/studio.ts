import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import {
  artistOf,
  currentUser,
  requireArtist,
  requireUser,
} from './access'
import {
  MAX_ARTWORKS,
  artworksBy,
  freeSlug,
  restingAvailability,
  runningAuction,
  syncVisibility,
} from './model'
import { availability, medium } from './schema'

/** Everything an artist can do with their own page and their own work. */

const MAX_IMAGE_BYTES = 10 * 1024 * 1024
/** No SVG: a picture from a stranger must not be able to carry a script. */
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export const profileFields = {
  name: v.string(),
  location: v.optional(v.string()),
  bio: v.string(),
}

const workFields = {
  title: v.string(),
  description: v.string(),
  medium,
  materials: v.string(),
  year: v.number(),
  widthCm: v.number(),
  heightCm: v.number(),
  alt: v.string(),
  published: v.boolean(),
  /** Leave out for work that isn't for sale. */
  priceCents: v.optional(v.number()),
}
const workValidator = v.object(workFields)
type Work = Infer<typeof workValidator>

/** Register as an artist on the first save, and change the page after that. */
export const saveProfile = mutation({
  args: profileFields,
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const profile = {
      name: text('Your name', args.name, 80),
      location: args.location?.trim()
        ? text('Where you work', args.location, 80)
        : undefined,
      bio: text('About you', args.bio, 1000),
    }

    const artist = await artistOf(ctx, user._id)
    if (artist) {
      await ctx.db.patch('artists', artist._id, profile)
    } else {
      await ctx.db.insert('artists', {
        ...profile,
        userId: user._id,
        slug: await freeSlug(ctx, 'artists', profile.name),
        hidden: false,
        onShow: false,
      })
    }
    return null
  },
})

const ownWork = v.object({
  ...workFields,
  id: v.id('artworks'),
  slug: v.string(),
  hidden: v.boolean(),
  availability,
  imageUrl: v.union(v.null(), v.string()),
  /** While it's in an auction. */
  auction: v.optional(
    v.object({
      endsAt: v.number(),
      startCents: v.number(),
      reserveCents: v.optional(v.number()),
      topCents: v.optional(v.number()),
      bidCount: v.number(),
    }),
  ),
})

/** The artist's own work, drafts and hidden work included. */
export const myWork = query({
  args: {},
  returns: v.array(ownWork),
  handler: async (ctx) => {
    const user = await currentUser(ctx)
    const artist = user && (await artistOf(ctx, user._id))
    if (!artist) return []
    return await Promise.all(
      (await artworksBy(ctx, artist._id)).map(async (artwork) => ({
        id: artwork._id,
        slug: artwork.slug,
        title: artwork.title,
        description: artwork.description,
        medium: artwork.medium,
        materials: artwork.materials,
        year: artwork.year,
        widthCm: artwork.widthCm,
        heightCm: artwork.heightCm,
        alt: artwork.image.alt,
        published: artwork.published,
        priceCents: artwork.priceCents,
        hidden: artwork.hidden,
        availability: artwork.availability,
        imageUrl: await ctx.storage.getUrl(artwork.image.storageId),
        auction: await ownAuction(ctx, artwork),
      })),
    )
  },
})

async function ownAuction(ctx: QueryCtx, artwork: Doc<'artworks'>) {
  const auction = await runningAuction(ctx, artwork)
  return auction
    ? {
        endsAt: auction.endsAt,
        startCents: auction.startCents,
        reserveCents: auction.reserveCents,
        topCents: auction.top?.amountCents,
        bidCount: auction.bidCount,
      }
    : undefined
}

export const startUpload = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const artist = await requireArtist(ctx)
    if (artist.hidden) {
      throw new ConvexError('The gallery has taken your page down.')
    }
    return await ctx.storage.generateUploadUrl()
  },
})

export const addWork = mutation({
  args: {
    work: workValidator,
    image: v.object({
      storageId: v.id('_storage'),
      width: v.number(),
      height: v.number(),
    }),
  },
  returns: v.id('artworks'),
  handler: async (ctx, { work, image }) => {
    const artist = await requireArtist(ctx)
    if ((await artworksBy(ctx, artist._id)).length >= MAX_ARTWORKS) {
      throw new ConvexError(`An artist can have ${MAX_ARTWORKS} works here.`)
    }
    await checkImage(ctx, image)

    const { alt, ...details } = checkWork(work)
    const id = await ctx.db.insert('artworks', {
      ...details,
      artistId: artist._id,
      slug: await freeSlug(ctx, 'artworks', details.title),
      image: { ...image, alt },
      availability: restingAvailability(details.priceCents),
      hidden: false,
      onShow: false,
      addedAt: Date.now(),
    })
    await syncVisibility(ctx, artist._id)
    return id
  },
})

export const updateWork = mutation({
  args: { id: v.id('artworks'), work: workValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    const artwork = await requireOwnWork(ctx, args.id)
    const { alt, priceCents, ...details } = checkWork(args.work)

    if (artwork.availability === 'auction') {
      throw new ConvexError('It can’t change while people are bidding on it.')
    }
    if (isSpokenFor(artwork)) {
      if (priceCents !== artwork.priceCents) {
        throw new ConvexError(
          'The price can’t change once someone has bought or is buying it.',
        )
      }
    } else {
      await ctx.db.patch('artworks', artwork._id, {
        priceCents,
        availability: restingAvailability(priceCents),
      })
    }
    await ctx.db.patch('artworks', artwork._id, {
      ...details,
      image: { ...artwork.image, alt },
    })
    await syncVisibility(ctx, artwork.artistId)
    return null
  },
})

export const removeWork = mutation({
  args: { id: v.id('artworks') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const artwork = await requireOwnWork(ctx, id)
    await deleteWork(ctx, artwork)
    await syncVisibility(ctx, artwork.artistId)
    return null
  },
})

/** Delete an artwork and its picture, unless an order still points to it. */
export async function deleteWork(ctx: MutationCtx, artwork: Doc<'artworks'>) {
  if (isSpokenFor(artwork)) {
    throw new ConvexError(
      artwork.availability === 'auction'
        ? `“${artwork.title}” is in an auction. Stop that first.`
        : `“${artwork.title}” is sold or being bought, so it can only be hidden.`,
    )
  }
  await ctx.db.delete('artworks', artwork._id)
  await ctx.storage.delete(artwork.image.storageId)
}

const isSpokenFor = ({ availability }: Doc<'artworks'>) =>
  availability === 'auction' ||
  availability === 'reserved' ||
  availability === 'sold'

export async function requireOwnWork(ctx: MutationCtx, id: Id<'artworks'>) {
  const artist = await requireArtist(ctx)
  const artwork = await ctx.db.get('artworks', id)
  // Someone else's work looks the same as work that doesn't exist.
  if (artwork?.artistId !== artist._id) {
    throw new ConvexError('That artwork isn’t yours.')
  }
  return artwork
}

function checkWork(work: Work): Work {
  const title = text('The title', work.title, 120)
  const { priceCents, year } = work
  const thisYear = new Date().getFullYear()
  if (!Number.isInteger(year) || year < 1000 || year > thisYear + 1) {
    throw new ConvexError('Enter the year it was made, such as 2024.')
  }
  for (const cm of [work.widthCm, work.heightCm]) {
    if (!(cm > 0 && cm <= 2000)) {
      throw new ConvexError('Enter the size in centimetres.')
    }
  }
  if (
    priceCents !== undefined &&
    !(Number.isInteger(priceCents) && priceCents >= 100 && priceCents <= 1e8)
  ) {
    throw new ConvexError('Enter a price between $1 and $1,000,000.')
  }
  return {
    ...work,
    title,
    description: text('The description', work.description, 2000),
    materials: text('What it’s made of', work.materials, 120),
    alt: work.alt.trim().slice(0, 300) || title,
  }
}

async function checkImage(
  ctx: MutationCtx,
  image: { storageId: Id<'_storage'>; width: number; height: number },
) {
  const file = await ctx.db.system.get("_storage", image.storageId)
  const inUse = await ctx.db
    .query('artworks')
    .withIndex('by_image', (q) => q.eq('image.storageId', image.storageId))
    .first()
  if (!file || inUse) throw new ConvexError('Choose the picture again.')
  if (!IMAGE_TYPES.includes(file.contentType ?? '')) {
    throw new ConvexError('The picture has to be a JPEG, PNG or WebP.')
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ConvexError('The picture has to be under 10 MB.')
  }
  if (!(image.width > 0 && image.height > 0)) {
    throw new ConvexError('That picture couldn’t be read.')
  }
}

/** Trim what someone typed, and say what is wrong with it if it won't do. */
export function text(what: string, value: string, longest: number) {
  const trimmed = value.trim()
  if (!trimmed) throw new ConvexError(`${what} can’t be empty.`)
  if (trimmed.length > longest) {
    throw new ConvexError(`${what} has to fit in ${longest} characters.`)
  }
  return trimmed
}
