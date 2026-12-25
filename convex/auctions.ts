import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import { internal } from './_generated/api'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { internalMutation, mutation, query } from './_generated/server'
import { currentUser, patronOf, requirePatron } from './access'
import { tellAboutAuction } from './emails'
import {
  artworkCard,
  restingAvailability,
  runningAuction,
  toCard,
} from './model'
import { auctionStatus } from './schema'
import {
  LAST_MINUTES_MS,
  LONGEST_AUCTION_MS,
  SHORTEST_AUCTION_MS,
  WINNER_PAYS_WITHIN_MS,
  buyingOpen,
  dollars,
  galleryShare,
} from './stripe'
import { requireOwnWork } from './studio'

/**
 * Selling to the highest bidder. A bid is what the bidder pays if nobody goes
 * higher. When the time is up the winner gets an order and their saved card is
 * charged, and from there it's the same as any other sale.
 */

type Auction = Doc<'auctions'>

const MAX_CENTS = 1e8

/** How much a bid has to add, so nobody wins by a cent. */
function increment(cents: number) {
  if (cents < 100_00) return 5_00
  if (cents < 500_00) return 10_00
  if (cents < 1000_00) return 25_00
  if (cents < 5000_00) return 50_00
  return 100_00
}

const lowestNextBid = ({ top, startCents }: Auction) =>
  top ? top.amountCents + increment(top.amountCents) : startCents

const reserveIsMet = ({ top, reserveCents }: Auction) =>
  top !== undefined && top.amountCents >= (reserveCents ?? 0)

function requirePrice(what: string, cents: number) {
  if (!(Number.isInteger(cents) && cents >= 100 && cents <= MAX_CENTS)) {
    throw new ConvexError(`${what} has to be between $1 and $1,000,000.`)
  }
}

/** Put one of the artist's own works up for auction. */
export const start = mutation({
  args: {
    artworkId: v.id('artworks'),
    startCents: v.number(),
    reserveCents: v.optional(v.number()),
    endsAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { artworkId, startCents, reserveCents, endsAt }) => {
    const artwork = await requireOwnWork(ctx, artworkId)
    const artist = await ctx.db.get('artists', artwork.artistId)
    if (!buyingOpen()) throw new ConvexError('Auctions aren’t open yet.')
    if (!artist?.payoutsReady) {
      throw new ConvexError('Set up how you get paid first.')
    }
    if (!artwork.onShow) {
      throw new ConvexError('Show it in the gallery first.')
    }
    if (
      artwork.availability !== 'available' &&
      artwork.availability !== 'notForSale'
    ) {
      throw new ConvexError('This one is already being sold.')
    }

    requirePrice('The starting price', startCents)
    if (reserveCents !== undefined) {
      requirePrice('The lowest price you’ll take', reserveCents)
      if (reserveCents <= startCents) {
        throw new ConvexError(
          'The lowest price you’ll take has to be above the starting price. Otherwise leave it empty.',
        )
      }
    }
    const length = endsAt - Date.now()
    if (!(length >= SHORTEST_AUCTION_MS && length <= LONGEST_AUCTION_MS)) {
      throw new ConvexError('An auction runs for between an hour and 30 days.')
    }

    const auctionId = await ctx.db.insert('auctions', {
      artworkId,
      artistId: artwork.artistId,
      status: 'running',
      startCents,
      reserveCents,
      endsAt,
      bidCount: 0,
    })
    await ctx.db.patch('artworks', artworkId, { availability: 'auction' })
    await ctx.scheduler.runAt(endsAt, internal.auctions.close, { auctionId })
    return null
  },
})

/**
 * Bid on an artwork. Convex runs these one after another, so two people can't
 * both lead, and a bid that comes in after the end is too late.
 */
