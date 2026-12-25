import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, internal } from '../convex/_generated/api'
import type { FakeStripe } from './fakeStripe'
import {
  artist,
  buy,
  find,
  openForBusiness,
  order,
  patron,
  payable,
  seeded,
  signIn,
  soon,
  tell,
} from './helpers'
import type { Gallery } from './helpers'

/** Buying, from holding a work to the artist being paid, on a pretend Stripe. */

const RIDGE = 'ridge-at-ten-past-five'
const TIDE = 'two-boats-one-tide'
const DAY = 24 * 60 * 60 * 1000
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

async function withPatron() {
  const t = await payable(await seeded())
  return { t, sam: await patron(t) }
}

const holdRunsOut = (t: Gallery) =>
  t.finishAllScheduledFunctions(() => vi.advanceTimersByTime(35 * 60 * 1000))

const everyHour = async (t: Gallery) => {
  await t.mutation(internal.orders.settle)
  await soon(t)
}

/** An artist who finished Stripe's form, with one work a patron has paid for. */
async function withSale() {
  const { t, sam } = await withPatron()
  const mia = await artist(t, 'mia@example.com', 'Mia Okoro')
  await mia.action(api.payouts.setUp)
  const [[accountId, account] = []] = stripe.accounts
  account!.ready = true
  await mia.action(api.payouts.check)

  const storageId = await t.run((ctx) =>
    ctx.storage.store(new Blob(['picture'], { type: 'image/jpeg' })),
  )
  await mia.mutation(api.studio.addWork, {
    work: {
      title: 'Low Tide',
      description: 'The flats at six in the morning.',
      medium: 'painting',
      materials: 'Oil on board',
      year: 2025,
      widthCm: 40,
      heightCm: 30,
      alt: '',
      published: true,
      priceCents: 50000,
    },
    image: { storageId, width: 1200, height: 900 },
  })
  const { orderId, sessionId } = await buy(sam, 'low-tide')
  const session = stripe.pay(sessionId)
  await tell(t, 'checkout.session.completed', session)
  const payment = stripe.payments.get(session.payment_intent!)!
  return { t, sam, mia, orderId, session, payment, accountId: accountId! }
}

test('nobody can start an order until every setting is there', async () => {
  const { t, sam } = await withPatron()
  for (const setting of [
    'BUYING',
    'SITE_URL',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'GALLERY_CUT_PERCENT',
  ]) {
    openForBusiness()
    expect(await t.query(api.orders.buyingIsOpen)).toBe(true)
    vi.stubEnv(setting, '')
    expect(await t.query(api.orders.buyingIsOpen)).toBe(false)
    await expect(buy(sam, RIDGE)).rejects.toThrow('open yet')
  }
  expect((await find(t, RIDGE)).availability).toBe('available')
})

test('only one patron can hold an artwork', async () => {
  const { t, sam } = await withPatron()
  const kim = await patron(t, 'kim@example.com')
  await buy(sam, RIDGE)
  await expect(buy(kim, RIDGE)).rejects.toThrow('got there first')
})

test('a patron can only hold one artwork at a time', async () => {
  const { sam } = await withPatron()
  const { orderId } = await buy(sam, RIDGE)
  await expect(buy(sam, TIDE)).rejects.toThrow('already holding')
  await sam.action(api.payments.cancel, { orderId })
  await buy(sam, TIDE)
})

test('work that is not for sale cannot be bought', async () => {
  const { sam } = await withPatron()
  await expect(buy(sam, 'burning-off')).rejects.toThrow('isn’t for sale')
})

test('work cannot be bought until its artist can be paid', async () => {
  const t = await seeded()
  const sam = await patron(t)
  const page = () => t.query(api.artworks.bySlug, { slug: RIDGE })
  expect((await page())!.canBuy).toBe(false)
  await expect(buy(sam, RIDGE)).rejects.toThrow('can’t be paid yet')
  await payable(t)
  expect((await page())!.canBuy).toBe(true)
})

test('an unpaid hold runs out after its payment page has closed', async () => {
  const { t, sam } = await withPatron()
  const { orderId } = await buy(sam, RIDGE)
  expect((await find(t, RIDGE)).availability).toBe('reserved')
  await holdRunsOut(t)
  expect((await find(t, RIDGE)).availability).toBe('available')
  expect((await order(t, orderId)).status).toBe('expired')
})

