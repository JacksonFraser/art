import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../convex/_generated/api'
import {
  artist,
  buy,
  find,
  openForBusiness,
  patron,
  payable,
  seeded,
  signIn,
  tell,
} from './helpers'

/** Selling and buying each take a registration, and one account can have both. */

let stripe: ReturnType<typeof openForBusiness>
const RIDGE = { slug: 'ridge-at-ten-past-five' }
const details = { name: 'Sam', email: 'sam@example.com' }
const profile = { name: 'Sam', bio: 'Paints.' }
const work = {
  title: 'Low Tide',
  description: 'The flats at six in the morning.',
  medium: 'painting' as const,
  materials: 'Oil on board',
  year: 2025,
  widthCm: 40,
  heightCm: 30,
  alt: '',
  published: true,
  priceCents: 45000,
}

beforeEach(() => {
  vi.useFakeTimers()
  stripe = openForBusiness()
  vi.stubEnv('GALLERY_ADMINS', 'boss@example.com')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('someone new can neither sell nor buy until they register', async () => {
  const t = await seeded()
  const sam = await signIn(t, 'sam@example.com')
  expect(await sam.query(api.account.me)).toEqual({
    isAdmin: false,
    canTrade: true,
    email: 'sam@example.com',
    artist: null,
    patron: null,
  })
  await expect(buy(sam, RIDGE.slug)).rejects.toThrow(
    'Register as a patron',
  )
  await expect(sam.mutation(api.studio.startUpload)).rejects.toThrow(
    'Register as an artist',
  )
})

test('a patron cannot sell without registering as an artist', async () => {
  const t = await seeded()
  const sam = await patron(t)
  const storageId = await t.run((ctx) =>
    ctx.storage.store(new Blob(['picture'], { type: 'image/png' })),
  )
  const { _id: id } = await find(t, RIDGE.slug)
  for (const attempt of [
    sam.mutation(api.studio.startUpload),
    sam.mutation(api.studio.addWork, {
      work,
      image: { storageId, width: 10, height: 10 },
    }),
    sam.mutation(api.studio.updateWork, { id, work }),
    sam.mutation(api.studio.removeWork, { id }),
  ]) {
    await expect(attempt).rejects.toThrow('Register as an artist')
  }
})

test('an artist cannot buy without registering as a patron', async () => {
  const t = await seeded()
  const mia = await artist(t, 'mia@example.com', 'Mia Okoro')
  await expect(buy(mia, RIDGE.slug)).rejects.toThrow(
    'Register as a patron',
  )
  expect((await find(t, RIDGE.slug)).availability).toBe('available')
})

test('one account can register as both, in either order', async () => {
  for (const artistFirst of [true, false]) {
    const t = await payable(await seeded())
    const sam = await signIn(t, 'sam@example.com')
    const register = [
      () => sam.mutation(api.studio.saveProfile, profile),
      () => sam.mutation(api.collection.saveDetails, details),
    ]
    for (const step of artistFirst ? register : register.reverse()) await step()

    expect(await sam.query(api.account.me)).toMatchObject({
      artist: { slug: 'sam' },
      patron: details,
    })
    await sam.mutation(api.studio.startUpload)
    await buy(sam, RIDGE.slug)
    expect(await sam.query(api.collection.mine)).toHaveLength(1)
  }
})

test('nobody can buy their own work', async () => {
  const t = await seeded()
  const mia = await artist(t, 'mia@example.com', 'Mia Okoro')
  await mia.mutation(api.collection.saveDetails, details)
  const storageId = await t.run((ctx) =>
    ctx.storage.store(new Blob(['picture'], { type: 'image/png' })),
  )
  await mia.mutation(api.studio.addWork, {
    work,
    image: { storageId, width: 10, height: 10 },
  })
  await payable(t)
  const own = { slug: 'low-tide' }
  await expect(buy(mia, own.slug)).rejects.toThrow('your own')
  await buy(await patron(t), own.slug)
  expect((await find(t, own.slug)).availability).toBe('reserved')
})

test('nobody can buy without signing in', async () => {
  const t = await seeded()
  await expect(buy(t, RIDGE.slug)).rejects.toThrow(
    'Sign in first',
  )
  await expect(
    t.mutation(api.collection.saveDetails, details),
  ).rejects.toThrow('Sign in first')
  expect(await t.query(api.collection.mine)).toEqual([])
})

test('an artist from before patrons existed is still an artist', async () => {
  const t = await seeded()
  const mia = await artist(t, 'mia@example.com', 'Mia Okoro')
  await mia.mutation(api.studio.saveProfile, { ...profile, name: 'Mia O' })
  expect(await mia.query(api.account.me)).toMatchObject({
    artist: { name: 'Mia O', slug: 'mia-okoro' },
    patron: null,
  })
})

test('the gallery’s controls work whatever the account registered as', async () => {
  for (const side of ['neither', 'artist', 'patron']) {
    const t = await seeded()
    const boss = await signIn(t, 'boss@example.com')
    if (side === 'artist') await boss.mutation(api.studio.saveProfile, profile)
    if (side === 'patron') {
      await boss.mutation(api.collection.saveDetails, details)
    }
    expect((await boss.query(api.account.me))!.isAdmin).toBe(true)
    const { _id: id } = await find(t, RIDGE.slug)
    await boss.mutation(api.moderation.setWorkHidden, { id, hidden: true })
    expect(await t.query(api.artworks.bySlug, RIDGE)).toBeNull()
  }
})

test('a patron has to give a name and a working email address', async () => {
  const t = await seeded()
  const sam = await signIn(t, 'sam@example.com')
  const save = (changes: Partial<typeof details>) =>
    sam.mutation(api.collection.saveDetails, { ...details, ...changes })
  await expect(save({ name: ' ' })).rejects.toThrow('name')
  await expect(save({ email: 'sam@' })).rejects.toThrow('email')
  expect((await sam.query(api.account.me))!.patron).toBeNull()
})

test('an order belongs to its patron and to nobody else', async () => {
  const t = await payable(await seeded())
  const sam = await patron(t)
  const kim = await patron(t, 'kim@example.com')
  const mia = await artist(t, 'mia@example.com', 'Mia Okoro')
  const { orderId } = await buy(sam, RIDGE.slug)

  expect((await sam.query(api.orders.get, { orderId }))!.status).toBe(
    'awaitingPayment',
  )
  for (const other of [t, kim, mia]) {
    expect(await other.query(api.orders.get, { orderId })).toBeNull()
    await expect(
      other.action(api.payments.cancel, { orderId }),
    ).rejects.toThrow('isn’t yours')
    expect(await other.query(api.collection.mine)).toEqual([])
  }
  expect((await find(t, RIDGE.slug)).availability).toBe('reserved')
  expect(await sam.query(api.orders.get, { orderId: 'nonsense' })).toBeNull()
})

test('a collection holds what was bought, and drops what was let go', async () => {
  const t = await payable(await seeded())
  const sam = await patron(t)
  const { orderId } = await buy(sam, RIDGE.slug)
  const [held] = await sam.query(api.collection.mine)
  expect(held).toMatchObject({ status: 'awaitingPayment', artwork: RIDGE })

  await sam.action(api.payments.cancel, { orderId })
  expect(await sam.query(api.collection.mine)).toEqual([])

  const { orderId: again, sessionId } = await buy(sam, RIDGE.slug)
  await tell(t, 'checkout.session.completed', stripe.pay(sessionId))
  const mine = await sam.query(api.collection.mine)
  expect(mine).toHaveLength(1)
  expect(mine[0]).toMatchObject({ id: again, status: 'paid' })
})

test('an order keeps the details it was made with', async () => {
  const t = await payable(await seeded())
  const sam = await patron(t)
  const { orderId } = await buy(sam, RIDGE.slug)
  await sam.mutation(api.collection.saveDetails, {
    name: 'Samira Buyer',
    email: 'new@example.com',
  })
  const order = await t.run((ctx) => ctx.db.get(orderId))
  expect(order).toMatchObject({
    buyerName: 'Sam Buyer',
    buyerEmail: 'sam@example.com',
  })
})
