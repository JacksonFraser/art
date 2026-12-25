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
  v.literal('reserved'),
  v.literal('sold'),
)

export const orderStatus = v.union(
  /** The artwork is held while the buyer pays. */
  v.literal('awaitingPayment'),
  v.literal('paid'),
  /** The buyer didn't pay in time and the artwork went back on sale. */
  v.literal('expired'),
  v.literal('cancelled'),
  /** Money arrived too late and the artwork isn't for sale any more. */
  v.literal('refundDue'),
)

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
  })
    .index('by_user', ['userId'])
    .index('by_slug', ['slug'])
    .index('by_on_show', ['onShow', 'name']),

  patrons: defineTable({
    userId: v.id('users'),
    name: v.string(),
    /** Where to write about an order. Starts as the Google address. */
    email: v.string(),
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

  orders: defineTable({
    artworkId: v.id('artworks'),
    patronId: v.id('patrons'),
    /** The patron's details when they ordered, so later changes can't alter it. */
    buyerName: v.string(),
    buyerEmail: v.string(),
    /** The price when the buyer started, so a later change can't alter it. */
    amountCents: v.number(),
    status: orderStatus,
    holdEndsAt: v.number(),
    paidAt: v.optional(v.number()),
    /** The payment provider's own id for the payment. */
    paymentReference: v.optional(v.string()),
  }).index('by_patron', ['patronId']),
})
