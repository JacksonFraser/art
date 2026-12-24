import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { env } from './_generated/server'

/** Who is calling, or null when they aren't signed in. */
export async function currentUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  return userId && (await ctx.db.get(userId))
}

export const artistOf = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('artists')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique()

export function isAdmin(user: { email?: string }) {
  if (!user.email) return false
  const admins = (env.GALLERY_ADMINS ?? '').toLowerCase().split(',')
  return admins.some((admin) => admin.trim() === user.email!.toLowerCase())
}

export async function requireUser(ctx: QueryCtx) {
  const user = await currentUser(ctx)
  if (!user) throw new ConvexError('Sign in first.')
  return user
}

export async function requireArtist(ctx: QueryCtx) {
  const user = await requireUser(ctx)
  const artist = await artistOf(ctx, user._id)
  if (!artist) throw new ConvexError('Set up your artist page first.')
  return artist
}

export async function requireAdmin(ctx: QueryCtx) {
  const user = await requireUser(ctx)
  if (!isAdmin(user)) throw new ConvexError('Only the gallery can do that.')
  return user
}
