import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export const medium = v.union(
  v.literal('painting'),
  v.literal('drawing'),
  v.literal('print'),
  v.literal('photography'),
  v.literal('sculpture'),
  v.literal('textile'),
  v.literal('glass'),
)

/**
 * Every artwork is one of a kind, so whether it can be bought is a fact about
 * the artwork itself. Editions (ten copies of a print) would need a separate
 * table of copies.
 */
export const availability = v.union(
  v.literal('notForSale'),
  v.literal('available'),
  /** Open to bids, or waiting for the auction to be wrapped up. */
  v.literal('auction'),
  v.literal('reserved'),
  v.literal('sold'),
)

export const auctionStatus = v.union(
  v.literal('running'),
  /** Somebody won it, and there's an order for it. */
  v.literal('won'),
  /** Nobody bid, or not up to the artist's lowest price. */
  v.literal('unsold'),
  /** The winner never paid. */
  v.literal('unpaid'),
  v.literal('stopped'),
)

export const orderStatus = v.union(
  /** The artwork is held while the buyer pays. */
  v.literal('awaitingPayment'),
  /** The gallery has the money and the artist has the work to send. */
  v.literal('paid'),
  v.literal('sent'),
  /** The artist's share is due, or `paidOutAt` says when it went. */
  v.literal('arrived'),
  /** The buyer didn't pay in time and the artwork went back on sale. */
  v.literal('expired'),
  v.literal('cancelled'),
  /** The buyer is owed all of it back, and Stripe hasn't confirmed it yet. */
  v.literal('refundDue'),
  v.literal('refunded'),
)

/** Where Stripe says the work should go. */
export const deliverTo = v.object({
  name: v.string(),
  line1: v.string(),
  line2: v.optional(v.string()),
  city: v.string(),
  state: v.string(),
  postcode: v.string(),
})

