import { v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import { query } from './_generated/server'
import { artistOf, currentUser, isAdmin, patronOf } from './access'
import { patronFields } from './collection'
import { deliverTo } from './schema'
import { buyingOpen, paymentsAreConnected } from './stripe'
import { profileFields } from './studio'

/** Who is signed in, and what they've registered as. */
export const me = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      isAdmin: v.boolean(),
      /** Whether buying and bidding are open yet. */
      canTrade: v.boolean(),
      /** Their Google address, to start a new patron's form with. */
      email: v.optional(v.string()),
      /** Each is null until they register for it. */
      artist: v.union(
        v.null(),
        v.object({
          ...profileFields,
          slug: v.string(),
          hidden: v.boolean(),
          /** Null while the gallery itself has no way to pay anyone. */
          payouts: v.union(
            v.null(),
            v.literal('notStarted'),
            v.literal('unfinished'),
            v.literal('ready'),
          ),
        }),
      ),
      patron: v.union(
        v.null(),
        v.object({
          ...patronFields,
          /** What they've saved to bid with. */
          card: v.optional(v.object({ brand: v.string(), last4: v.string() })),
          deliverTo: v.optional(deliverTo),
        }),
      ),
    }),
  ),
  handler: async (ctx) => {
    const user = await currentUser(ctx)
    if (!user) return null
    const [artist, patron] = await Promise.all([
      artistOf(ctx, user._id),
      patronOf(ctx, user._id),
    ])
    return {
      isAdmin: isAdmin(user),
      canTrade: buyingOpen(),
      email: user.email,
      artist: artist && {
        name: artist.name,
        location: artist.location,
        bio: artist.bio,
        slug: artist.slug,
        hidden: artist.hidden,
        payouts: payoutsOf(artist),
      },
      patron: patron && {
        name: patron.name,
        email: patron.email,
        card: patron.card && {
          brand: patron.card.brand,
          last4: patron.card.last4,
        },
        deliverTo: patron.deliverTo,
      },
    }
  },
})

function payoutsOf(artist: Doc<'artists'>) {
  if (!paymentsAreConnected()) return null
  if (artist.payoutsReady) return 'ready' as const
  return artist.stripeAccountId ? ('unfinished' as const) : ('notStarted' as const)
}
