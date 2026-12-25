import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { env } from './_generated/server'

/** Who is calling, or null when they aren't signed in. */
export async function currentUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  return userId && (await ctx.db.get('users', userId))
}

export const artistOf = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('artists')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique()

export const patronOf = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('patrons')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique()

/** Who runs the gallery, as set in GALLERY_ADMINS. */
export const adminEmails = () =>
  (env.GALLERY_ADMINS ?? '')
    .toLowerCase()
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean)

export const isAdmin = ({ email }: { email?: string }) =>
  email !== undefined && adminEmails().includes(email.toLowerCase())

export async function requireUser(ctx: QueryCtx) {
  const user = await currentUser(ctx)
  if (!user) throw new ConvexError('Sign in first.')
  return user
}

/** Selling takes an artist's registration, whatever else the account has. */
export async function requireArtist(ctx: QueryCtx) {
  const user = await requireUser(ctx)
  const artist = await artistOf(ctx, user._id)
  if (!artist) throw new ConvexError('Register as an artist first.')
  return artist
}

/** Buying takes a patron's registration, whatever else the account has. */
export async function requirePatron(ctx: QueryCtx) {
  const user = await requireUser(ctx)
  const patron = await patronOf(ctx, user._id)
  if (!patron) throw new ConvexError('Register as a patron first.')
  return patron
}

export async function requireAdmin(ctx: QueryCtx) {
  const user = await requireUser(ctx)
  if (!isAdmin(user)) throw new ConvexError('Only the gallery can do that.')
  return user
}
