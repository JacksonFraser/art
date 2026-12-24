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
  /** Money arrived after the hold ran out and someone else has the artwork. */
  v.literal('refundDue'),
)

export default defineSchema({
  artists: defineTable({
    name: v.string(),
    slug: v.string(),
    location: v.optional(v.string()),
    bio: v.string(),
  })
    .index('by_slug', ['slug'])
    .index('by_name', ['name']),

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
    /** Drafts stay false and never leave the backend. */
    published: v.boolean(),
    publishedAt: v.number(),
    availability,
    /** Whole cents in Australian dollars. Unset when it isn't for sale. */
    priceCents: v.optional(v.number()),
  })
    .index('by_slug', ['slug'])
    .index('by_artist', ['artistId', 'published', 'publishedAt'])
    .index('by_published', ['published', 'publishedAt'])
    .index('by_medium', ['published', 'medium', 'publishedAt'])
    .index('by_availability', ['published', 'availability', 'publishedAt'])
    .index('by_medium_and_availability', [
      'published',
      'medium',
      'availability',
      'publishedAt',
    ]),

  orders: defineTable({
    artworkId: v.id('artworks'),
    buyerName: v.string(),
    buyerEmail: v.string(),
    /** The price when the buyer started, so a later change can't alter it. */
    amountCents: v.number(),
    status: orderStatus,
    holdEndsAt: v.number(),
    paidAt: v.optional(v.number()),
    /** The payment provider's own id for the payment. */
    paymentReference: v.optional(v.string()),
  }),
})
