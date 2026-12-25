import { setupGoogle } from '@convex-dev/auth/methods/google/server'
import { setupConvexAuth } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import { api, components, internal } from './_generated/api'
import { env, mutation } from './_generated/server'

const auth = setupConvexAuth({ component: components.auth })
export const { signOut, refreshSession, isAuthenticated } = auth

const google = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: [env.SITE_URL ?? 'http://localhost:3000'],
}).attachUserCallbacks({ createUser: internal.users.createUser })

export const completeSignInWithGoogle = google.completeSignInWithGoogle
/** Pages use `startSignInWithGoogle` below, which adds to this one. */
export const beginGoogle = google.startSignInWithGoogle

/**
 * Signing out here doesn't sign anyone out of Google, which would then pick the
 * same account again without asking. Someone who sells and buys has two, so
 * this has Google ask every time. The library has no setting for it.
 */
export const startSignInWithGoogle = mutation({
  args: { redirectTo: v.string() },
  returns: v.object({ redirect: v.string(), state: v.string() }),
  handler: async (ctx, args): Promise<{ redirect: string; state: string }> => {
    const { redirect, state } = await ctx.runMutation(
      api.auth.beginGoogle,
      args,
    )
    const url = new URL(redirect)
    url.searchParams.set('prompt', 'select_account')
    return { redirect: url.toString(), state }
  },
})
