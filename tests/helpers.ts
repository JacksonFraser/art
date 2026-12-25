import { registerGoogleOauth } from '@convex-dev/auth/components/google/test'
import { registerCore, sessionIdentity } from '@convex-dev/auth/test'
import { register as registerResend } from '@convex-dev/resend/test'
import { convexTest } from 'convex-test'
import Stripe from 'stripe'
import { vi } from 'vitest'
import { api, components, internal } from '../convex/_generated/api'
import type { Id } from '../convex/_generated/dataModel'
import schema from '../convex/schema'
import { fakeStripe } from './fakeStripe'
import type { FakeStripe } from './fakeStripe'

const modules = import.meta.glob('../convex/**/*.{ts,js}')

export function empty() {
  const t = convexTest(schema, modules)
  registerCore(t)
  registerGoogleOauth(t)
  registerResend(t)
  return t
}

export async function seeded() {
  const t = empty()
  await t.action(internal.seed.run)
  return t
}

/** Ask for the first page of a list, or the one after `cursor`. */
export const pageOf = (numItems = 100, cursor: string | null = null) => ({
  paginationOpts: { numItems, cursor },
})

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

const WEBHOOK_SECRET = 'whsec_pretend'

/** Open for business, with a pretend Stripe answering. Needs fake timers. */
export function openForBusiness() {
  vi.stubEnv('BUYING', 'open')
  vi.stubEnv('SITE_URL', 'https://art.example.com')
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_pretend')
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', WEBHOOK_SECRET)
  vi.stubEnv('GALLERY_CUT_PERCENT', '20')
  const stripe = fakeStripe()
  vi.stubGlobal('fetch', stripe.fetch)
  return stripe
}

/** Let the sample artists sell, as if Stripe had checked them. */
export async function payable(t: Gallery) {
  await t.run(async (ctx) => {
    for (const { _id } of await ctx.db.query('artists').collect()) {
      await ctx.db.patch(_id, { payoutsReady: true })
    }
  })
  return t
}

export const WORK = {
  title: 'Low Tide',
  description: 'The flats at six in the morning.',
  medium: 'painting' as const,
  materials: 'Oil on board',
  year: 2025,
  widthCm: 40,
  heightCm: 30,
  alt: '',
  published: true,
  priceCents: 50000,
}

/** Mia, who can be paid, with one work that she'd sell outright for $500. */
export async function seller(t: Gallery, stripe: FakeStripe) {
  const mia = await artist(t, 'mia@example.com', 'Mia Okoro')
  await mia.action(api.payouts.setUp)
  for (const account of stripe.accounts.values()) account.ready = true
  await mia.action(api.payouts.check)
  const storageId = await t.run((ctx) =>
    ctx.storage.store(new Blob(['picture'], { type: 'image/jpeg' })),
  )
  const artworkId = await mia.mutation(api.studio.addWork, {
    work: WORK,
    image: { storageId, width: 1200, height: 900 },
  })
  return { mia, artworkId }
}

/** Start an order and say which one it is. */
export async function buy(who: Person, slug: string) {
  const url = await who.action(api.payments.checkout, { slug })
  const sessionId = url.split('/').at(-1)!
  const orderId = await who.run(async (ctx) => {
    const orders = await ctx.db.query('orders').collect()
    return orders.find(({ checkout }) => checkout?.id === sessionId)!._id
  })
  return { orderId, sessionId }
}

/** A patron with an address and a saved card, ready to bid. */
export async function bidder(
  t: Gallery,
  stripe: FakeStripe,
  email: string,
  works = true,
) {
  const person = await patron(t, email)
  const url = await person.action(api.cards.save, { deliverTo: ADDRESS, agreed: true })
  stripe.saveCard(url.split('/').at(-1)!, works)
  await person.action(api.cards.check)
  return person
}

export const ADDRESS = {
  name: 'Sam Buyer',
  line1: '1 Example Street',
  city: 'Lismore',
  state: 'NSW',
  postcode: '2480',
}

/** Deliver a message to the gallery, signed the way Stripe signs them. */
export async function tell(
  t: Gallery,
  type: string,
  object: unknown,
  secret = WEBHOOK_SECRET,
) {
  const payload = JSON.stringify({ id: 'evt_1', object: 'event', type, data: { object } })
  const signature = await new Stripe('sk_test_pretend').webhooks.generateTestHeaderStringAsync(
    { payload, secret, cryptoProvider: Stripe.createSubtleCryptoProvider() },
  )
  const { status } = await t.fetch('/stripe/webhook', {
    method: 'POST',
    body: payload,
    headers: { 'stripe-signature': signature },
  })
  return status
}

/** Let whatever was scheduled for right now run. */
export async function soon(t: Gallery) {
  vi.advanceTimersByTime(1)
  await t.finishInProgressScheduledFunctions()
}

export const order = (t: Gallery, orderId: Id<'orders'>) =>
  t.run(async (ctx) => (await ctx.db.get('orders', orderId))!)
