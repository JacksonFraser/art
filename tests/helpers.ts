import { registerGoogleOauth } from '@convex-dev/auth/components/google/test'
import { registerCore, sessionIdentity } from '@convex-dev/auth/test'
import { convexTest } from 'convex-test'
import { api, components, internal } from '../convex/_generated/api'
import schema from '../convex/schema'

const modules = import.meta.glob('../convex/**/*.{ts,js}')

export function empty() {
  const t = convexTest(schema, modules)
  registerCore(t)
  registerGoogleOauth(t)
  return t
}

export async function seeded() {
  const t = empty()
  await t.action(internal.seed.run)
  return t
}

export type Gallery = ReturnType<typeof empty>

export const find = (t: Gallery, slug: string) =>
  t.run(async (ctx) => {
    const artwork = await ctx.db
      .query('artworks')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()
    return artwork!
  })

/** Sign in as if Google had just confirmed this address. */
export async function signIn(t: Gallery, email: string, emailVerified = true) {
  const userId = await t.mutation(internal.users.createUser, {
    method: { name: 'google', profile: { id: email, email, emailVerified } },
  })
  const tokens = await t.mutation(
    components.auth.public._internal_dangerous_signIn,
    {
      claims: { method: 'google', profile: {} },
      componentPath: 'authGoogle',
      userId,
      accessTokenTtlSeconds: 3600,
      refreshInactivityTimeoutSeconds: 86400,
      sessionMaxLifetimeSeconds: 86400,
    },
  )
  return t.withIdentity(sessionIdentity(tokens))
}

export type Person = Awaited<ReturnType<typeof signIn>>

/** Sign in and take the patrons' side. */
export async function patron(t: Gallery, email = 'sam@example.com') {
  const person = await signIn(t, email)
  await person.mutation(api.collection.saveDetails, { name: 'Sam Buyer', email })
  return person
}

/** Sign in and take the artists' side. */
export async function artist(t: Gallery, email: string, name: string) {
  const person = await signIn(t, email)
  await person.mutation(api.studio.saveProfile, { name, bio: 'Paints.' })
  return person
}