test('cancelling closes the payment page and frees the artwork', async () => {
  const { t, sam } = await withPatron()
  const { orderId, sessionId } = await buy(sam, RIDGE)
  await sam.action(api.payments.cancel, { orderId })
  expect(stripe.sessions.get(sessionId)!.status).toBe('expired')
  expect((await find(t, RIDGE)).availability).toBe('available')

  // The first order's timer leaves the next buyer alone.
  const next = await buy(sam, RIDGE)
  await t.mutation(internal.orders.release, { orderId, status: 'expired' })
  expect((await find(t, RIDGE)).availability).toBe('reserved')
  expect((await order(t, next.orderId)).status).toBe('awaitingPayment')
})

test('cancelling after paying keeps the sale', async () => {
  const { t, sam } = await withPatron()
  const { orderId, sessionId } = await buy(sam, RIDGE)
  stripe.pay(sessionId)
  await expect(sam.action(api.payments.cancel, { orderId })).rejects.toThrow(
    'already gone through',
  )
  expect((await order(t, orderId)).status).toBe('paid')
})

test('a failure at Stripe lets the artwork go again', async () => {
  const { t, sam } = await withPatron()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  stripe.setDown(true)
  await expect(buy(sam, RIDGE)).rejects.toThrow('Stripe didn’t answer')
  expect((await find(t, RIDGE)).availability).toBe('available')
  stripe.setDown(false)
  await buy(sam, RIDGE)
})

test('only messages signed by Stripe count', async () => {
  const { t, sam } = await withPatron()
  const { orderId, sessionId } = await buy(sam, RIDGE)
  const session = { ...stripe.sessions.get(sessionId)!, payment_status: 'paid', payment_intent: 'pi_9' }
  const forged = await tell(t, 'checkout.session.completed', session, 'whsec_guess')
  expect(forged).toBe(400)
  expect((await order(t, orderId)).status).toBe('awaitingPayment')
})

test('paying marks it sold for good, however often Stripe says so', async () => {
  const { t, orderId, session } = await withSale()
  expect(await tell(t, 'checkout.session.completed', session)).toBe(200)
  await holdRunsOut(t)
  expect((await find(t, 'low-tide')).availability).toBe('sold')
  expect(await order(t, orderId)).toMatchObject({
    status: 'paid',
    galleryCents: 10000,
    deliverTo: { line1: '1 Example Street', city: 'Lismore', postcode: '2480' },
  })
})

test('a patron who is back before the message still gets their artwork', async () => {
  const { t, sam } = await withPatron()
  const { orderId, sessionId } = await buy(sam, RIDGE)
  await sam.action(api.payments.check, { orderId })
  expect((await order(t, orderId)).status).toBe('awaitingPayment')
  stripe.pay(sessionId)
  await sam.action(api.payments.check, { orderId })
  expect((await order(t, orderId)).status).toBe('paid')
})

test('the wrong amount is never taken as payment', async () => {
  const { t, sam } = await withPatron()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { orderId, sessionId } = await buy(sam, RIDGE)
  const session = { ...stripe.pay(sessionId), amount_total: 100 }
  await expect(tell(t, 'checkout.session.completed', session)).rejects.toThrow()
  expect((await order(t, orderId)).status).toBe('awaitingPayment')
})

test('a payment for something else on the same Stripe account is ignored', async () => {
  const { t, session } = await withSale()
  const other = { ...session, client_reference_id: 'a-poster', payment_intent: 'pi_77' }
  expect(await tell(t, 'checkout.session.completed', other)).toBe(200)
})

test('a payment that comes too late is refunded by itself', async () => {
  const { t, sam } = await withPatron()
  const kim = await patron(t, 'kim@example.com')
  const late = await buy(sam, RIDGE)
  await holdRunsOut(t)
  const second = await buy(kim, RIDGE)
  const session = stripe.pay(late.sessionId)
  await tell(t, 'checkout.session.completed', session)
  await soon(t)
  expect((await order(t, late.orderId)).status).toBe('refunded')
  expect(stripe.payments.get(session.payment_intent!)!.refunded).toBe(true)
  // Kim's order carries on.
  await tell(t, 'checkout.session.completed', stripe.pay(second.sessionId))
  expect((await order(t, second.orderId)).status).toBe('paid')
  expect((await find(t, RIDGE)).availability).toBe('sold')
})

test('the artist is paid once, and only after it arrives', async () => {
  const { t, sam, mia, orderId, accountId } = await withSale()
  await expect(
    sam.mutation(api.orders.confirmArrival, { orderId }),
  ).rejects.toThrow('hasn’t been sent')
  await mia.mutation(api.sales.markSent, { orderId, tracking: ' AP123 ' })
  await everyHour(t)
  expect(stripe.transfers).toEqual([])

  await sam.mutation(api.orders.confirmArrival, { orderId })
  await soon(t)
  expect(stripe.transfers).toMatchObject([
    { amount: 40000, destination: accountId, transfer_group: orderId },
  ])
  expect((await order(t, orderId)).paidOutAt).toBeDefined()

  await sam.mutation(api.orders.confirmArrival, { orderId })
  await everyHour(t)
  expect(stripe.transfers).toHaveLength(1)
})