export default defineSchema({
  /** One row for each Google account that has signed in. */
  users: defineTable({
    /** Only kept when Google says the address is verified. */
    email: v.optional(v.string()),
  }),

  /**
   * One account can register as an artist, as a patron, or as both. Each is a
   * registration of its own: a row here to sell, a row in `patrons` to buy.
   */
  artists: defineTable({
    /** Unset for the invented sample artists, who can't sign in. */
    userId: v.optional(v.id('users')),
    name: v.string(),
    slug: v.string(),
    location: v.optional(v.string()),
    bio: v.string(),
    /** Set by the gallery. Takes the artist and all their work off show. */
    hidden: v.boolean(),
    /** Worked out by `syncVisibility`: not hidden, with something to show. */
    onShow: v.boolean(),
    /** Where their share of a sale goes. Stripe keeps their bank details. */
    stripeAccountId: v.optional(v.string()),
    /** Stripe has what it needs to pay them. Their work can't sell before that. */
    payoutsReady: v.optional(v.boolean()),
  })
    .index('by_user', ['userId'])
    .index('by_slug', ['slug'])
    .index('by_on_show', ['onShow', 'name']),

  patrons: defineTable({
    userId: v.id('users'),
    name: v.string(),
    /** Where to write about an order. Starts as the Google address. */
    email: v.string(),
    /** Who they are to Stripe, which keeps the card itself. */
    stripeCustomerId: v.optional(v.string()),
    /** The latest page they were given to save a card on. */
    cardCheckoutId: v.optional(v.string()),
    /** What gets charged when they win an auction. */
    card: v.optional(
      v.object({ id: v.string(), brand: v.string(), last4: v.string() }),
    ),
    /** Where work they win gets sent. */
    deliverTo: v.optional(deliverTo),
    /** When they agreed to be charged for what they win. */
    agreedAt: v.optional(v.number()),
  }).index('by_user', ['userId']),

  artworks: defineTable({
    artistId: v.id('artists'),
    title: v.string(),
    slug: v.string(),
    description: v.string(),
    medium,
    /** What it's made of, as an artist would write it on the label. */
    materials: v.string(),
    year: v.number(),
    widthCm: v.number(),
    heightCm: v.number(),
    image: v.object({
      storageId: v.id('_storage'),
      width: v.number(),
      height: v.number(),
      alt: v.string(),
    }),
    /** The artist's own choice. Drafts stay false. */
    published: v.boolean(),
    /** Set by the gallery, whatever the artist chose. */
    hidden: v.boolean(),
    /** Worked out by `syncVisibility`. Public pages only ever read this. */
    onShow: v.boolean(),
    addedAt: v.number(),
    availability,
    /** Whole cents in Australian dollars. Unset when it isn't for sale. */
    priceCents: v.optional(v.number()),
  })
    .index('by_slug', ['slug'])
    .index('by_image', ['image.storageId'])
    .index('by_artist', ['artistId', 'addedAt'])
    .index('by_artist_on_show', ['artistId', 'onShow', 'addedAt'])
    .index('by_on_show', ['onShow', 'addedAt'])
    .index('by_medium', ['onShow', 'medium', 'addedAt'])
    .index('by_availability', ['onShow', 'availability', 'addedAt'])
    .index('by_medium_and_availability', [
      'onShow',
      'medium',
      'availability',
      'addedAt',
    ]),

  auctions: defineTable({
    artworkId: v.id('artworks'),
    artistId: v.id('artists'),
    status: auctionStatus,
    startCents: v.number(),
    /** The lowest price the artist will take. Bidders only learn it exists. */
    reserveCents: v.optional(v.number()),
    /** Moves back when somebody bids at the last minute. */
    endsAt: v.number(),
    /** The highest bid so far. Unset until there is one. */
    top: v.optional(
      v.object({ patronId: v.id('patrons'), amountCents: v.number() }),
    ),
    bidCount: v.number(),
  })
    .index('by_artwork', ['artworkId'])
    .index('by_status_and_end', ['status', 'endsAt']),

  /** Every bid ever made. Bids are never changed or taken back. */
  bids: defineTable({
    auctionId: v.id('auctions'),
    patronId: v.id('patrons'),
    amountCents: v.number(),
  })
    .index('by_auction_and_patron', ['auctionId', 'patronId'])
    .index('by_patron', ['patronId']),

  orders: defineTable({
    artworkId: v.id('artworks'),
    artistId: v.id('artists'),
    patronId: v.id('patrons'),
    /** Set when they won it, and unset when they bought it outright. */
    auctionId: v.optional(v.id('auctions')),
    /** The card to charge the winner, as it was when they won. */
    cardId: v.optional(v.string()),
    /** The winner's card was refused, so they have to pay by hand. */
    chargeFailedAt: v.optional(v.number()),
    /** The patron's details when they ordered, so later changes can't alter it. */
    buyerName: v.string(),
    buyerEmail: v.string(),
    /** The price when the buyer started, so a later change can't alter it. */
    amountCents: v.number(),
    /** The gallery's part of that. The artist gets the rest. */
    galleryCents: v.number(),
    status: orderStatus,
    holdEndsAt: v.number(),
    /** Stripe's payment page for this order. */
    checkout: v.optional(v.object({ id: v.string(), url: v.string() })),
    /** Stripe's id for the payment. */
    paymentReference: v.optional(v.string()),
    /** Unset for a payment that came too late to be a sale. */
    paidAt: v.optional(v.number()),
    deliverTo: v.optional(deliverTo),
    sentAt: v.optional(v.number()),
    tracking: v.optional(v.string()),
    /** What the patron says is wrong. Nobody is paid until it's settled. */
    problem: v.optional(v.string()),
    /** The patron's bank has questioned the payment. Pauses the payout too. */
    disputed: v.optional(v.boolean()),
    arrivedAt: v.optional(v.number()),
    /** Stripe's id for the artist's share, once it has gone to them. */
    payoutReference: v.optional(v.string()),
    paidOutAt: v.optional(v.number()),
  })
    // Needed beside the next one to list a patron's orders newest first.
    // eslint-disable-next-line @convex-dev/no-duplicate-indexes
    .index('by_patron', ['patronId'])
    .index('by_patron_and_status', ['patronId', 'status'])
    .index('by_artist', ['artistId'])
    .index('by_payment', ['paymentReference'])
    /** Orders the gallery still holds money for, oldest first. */
    .index('by_standing', ['status', 'paidOutAt', 'paidAt']),
})