export const bid = mutation({
  args: { slug: v.string(), amountCents: v.number() },
  returns: v.null(),
  handler: async (ctx, { slug, amountCents }) => {
    if (!buyingOpen()) throw new ConvexError('Auctions aren’t open yet.')
    const patron = await requirePatron(ctx)
    if (!patron.card || !patron.deliverTo || !patron.agreedAt) {
      throw new ConvexError('Save a card before you bid.')
    }

    const artwork = await ctx.db
      .query('artworks')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()
    const auction = artwork?.onShow && (await runningAuction(ctx, artwork))
    if (!auction || Date.now() >= auction.endsAt) {
      throw new ConvexError('This auction has ended.')
    }
    const artist = await ctx.db.get('artists', auction.artistId)
    if (artist?.userId === patron.userId) {
      throw new ConvexError('This one is your own work.')
    }

    // Raising your own bid only makes sense to reach the artist's lowest price.
    if (auction.top?.patronId === patron._id && reserveIsMet(auction)) {
      throw new ConvexError('You’re already the highest bidder.')
    }
    requirePrice('A bid', amountCents)
    const lowest = lowestNextBid(auction)
    if (amountCents < lowest) {
      throw new ConvexError(
        `The next bid has to be ${dollars(lowest)} or more.`,
      )
    }

    await ctx.db.insert('bids', {
      auctionId: auction._id,
      patronId: patron._id,
      amountCents,
    })
    // `close` looks at the time again, so the end can move without telling it.
    const late = auction.endsAt - Date.now() < LAST_MINUTES_MS
    await ctx.db.patch('auctions', auction._id, {
      top: { patronId: patron._id, amountCents },
      bidCount: auction.bidCount + 1,
      endsAt: late ? auction.endsAt + LAST_MINUTES_MS : auction.endsAt,
    })
    const before = auction.top?.patronId
    if (before && before !== patron._id) {
      await tellAboutAuction(ctx, auction._id, before)
    }
    return null
  },
})

/** The time is up, unless a late bid moved it. */
export const close = internalMutation({
  args: { auctionId: v.id('auctions') },
  returns: v.null(),
  handler: async (ctx, { auctionId }) => {
    const auction = await ctx.db.get('auctions', auctionId)
    if (auction?.status !== 'running') return null
    if (Date.now() < auction.endsAt) {
      await ctx.scheduler.runAt(auction.endsAt, internal.auctions.close, {
        auctionId,
      })
      return null
    }

    const { top } = auction
    const [artwork, patron] = await Promise.all([
      ctx.db.get('artworks', auction.artworkId),
      top && ctx.db.get('patrons', top.patronId),
    ])
    if (!artwork) return null
    // Nobody pays for work the gallery has taken down.
    if (!artwork.onShow) return await end(ctx, auction, 'stopped')
    if (!top || !patron || !reserveIsMet(auction)) {
      return await end(ctx, auction, 'unsold')
    }

    const holdEndsAt = Date.now() + WINNER_PAYS_WITHIN_MS
    const orderId = await ctx.db.insert('orders', {
      artworkId: artwork._id,
      artistId: auction.artistId,
      patronId: patron._id,
      auctionId,
      buyerName: patron.name,
      buyerEmail: patron.email,
      amountCents: top.amountCents,
      galleryCents: galleryShare(top.amountCents),
      deliverTo: patron.deliverTo,
      cardId: patron.card?.id,
      status: 'awaitingPayment',
      holdEndsAt,
    })
    await ctx.db.patch('auctions', auctionId, { status: 'won' })
    await ctx.db.patch('artworks', artwork._id, { availability: 'reserved' })
    await ctx.scheduler.runAfter(0, internal.payments.chargeWinner, { orderId })
    await ctx.scheduler.runAt(holdEndsAt, internal.orders.release, {
      orderId,
      status: 'expired',
    })
    return null
  },
})

/** End it with nobody buying, and put the artwork back how it was. */
export async function end(
  ctx: MutationCtx,
  auction: Auction,
  status: 'unsold' | 'stopped',
) {
  await ctx.db.patch('auctions', auction._id, { status })
  const artwork = await ctx.db.get('artworks', auction.artworkId)
  if (artwork) {
    await ctx.db.patch('artworks', artwork._id, {
      availability: restingAvailability(artwork.priceCents),
    })
  }
  await tellAboutAuction(ctx, auction._id)
  return null
}