test('a payout that went through but wasn’t written down isn’t sent again', async () => {
  const { t, sam, mia, orderId } = await withSale()
  await mia.mutation(api.sales.markSent, { orderId })
  await sam.mutation(api.orders.confirmArrival, { orderId })
  await soon(t)
  await t.run((ctx) =>
    ctx.db.patch(orderId, { paidOutAt: undefined, payoutReference: undefined }),
  )
  stripe.forgetKeys()
  await everyHour(t)
  expect(stripe.transfers).toHaveLength(1)
  expect((await order(t, orderId)).payoutReference).toBe(stripe.transfers[0]!.id)
})

test('it counts as arrived two weeks after it was sent', async () => {
  const { t, mia, orderId } = await withSale()
  await mia.mutation(api.sales.markSent, { orderId })
  vi.advanceTimersByTime(14 * DAY - 1000)
  await everyHour(t)
  expect((await order(t, orderId)).status).toBe('sent')
  vi.advanceTimersByTime(1000)
  await everyHour(t)
  expect((await order(t, orderId)).status).toBe('arrived')
  await everyHour(t)
  expect(stripe.transfers).toHaveLength(1)
})

test('a reported problem keeps the money still until the gallery settles it', async () => {
  const { t, sam, mia, orderId } = await withSale()
  const boss = await signIn(t, 'boss@example.com')
  await mia.mutation(api.sales.markSent, { orderId })
  const settlesAt = async () =>
    (await sam.query(api.orders.get, { orderId }))!.settlesAt
  expect(await settlesAt()).toBe((await order(t, orderId)).sentAt! + 14 * DAY)
  await sam.mutation(api.orders.reportProblem, { orderId, problem: 'It’s torn.' })
  expect(await settlesAt()).toBeUndefined()
  vi.advanceTimersByTime(20 * DAY)
  await everyHour(t)
  expect((await order(t, orderId)).status).toBe('sent')
  expect(await boss.query(api.moderation.openOrders)).toMatchObject([
    { id: orderId, problem: 'It’s torn.' },
  ])

  await boss.mutation(api.moderation.clearProblem, { id: orderId })
  await everyHour(t)
  expect((await order(t, orderId)).status).toBe('arrived')
})

test('the gallery can give the money back, and the artwork comes off sale', async () => {
  const { t, sam, mia, orderId, payment } = await withSale()
  const boss = await signIn(t, 'boss@example.com')
  await mia.mutation(api.sales.markSent, { orderId })
  for (const someone of [sam, mia, t]) {
    await expect(
      someone.mutation(api.moderation.refundOrder, { id: orderId }),
    ).rejects.toThrow()
  }
  await boss.mutation(api.moderation.refundOrder, { id: orderId })
  await soon(t)
  expect(payment.refunded).toBe(true)
  expect((await order(t, orderId)).status).toBe('refunded')
  const artwork = await find(t, 'low-tide')
  expect(artwork.availability).toBe('notForSale')
  expect(artwork.priceCents).toBeUndefined()
  await expect(
    sam.mutation(api.orders.confirmArrival, { orderId }),
  ).rejects.toThrow()
  expect(stripe.transfers).toEqual([])
})

test('once it has arrived, the gallery can’t refund it as well', async () => {
  const { t, sam, mia, orderId } = await withSale()
  const boss = await signIn(t, 'boss@example.com')
  await mia.mutation(api.sales.markSent, { orderId })
  await sam.mutation(api.orders.confirmArrival, { orderId })
  await expect(
    boss.mutation(api.moderation.refundOrder, { id: orderId }),
  ).rejects.toThrow('too late')
})

test('a work that’s never sent is refunded after 30 days', async () => {
  const { t, orderId, payment } = await withSale()
  vi.advanceTimersByTime(29 * DAY)
  await everyHour(t)
  expect((await order(t, orderId)).status).toBe('paid')
  vi.advanceTimersByTime(DAY)
  await everyHour(t)
  expect((await order(t, orderId)).status).toBe('refunded')
  expect(payment.refunded).toBe(true)
})

test('an artist can call off a sale before sending it, not after', async () => {
  const { t, mia, orderId, payment } = await withSale()
  await mia.mutation(api.sales.callOff, { orderId })
  await soon(t)
  expect(payment.refunded).toBe(true)
  await expect(mia.mutation(api.sales.markSent, { orderId })).rejects.toThrow(
    'already moved on',
  )
})

