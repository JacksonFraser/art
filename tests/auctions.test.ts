import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, internal } from '../convex/_generated/api'
import type { FakeStripe } from './fakeStripe'
import {
  ADDRESS,
  artist,
  bidder,
  buy,
  find,
  openForBusiness,
  pageOf,
  patron,
  seeded,
  signIn,
  soon,
  tell,
} from './helpers'
import type { Gallery, Person } from './helpers'

/** Auctions, from the artist starting one to the winner's card being charged. */

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE
const TIDE = { slug: 'low-tide' }
let stripe: FakeStripe

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('GALLERY_ADMINS', 'boss@example.com')
  stripe = openForBusiness()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Mia, who can be paid, with one work that she'd sell outright for $500. */
async function withWork() {
  const t = await seeded()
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
  return { t, mia, artworkId }
}

const WORK = {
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

async function withAuction(options: { reserveCents?: number } = {}) {
  const { t, mia, artworkId } = await withWork()
  await mia.mutation(api.auctions.start, {
    artworkId,
    startCents: 10000,
    endsAt: Date.now() + 3 * DAY,
    ...options,
  })
  const sam = await bidder(t, stripe, 'sam@example.com')
  const kim = await bidder(t, stripe, 'kim@example.com')
  return { t, mia, artworkId, sam, kim }
}

const bid = (who: Person, dollars: number) =>
  who.mutation(api.auctions.bid, { ...TIDE, amountCents: dollars * 100 })

const latest = (t: Gallery) =>
  t.run(async (ctx) => (await ctx.db.query('auctions').order('desc').first())!)
const orders = (t: Gallery) => t.run((ctx) => ctx.db.query('orders').collect())

/** Run the clock to where the auction ends, late bids included. */
async function timeUp(t: Gallery) {
  while ((await latest(t)).status === 'running') {
    vi.advanceTimersByTime((await latest(t)).endsAt - Date.now())
    await t.finishInProgressScheduledFunctions()
  }
  await soon(t)
}

test('the highest bidder wins and their saved card is charged', async () => {
  const { t, mia, sam, kim } = await withAuction()
  await bid(sam, 100)
  await bid(kim, 110)
  await bid(sam, 200)
  await timeUp(t)

  const [order] = await orders(t)
  expect(order).toMatchObject({
    status: 'paid',
    amountCents: 20000,
    galleryCents: 4000,
    buyerEmail: 'sam@example.com',
    deliverTo: ADDRESS,
  })
  expect(await orders(t)).toHaveLength(1)
  expect([...stripe.payments.values()].map((p) => p.amount)).toEqual([20000])
  expect((await find(t, 'low-tide')).availability).toBe('sold')
  expect((await latest(t)).status).toBe('won')

  // From here it's a sale like any other.
  const orderId = order!._id
  await mia.mutation(api.sales.markSent, { orderId })
  await sam.mutation(api.orders.confirmArrival, { orderId })
  await soon(t)
  expect(stripe.transfers).toMatchObject([{ amount: 16000 }])
})

test('nobody can bid without a saved card, an address and agreeing', async () => {
  const { t } = await withAuction()
  const lee = await patron(t, 'lee@example.com')
  await expect(bid(lee, 100)).rejects.toThrow('Save a card')
  const save = (changes: object) =>
    lee.action(api.cards.save, { deliverTo: ADDRESS, agreed: true, ...changes })
  await expect(save({ agreed: false })).rejects.toThrow('Agree')
  await expect(
    save({ deliverTo: { ...ADDRESS, postcode: '90210' } }),
  ).rejects.toThrow('postcode')

  // Opening the page isn't enough: Stripe has to have the card.
  const url = await save({})
  await lee.action(api.cards.check)
  await expect(bid(lee, 100)).rejects.toThrow('Save a card')
  const session = stripe.saveCard(url.split('/').at(-1)!)
  expect(await tell(t, 'checkout.session.completed', session)).toBe(200)
  await bid(lee, 100)
  expect((await lee.query(api.account.me))!.patron!.card).toEqual({
    brand: 'visa',
    last4: '4242',
  })
})

test('nobody can bid signed out, or on their own work', async () => {
  const { t, mia } = await withAuction()
  await expect(bid(t as unknown as Person, 100)).rejects.toThrow('Sign in')
  await mia.mutation(api.collection.saveDetails, {
    name: 'Mia',
    email: 'mia@example.com',
  })
  const url = await mia.action(api.cards.save, { deliverTo: ADDRESS, agreed: true })
  stripe.saveCard(url.split('/').at(-1)!)
  await mia.action(api.cards.check)
  await expect(bid(mia, 100)).rejects.toThrow('your own')
})

test('each bid has to beat the last by a fair step', async () => {
  const { t, sam, kim } = await withAuction()
  await expect(bid(sam, 99)).rejects.toThrow('$100 or more')
  await bid(sam, 100)
  await expect(bid(sam, 150)).rejects.toThrow('already the highest')
  await expect(bid(kim, 100)).rejects.toThrow('$110 or more')
  await expect(bid(kim, 110.005)).rejects.toThrow('between')
  await expect(bid(kim, Number.NaN)).rejects.toThrow('between')
  await bid(kim, 110)
  expect(await latest(t)).toMatchObject({ bidCount: 2, top: { amountCents: 11000 } })
})

test('a bid in the last five minutes adds five more', async () => {
  const { t, sam, kim } = await withAuction()
  const { endsAt } = await latest(t)
  await bid(sam, 100)
  vi.advanceTimersByTime(endsAt - Date.now() - 6 * MINUTE)
  await bid(kim, 110)
  expect((await latest(t)).endsAt).toBe(endsAt)
  vi.advanceTimersByTime(2 * MINUTE)
  await bid(sam, 120)
  expect((await latest(t)).endsAt).toBe(endsAt + 5 * MINUTE)

  vi.advanceTimersByTime(endsAt - Date.now() + MINUTE)
  await t.finishInProgressScheduledFunctions()
  expect((await latest(t)).status).toBe('running')
  await bid(kim, 130)
  await timeUp(t)
  expect((await orders(t))[0]).toMatchObject({ amountCents: 13000 })
  await expect(bid(sam, 200)).rejects.toThrow('has ended')
})

test('it doesn’t sell below the lowest price the artist will take', async () => {
  const { t, sam, kim } = await withAuction({ reserveCents: 30000 })
  await bid(sam, 100)
  const seen = await kim.query(api.auctions.bySlug, TIDE)
  expect(seen).toMatchObject({ hasReserve: true, reserveMet: false })
  expect(JSON.stringify(seen)).not.toContain('30000')
  await timeUp(t)
  expect((await latest(t)).status).toBe('unsold')
  expect(await orders(t)).toEqual([])
  expect(stripe.payments.size).toBe(0)
  // It goes back to being for sale at Mia's own price.
  expect(await find(t, 'low-tide')).toMatchObject({
    availability: 'available',
    priceCents: 50000,
  })
})

test('the highest bidder can go higher to reach the artist’s lowest price', async () => {
  const { t, sam } = await withAuction({ reserveCents: 30000 })
  await bid(sam, 100)
  await bid(sam, 300)
  await expect(bid(sam, 400)).rejects.toThrow('already the highest')
  await timeUp(t)
  expect((await orders(t))[0]).toMatchObject({ status: 'paid', amountCents: 30000 })
})

test('an auction nobody bids in just ends', async () => {
  const { t } = await withAuction()
  await timeUp(t)
  expect((await latest(t)).status).toBe('unsold')
  expect((await find(t, 'low-tide')).availability).toBe('available')
})

test('a winner whose card is refused can pay by hand', async () => {
  const { t } = await withAuction()
  const lee = await bidder(t, stripe, 'lee@example.com', false)
  await bid(lee, 100)
  await timeUp(t)
  const [order] = await orders(t)
  const orderId = order!._id
  expect(await lee.query(api.orders.get, { orderId })).toMatchObject({
    status: 'awaitingPayment',
    won: 'refused',
  })
  await expect(lee.action(api.payments.cancel, { orderId })).rejects.toThrow(
    'can’t be taken back',
  )

  const url = await lee.action(api.payments.payForWin, { orderId })
  expect(await lee.action(api.payments.payForWin, { orderId })).toBe(url)
  await tell(t, 'checkout.session.completed', stripe.pay(url.split('/').at(-1)!))
  expect((await orders(t))[0]!.status).toBe('paid')
  await expect(lee.action(api.payments.payForWin, { orderId })).rejects.toThrow(
    'nothing to pay',
  )
})

test('a winner who never pays loses it after two days', async () => {
  const { t } = await withAuction()
  const lee = await bidder(t, stripe, 'lee@example.com', false)
  await bid(lee, 100)
  await timeUp(t)
  vi.advanceTimersByTime(2 * DAY)
  await t.finishInProgressScheduledFunctions()
  expect((await orders(t))[0]!.status).toBe('expired')
  expect((await latest(t)).status).toBe('unpaid')
  expect((await find(t, 'low-tide')).availability).toBe('available')
})

test('when Stripe is down the winner is charged later, and only once', async () => {
  const { t, sam } = await withAuction()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await bid(sam, 100)
  stripe.setBusy(true)
  await timeUp(t)
  expect((await orders(t))[0]).toMatchObject({ status: 'awaitingPayment' })
  expect((await orders(t))[0]!.chargeFailedAt).toBeUndefined()
  stripe.setBusy(false)
  for (let i = 0; i < 2; i++) {
    await t.mutation(internal.orders.settle)
    await soon(t)
  }
  expect((await orders(t))[0]!.status).toBe('paid')
  expect(stripe.payments.size).toBe(1)
})

test('an auction can only start on work that’s ready to sell', async () => {
  const { t, mia, artworkId } = await withWork()
  const start = (changes: object = {}, who = mia) =>
    who.mutation(api.auctions.start, {
      artworkId,
      startCents: 10000,
      endsAt: Date.now() + DAY,
      ...changes,
    })
  await expect(start({ endsAt: Date.now() + MINUTE })).rejects.toThrow('an hour')
  await expect(start({ endsAt: Date.now() + 31 * DAY })).rejects.toThrow('30 days')
  await expect(start({ endsAt: Number.NaN })).rejects.toThrow('30 days')
  await expect(start({ startCents: 0 })).rejects.toThrow('starting price')
  await expect(start({ reserveCents: 10000 })).rejects.toThrow('above')
  const lee = await artist(t, 'lee@example.com', 'Lee')
  await expect(start({}, lee)).rejects.toThrow('isn’t yours')

  vi.stubEnv('BUYING', '')
  await expect(start()).rejects.toThrow('open yet')
  vi.stubEnv('BUYING', 'open')
  await mia.mutation(api.studio.updateWork, {
    id: artworkId,
    work: { ...WORK, published: false },
  })
  await expect(start()).rejects.toThrow('Show it')
  await mia.mutation(api.studio.updateWork, { id: artworkId, work: WORK })
  await start()
  await expect(start()).rejects.toThrow('already being sold')
})

test('work in an auction can’t be bought, changed or deleted', async () => {
  const { t, mia, artworkId } = await withAuction()
  const lee = await patron(t, 'lee@example.com')
  await expect(buy(lee, 'low-tide')).rejects.toThrow('isn’t for sale')
  await expect(
    mia.mutation(api.studio.updateWork, { id: artworkId, work: WORK }),
  ).rejects.toThrow('while people are bidding')
  await expect(
    mia.mutation(api.studio.removeWork, { id: artworkId }),
  ).rejects.toThrow('Stop that first')
})

test('an artist can stop an auction until somebody bids, the gallery always', async () => {
  const { t, mia, artworkId, sam } = await withAuction()
  await mia.mutation(api.auctions.stop, { artworkId })
  expect((await latest(t)).status).toBe('stopped')
  await mia.mutation(api.auctions.start, {
    artworkId,
    startCents: 10000,
    endsAt: Date.now() + DAY,
  })
  await bid(sam, 100)
  await expect(mia.mutation(api.auctions.stop, { artworkId })).rejects.toThrow(
    'only the gallery',
  )
  await expect(
    mia.mutation(api.moderation.stopAuction, { artworkId }),
  ).rejects.toThrow('Only the gallery')
  const boss = await signIn(t, 'boss@example.com')
  await boss.mutation(api.moderation.stopAuction, { artworkId })
  await t.finishAllScheduledFunctions(() => vi.advanceTimersByTime(DAY))
  expect(await orders(t)).toEqual([])
  expect(stripe.payments.size).toBe(0)
})

test('nobody is charged for work the gallery has taken down', async () => {
  const { t, artworkId, sam, kim } = await withAuction()
  await bid(sam, 100)
  const boss = await signIn(t, 'boss@example.com')
  await boss.mutation(api.moderation.setWorkHidden, { id: artworkId, hidden: true })
  await expect(bid(kim, 110)).rejects.toThrow('has ended')
  await timeUp(t)
  expect((await latest(t)).status).toBe('stopped')
  expect(await orders(t)).toEqual([])
})

test('bidders see where they stand, and nobody sees who else is bidding', async () => {
  const { t, sam, kim } = await withAuction()
  await bid(sam, 100)
  await bid(kim, 110)
  const see = (who: Person | Gallery) => who.query(api.auctions.bySlug, TIDE)
  expect(await see(sam)).toMatchObject({ leading: false, outbid: true })
  expect(await see(kim)).toMatchObject({ leading: true, outbid: false })
  expect(await see(t)).toMatchObject({
    leading: false,
    outbid: false,
    lowestNextCents: 12000,
  })
  const page = JSON.stringify(await t.query(api.artworks.bySlug, TIDE))
  expect(page).not.toContain('Buyer')
  expect(page).not.toContain('example.com')
  expect(await sam.query(api.auctions.mine)).toMatchObject([
    { status: 'running', leading: false, bidCents: 10000, topCents: 11000 },
  ])
  await timeUp(t)
  expect(await kim.query(api.auctions.mine)).toMatchObject([
    { status: 'won', leading: true },
  ])
})

test('the card can’t be removed while its owner is the highest bidder', async () => {
  const { sam, kim } = await withAuction()
  await bid(sam, 100)
  await expect(sam.action(api.cards.remove)).rejects.toThrow('highest bidder')
  await bid(kim, 110)
  await sam.action(api.cards.remove)
  expect((await sam.query(api.account.me))!.patron!.card).toBeUndefined()
  expect(stripe.cards.size).toBe(1)
  // An old message from Stripe doesn't bring it back.
  await sam.action(api.cards.check)
  await expect(bid(sam, 120)).rejects.toThrow('Save a card')
})

test('auctions count as for sale, and can be found on their own', async () => {
  const { t } = await withAuction()
  const titles = async (only: 'forSale' | 'auctions', medium?: 'painting' | 'glass') =>
    (await t.query(api.artworks.list, { only, medium, ...pageOf() })).page.map(
      (a) => a.title,
    )
  expect(await titles('auctions')).toEqual(['Low Tide'])
  expect(await titles('auctions', 'glass')).toEqual([])
  // Whatever has a price comes first, then what's being bid on.
  expect((await titles('forSale')).at(-1)).toBe('Low Tide')
  expect(await titles('forSale')).toHaveLength(8)
})

test('an auction whose close went missing is closed within the hour', async () => {
  const { t, sam } = await withAuction()
  await bid(sam, 100)
  const auction = await latest(t)
  await t.run((ctx) => ctx.db.patch(auction._id, { endsAt: Date.now() - 1 }))
  await t.mutation(internal.auctions.closeLate)
  await soon(t)
  await soon(t)
  expect((await orders(t))[0]!.status).toBe('paid')
})