/** Try again to close anything that should have closed by now. */
export const closeLate = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const late = await ctx.db
      .query('auctions')
      .withIndex('by_status_and_end', (q) =>
        q.eq('status', 'running').lt('endsAt', Date.now()),
      )
      .take(200)
    for (const { _id } of late) {
      await ctx.scheduler.runAfter(0, internal.auctions.close, {
        auctionId: _id,
      })
    }
    return null
  },
})

/** The artist changed their mind. Too late once somebody has bid. */
export const stop = mutation({
  args: { artworkId: v.id('artworks') },
  returns: v.null(),
  handler: async (ctx, { artworkId }) => {
    const artwork = await requireOwnWork(ctx, artworkId)
    const auction = await runningAuction(ctx, artwork)
    if (!auction) return null
    if (auction.top) {
      throw new ConvexError(
        'Somebody has bid, so only the gallery can stop it now.',
      )
    }
    return await end(ctx, auction, 'stopped')
  },
})

/** What a bidder needs to know about an artwork's auction. */
export const bySlug = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      endsAt: v.number(),
      lowestNextCents: v.number(),
      hasReserve: v.boolean(),
      reserveMet: v.boolean(),
      /** Whether the caller leads. Nobody is told who else is bidding. */
      leading: v.boolean(),
      outbid: v.boolean(),
    }),
  ),
  handler: async (ctx, { slug }) => {
    const artwork = await ctx.db
      .query('artworks')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()
    const auction = artwork?.onShow && (await runningAuction(ctx, artwork))
    if (!auction) return null

    const user = await currentUser(ctx)
    const patron = user && (await patronOf(ctx, user._id))
    const leading = patron !== null && auction.top?.patronId === patron._id
    return {
      endsAt: auction.endsAt,
      lowestNextCents: lowestNextBid(auction),
      hasReserve: auction.reserveCents !== undefined,
      reserveMet: reserveIsMet(auction),
      leading,
      outbid: patron !== null && !leading && (await hasBid(ctx, auction._id, patron._id)),
    }
  },
})

async function hasBid(
  ctx: QueryCtx,
  auctionId: Id<'auctions'>,
  patronId: Id<'patrons'>,
) {
  const own = await ctx.db
    .query('bids')
    .withIndex('by_auction_and_patron', (q) =>
      q.eq('auctionId', auctionId).eq('patronId', patronId),
    )
    .first()
  return own !== null
}

/** Every auction this patron has bid in, newest bid first. */
export const mine = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.id('auctions'),
      status: auctionStatus,
      endsAt: v.number(),
      /** Their own highest bid. */
      bidCents: v.number(),
      topCents: v.number(),
      leading: v.boolean(),
      artwork: v.union(v.null(), artworkCard),
    }),
  ),
  handler: async (ctx) => {
    const user = await currentUser(ctx)
    const patron = user && (await patronOf(ctx, user._id))
    if (!patron) return []
    const bids = await ctx.db
      .query('bids')
      .withIndex('by_patron', (q) => q.eq('patronId', patron._id))
      .order('desc')
      .take(500)

    // Bids only go up, so the newest one in each auction is the highest.
    const highest = new Map<Id<'auctions'>, number>()
    for (const { auctionId, amountCents } of bids) {
      if (!highest.has(auctionId)) highest.set(auctionId, amountCents)
    }
    const auctions = await Promise.all(
      [...highest].map(async ([id, bidCents]) => {
        const auction = await ctx.db.get('auctions', id)
        if (!auction?.top) return null
        const artwork = await ctx.db.get('artworks', auction.artworkId)
        return {
          id,
          status: auction.status,
          endsAt: auction.endsAt,
          bidCents,
          topCents: auction.top.amountCents,
          leading: auction.top.patronId === patron._id,
          artwork: artwork?.onShow ? await toCard(ctx, artwork) : null,
        }
      }),
    )
    return auctions.filter((auction) => auction !== null)
  },
})
