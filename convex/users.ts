import { vGoogleProfile } from '@convex-dev/auth/methods/google/server'
import { v } from 'convex/values'
import { internalMutation } from './_generated/server'

/** Runs once, the first time someone signs in with a Google account. */
export const createUser = internalMutation({
  args: {
    method: v.object({ name: v.literal('google'), profile: vGoogleProfile }),
  },
  returns: v.id('users'),
  handler: async (ctx, { method: { profile } }) =>
    await ctx.db.insert('users', {
      email: profile.emailVerified ? profile.email : undefined,
    }),
})
