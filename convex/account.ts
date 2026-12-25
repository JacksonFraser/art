import { v } from 'convex/values'
import { query } from './_generated/server'
import { artistOf, currentUser, isAdmin, patronOf } from './access'
import { patronFields } from './collection'
import { profileFields } from './studio'

/** Who is signed in, and which side of the gallery is theirs. */
export const me = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      isAdmin: v.boolean(),
      /** Their Google address, to start a new patron's form with. */
      email: v.optional(v.string()),
      /** Never both of these. Both null means they haven't chosen yet. */
      artist: v.union(
        v.null(),
        v.object({ ...profileFields, slug: v.string(), hidden: v.boolean() }),
      ),
      patron: v.union(v.null(), v.object(patronFields)),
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
      email: user.email,
      artist: artist && {
        name: artist.name,
        location: artist.location,
        bio: artist.bio,
        slug: artist.slug,
        hidden: artist.hidden,
      },
      patron: patron && { name: patron.name, email: patron.email },
    }
  },
})
