import { ConvexError } from 'convex/values'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, internal } from '../convex/_generated/api'
import { sampleArtworks } from '../convex/samples'
import { find, seeded } from './helpers'
import type { Gallery } from './helpers'

const holdRunsOut = (t: Gallery) =>
  t.finishAllScheduledFunctions(() => vi.advanceTimersByTime(30 * 60 * 1000))

const RIDGE = 'ridge-at-ten-past-five'
const buy = (t: Gallery, slug = RIDGE) =>
  t.mutation(api.orders.start, {
    slug,
    buyerName: 'Sam Buyer',
    buyerEmail: 'sam@example.com',
  })

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('BUYING', 'open')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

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

test('an artwork page offers other work by the same artist', async () => {
  const t = await seeded()
  const page = await t.query(api.artworks.bySlug, { slug: RIDGE })
  expect(page!.moreByArtist).toHaveLength(2)
  expect(page!.moreByArtist.map((a) => a.slug)).not.toContain(RIDGE)
})

test('nobody can start an order until buying is open', async () => {
  const t = await seeded()
  vi.stubEnv('BUYING', '')
  expect(await t.query(api.orders.buyingIsOpen)).toBe(false)
  await expect(buy(t)).rejects.toThrow('open yet')
  expect((await find(t, RIDGE)).availability).toBe('available')
})

test('only one buyer can hold an artwork', async () => {
  const t = await seeded()
  await buy(t)
  await expect(buy(t)).rejects.toThrow('got there first')
})

test('work that is not for sale cannot be bought', async () => {
  const t = await seeded()
  await expect(buy(t, 'burning-off')).rejects.toThrow(ConvexError)
})

test('a buyer has to give a name and a working email address', async () => {
  const t = await seeded()
  const order = { slug: RIDGE, buyerName: 'Sam', buyerEmail: 'sam@' }
  await expect(t.mutation(api.orders.start, order)).rejects.toThrow('email')
  await expect(
    t.mutation(api.orders.start, {
      ...order,
      buyerName: ' ',
      buyerEmail: 'sam@example.com',
    }),
  ).rejects.toThrow('name')
})

test('an unpaid hold runs out and the artwork goes back on sale', async () => {
  const t = await seeded()
  const orderId = await buy(t)
  expect((await find(t, RIDGE)).availability).toBe('reserved')
  await holdRunsOut(t)
  expect((await find(t, RIDGE)).availability).toBe('available')
  expect((await t.query(api.orders.get, { orderId }))!.status).toBe('expired')
})

test('a cancelled order frees the artwork, and its timer leaves the next buyer alone', async () => {
  const t = await seeded()
  const orderId = await buy(t)
  await t.mutation(api.orders.cancel, { orderId })
  expect((await find(t, RIDGE)).availability).toBe('available')

  const next = await buy(t)
  await t.mutation(internal.orders.releaseHold, { orderId })
  expect((await find(t, RIDGE)).availability).toBe('reserved')
  expect((await t.query(api.orders.get, { orderId: next }))!.status).toBe(
    'awaitingPayment',
  )
})

test('paying marks it sold for good, however often it is confirmed', async () => {
  const t = await seeded()
  const orderId = await buy(t)
  const paid = { orderId, paymentReference: 'pay_1' }
  expect(await t.mutation(internal.orders.markPaid, paid)).toBe('paid')
  expect(await t.mutation(internal.orders.markPaid, paid)).toBe('paid')
  await t.mutation(api.orders.cancel, { orderId })
  await holdRunsOut(t)
  expect((await find(t, RIDGE)).availability).toBe('sold')
})

test('a late payment is flagged for refund when someone else has the artwork', async () => {
  const t = await seeded()
  const late = await buy(t)
  await holdRunsOut(t)
  const second = await buy(t)
  const pay = (orderId: typeof late, paymentReference: string) =>
    t.mutation(internal.orders.markPaid, { orderId, paymentReference })
  expect(await pay(late, 'pay_late')).toBe('refundDue')
  expect(await pay(second, 'pay_second')).toBe('paid')
})

test('an order never shows who the buyer is', async () => {
  const t = await seeded()
  const orderId = await buy(t)
  const order = await t.query(api.orders.get, { orderId })
  expect(JSON.stringify(order)).not.toMatch(/sam/i)
  expect(await t.query(api.orders.get, { orderId: 'nonsense' })).toBeNull()
})
