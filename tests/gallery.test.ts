import { convexTest } from 'convex-test'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, internal } from '../convex/_generated/api'
import { sampleArtworks } from '../convex/samples'
import schema from '../convex/schema'

const modules = import.meta.glob('../convex/**/*.{ts,js}')

async function seeded() {
  const t = convexTest(schema, modules)
  await t.action(internal.seed.run)
  return t
}

type Gallery = Awaited<ReturnType<typeof seeded>>

const find = (t: Gallery, slug: string) =>
  t.run(async (ctx) => {
    const artwork = await ctx.db
      .query('artworks')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()
    return artwork!
  })

const holdRunsOut = (t: Gallery) =>
  t.finishAllScheduledFunctions(() => vi.advanceTimersByTime(30 * 60 * 1000))

const buyer = { buyerName: 'Sam Buyer', buyerEmail: 'sam@example.com' }
const RIDGE = 'ridge-at-ten-past-five'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('seeding twice adds the samples once', async () => {
  const t = await seeded()
  await t.action(internal.seed.run)
  const { artworks } = await t.query(api.artworks.list, { limit: 100 })
  expect(artworks).toHaveLength(sampleArtworks.length)
})

test('artworks come newest first, a page at a time', async () => {
  const t = await seeded()
  const page = await t.query(api.artworks.list, { limit: 3 })
  expect(page.hasMore).toBe(true)
  expect(page.artworks.map((a) => a.title)).toEqual(
    sampleArtworks
      .slice(-3)
      .reverse()
      .map((a) => a.title),
  )
  const all = await t.query(api.artworks.list, {
    limit: sampleArtworks.length,
  })
  expect(all.hasMore).toBe(false)
})

test('filters narrow by medium and by what can be bought', async () => {
  const t = await seeded()
  const count = async (args: {
    medium?: 'glass' | 'painting'
    availableOnly?: boolean
  }) =>
    (await t.query(api.artworks.list, { ...args, limit: 100 })).artworks.length

  expect(await count({ medium: 'glass' })).toBe(2)
  expect(await count({ medium: 'glass', availableOnly: true })).toBe(1)
  expect(await count({ medium: 'painting', availableOnly: true })).toBe(2)
  expect(await count({ availableOnly: true })).toBe(7)
})

test('a draft is hidden everywhere', async () => {
  const t = await seeded()
  const { _id } = await find(t, RIDGE)
  await t.run((ctx) => ctx.db.patch(_id, { published: false }))

  expect(await t.query(api.artworks.bySlug, { slug: RIDGE })).toBeNull()
  const { artworks } = await t.query(api.artworks.list, { limit: 100 })
  expect(artworks.map((a) => a.slug)).not.toContain(RIDGE)
  const artist = await t.query(api.artists.bySlug, { slug: 'wren-halloway' })
  expect(artist!.artworks.map((a) => a.slug)).not.toContain(RIDGE)
})

test('an artwork page offers other work by the same artist', async () => {
  const t = await seeded()
  const page = await t.query(api.artworks.bySlug, { slug: RIDGE })
  expect(page!.moreByArtist).toHaveLength(2)
  expect(page!.moreByArtist.map((a) => a.slug)).not.toContain(RIDGE)
})

test('only one buyer can hold an artwork', async () => {
  const t = await seeded()
  const { _id: artworkId } = await find(t, RIDGE)
  await t.mutation(internal.orders.hold, { artworkId, ...buyer })
  await expect(
    t.mutation(internal.orders.hold, { artworkId, ...buyer }),
  ).rejects.toThrow('not available')
})

test('work that is not for sale cannot be held', async () => {
  const t = await seeded()
  const { _id: artworkId } = await find(t, 'burning-off')
  await expect(
    t.mutation(internal.orders.hold, { artworkId, ...buyer }),
  ).rejects.toThrow('not available')
})

test('an unpaid hold runs out and the artwork goes back on sale', async () => {
  const t = await seeded()
  const { _id: artworkId } = await find(t, RIDGE)
  await t.mutation(internal.orders.hold, { artworkId, ...buyer })
  expect((await find(t, RIDGE)).availability).toBe('reserved')

  await holdRunsOut(t)
  expect((await find(t, RIDGE)).availability).toBe('available')
})

test('paying marks it sold for good, however often it is confirmed', async () => {
  const t = await seeded()
  const { _id: artworkId } = await find(t, RIDGE)
  const orderId = await t.mutation(internal.orders.hold, {
    artworkId,
    ...buyer,
  })
  const paid = { orderId, paymentReference: 'pay_1' }
  expect(await t.mutation(internal.orders.markPaid, paid)).toBe('paid')
  expect(await t.mutation(internal.orders.markPaid, paid)).toBe('paid')

  await holdRunsOut(t)
  expect((await find(t, RIDGE)).availability).toBe('sold')
})

test('a late payment is flagged for refund when someone else has the artwork', async () => {
  const t = await seeded()
  const { _id: artworkId } = await find(t, RIDGE)
  const late = await t.mutation(internal.orders.hold, { artworkId, ...buyer })
  await holdRunsOut(t)

  const second = await t.mutation(internal.orders.hold, { artworkId, ...buyer })
  expect(
    await t.mutation(internal.orders.markPaid, {
      orderId: late,
      paymentReference: 'pay_late',
    }),
  ).toBe('refundDue')
  expect(
    await t.mutation(internal.orders.markPaid, {
      orderId: second,
      paymentReference: 'pay_second',
    }),
  ).toBe('paid')
})

test('the price is fixed when the buyer starts', async () => {
  const t = await seeded()
  const { _id: artworkId, priceCents } = await find(t, RIDGE)
  const orderId = await t.mutation(internal.orders.hold, {
    artworkId,
    ...buyer,
  })
  await t.run((ctx) => ctx.db.patch(artworkId, { priceCents: 1 }))
  const order = await t.run((ctx) => ctx.db.get(orderId))
  expect(order!.amountCents).toBe(priceCents)
})