test('a refund that fails is tried again', async () => {
  const { t, mia, orderId } = await withSale()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  stripe.setDown(true)
  await mia.mutation(api.sales.callOff, { orderId })
  await soon(t)
  expect((await order(t, orderId)).status).toBe('refundDue')
  stripe.setDown(false)
  await everyHour(t)
  expect((await order(t, orderId)).status).toBe('refunded')
})

test('a payment the patron’s bank questions is not paid out until it’s settled', async () => {
  const { t, sam, mia, orderId, payment } = await withSale()
  await mia.mutation(api.sales.markSent, { orderId })
  const dispute = { id: payment.id.replace('pi_', 'du_') }
  payment.dispute = 'needs_response'
  await tell(t, 'charge.dispute.created', dispute)
  await sam.mutation(api.orders.confirmArrival, { orderId })
  await everyHour(t)
  expect(stripe.transfers).toEqual([])

  payment.dispute = 'won'
  await tell(t, 'charge.dispute.closed', dispute)
  // Stripe doesn't promise to send them in order.
  await tell(t, 'charge.dispute.created', dispute)
  await everyHour(t)
  expect(stripe.transfers).toHaveLength(1)
})

test('a dispute stops the payout, even before its message', async () => {
  const { t, sam, mia, orderId, payment } = await withSale()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await mia.mutation(api.sales.markSent, { orderId })
  payment.dispute = 'needs_response'
  await sam.mutation(api.orders.confirmArrival, { orderId })
  await soon(t)
  expect(stripe.transfers).toEqual([])

  payment.dispute = 'lost'
  await tell(t, 'charge.dispute.closed', { id: payment.id.replace('pi_', 'du_') })
  expect((await order(t, orderId)).status).toBe('refunded')
})

test('a refund made at Stripe itself stops the payout, even before its message', async () => {
  const { t, sam, mia, orderId, payment } = await withSale()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await mia.mutation(api.sales.markSent, { orderId })
  payment.refunded = true
  await sam.mutation(api.orders.confirmArrival, { orderId })
  await soon(t)
  expect(stripe.transfers).toEqual([])
  await tell(t, 'charge.refunded', { payment_intent: payment.id, refunded: true })
  expect((await order(t, orderId)).status).toBe('refunded')
})

test('nobody else can see or touch an order', async () => {
  const { t, mia, orderId } = await withSale()
  const kim = await patron(t, 'kim@example.com')
  const other = await artist(t, 'lee@example.com', 'Lee')
  for (const someone of [kim, mia, t]) {
    expect(await someone.query(api.orders.get, { orderId })).toBeNull()
    await expect(
      someone.mutation(api.orders.confirmArrival, { orderId }),
    ).rejects.toThrow('isn’t yours')
    await expect(
      someone.mutation(api.orders.reportProblem, { orderId, problem: 'x' }),
    ).rejects.toThrow('isn’t yours')
    await expect(
      someone.action(api.payments.cancel, { orderId }),
    ).rejects.toThrow('isn’t yours')
  }
  for (const someone of [kim, other]) {
    expect(await someone.query(api.sales.mine)).toEqual([])
    await expect(
      someone.mutation(api.sales.markSent, { orderId }),
    ).rejects.toThrow()
  }
})

test('an artist sees where to send it, until the money has gone back', async () => {
  const { t, mia, orderId } = await withSale()
  const [sale] = await mia.query(api.sales.mine)
  expect(sale).toMatchObject({
    status: 'paid',
    shareCents: 40000,
    buyer: { name: 'Sam Buyer', deliverTo: { city: 'Lismore' } },
  })
  await mia.mutation(api.sales.callOff, { orderId })
  await soon(t)
  const [undone] = await mia.query(api.sales.mine)
  expect(undone!.status).toBe('refunded')
  expect(undone!.buyer).toBeUndefined()
})

test('an artist has one Stripe account, however often they open its form', async () => {
  const t = await seeded()
  const mia = await artist(t, 'mia@example.com', 'Mia Okoro')
  const payouts = async () => (await mia.query(api.account.me))!.artist!.payouts
  expect(await payouts()).toBe('notStarted')
  const url = await mia.action(api.payouts.setUp)
  expect(await mia.action(api.payouts.setUp)).toBe(url)
  expect([...stripe.accounts.values()]).toEqual([
    { email: 'mia@example.com', ready: false },
  ])
  await mia.action(api.payouts.check)
  expect(await payouts()).toBe('unfinished')
  for (const account of stripe.accounts.values()) account.ready = true
  await mia.action(api.payouts.check)
  expect(await payouts()).toBe('ready')
})
