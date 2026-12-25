import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, internal } from '../convex/_generated/api'
import { write } from '../convex/letters'
import { fakeResend } from './fakeResend'
import type { FakeStripe } from './fakeStripe'
import {
  bidder,
  buy,
  openForBusiness,
  patron,
  seeded,
  seller,
  signIn,
  soon,
  tell,
} from './helpers'
import type { Gallery, Person } from './helpers'

/** Who hears what by email, on a pretend Resend. */

const DAY = 24 * 60 * 60 * 1000
const TIDE = { slug: 'low-tide' }
let stripe: FakeStripe
let resend: ReturnType<typeof fakeResend>

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.stubEnv('GALLERY_ADMINS', 'boss@example.com, helper@example.com')
  vi.stubEnv('RESEND_API_KEY', 're_pretend')
  vi.stubEnv('EMAIL_FROM', 'Art <hello@example.com>')
  stripe = openForBusiness()
  resend = fakeResend(stripe.fetch as typeof fetch)
  vi.stubGlobal('fetch', resend.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Emails go out in batches, so give them a moment. Empties the outbox. */
async function sent(t: Gallery, seconds = 5) {
  for (let i = 0; i < seconds * 4; i++) {
    vi.advanceTimersByTime(250)
    await t.finishInProgressScheduledFunctions()
  }
  return resend.outbox.splice(0)
}

/** Who got which email since last time. */
async function post(t: Gallery, seconds?: number) {
  return (await sent(t, seconds))
    .map(({ to, subject }) => `${to.join()}: ${subject}`)
    .sort()
}

/** Sam has paid Mia $500 for Low Tide. */
async function withSale() {
  const t = await seeded()
  const { mia, artworkId } = await seller(t, stripe)
  const sam = await patron(t)
  const { orderId, sessionId } = await buy(sam, 'low-tide')
  await tell(t, 'checkout.session.completed', stripe.pay(sessionId))
  return { t, mia, sam, orderId, artworkId }
}

test('both sides hear about a sale, from paying to the artist being paid', async () => {
  const { t, mia, sam, orderId } = await withSale()
  // Stripe often says things twice.
  const [session] = [...stripe.sessions.values()].slice(-1)
  await tell(t, 'checkout.session.completed', session)
  expect(await post(t)).toEqual([
    'mia@example.com: You sold Low Tide',
    'sam@example.com: Low Tide is yours',
  ])
  await mia.mutation(api.sales.markSent, { orderId, tracking: 'AP123' })
  expect(await post(t)).toEqual(['sam@example.com: Low Tide is on its way'])
  await sam.mutation(api.orders.confirmArrival, { orderId })
  expect(await post(t)).toEqual(['mia@example.com: You’ve been paid for Low Tide'])
  await t.mutation(internal.orders.settle)
  expect(await post(t)).toEqual([])
})

test('an email says what happened, and leads to the right page', async () => {
  const { t, orderId } = await withSale()
  const emails = await sent(t)
  const toSam = emails.find(({ to }) => to[0] === 'sam@example.com')
  const toMia = emails.find(({ to }) => to[0] === 'mia@example.com')
  expect(toSam).toMatchObject({ from: 'Art <hello@example.com>' })
  for (const words of [toSam!.text, toSam!.html]) {
    expect(words).toContain('$500')
    expect(words).toContain(`https://art.example.com/orders/${orderId}`)
  }
  expect(toMia!.text).toContain('your share is $400')
  // Where Sam lives stays on the page, behind signing in.
  expect(toMia!.html + toMia!.text).not.toContain('Example Street')
})

test('a problem reaches the artist and everyone who runs the gallery, once', async () => {
  const { t, sam, orderId } = await withSale()
  await post(t)
  const report = (problem: string) =>
    sam.mutation(api.orders.reportProblem, { orderId, problem })
  await report('The frame is cracked.')
  await report('The frame is cracked, and the glass.')
  expect(await post(t)).toEqual([
    'boss@example.com: Order to settle: Low Tide',
    'helper@example.com: Order to settle: Low Tide',
    'mia@example.com: There’s a problem with Low Tide',
  ])
})

test('both sides hear when the money goes back', async () => {
  const { t, mia, orderId } = await withSale()
  await post(t)
  await mia.mutation(api.sales.callOff, { orderId })
  expect(await post(t)).toEqual([
    'mia@example.com: The sale of Low Tide is off',
    'sam@example.com: Your money for Low Tide is on its way back',
  ])
})

const bid = (who: Person, dollars: number) =>
  who.mutation(api.auctions.bid, { ...TIDE, amountCents: dollars * 100 })

async function withAuction(options: { reserveCents?: number } = {}) {
  const t = await seeded()
  const { mia, artworkId } = await seller(t, stripe)
  await mia.mutation(api.auctions.start, {
    artworkId,
    startCents: 10000,
    endsAt: Date.now() + DAY,
    ...options,
  })
  const sam = await bidder(t, stripe, 'sam@example.com')
  const kim = await bidder(t, stripe, 'kim@example.com', false)
  return { t, mia, artworkId, sam, kim }
}

/** Run the clock past the end of the auction. */
async function timeUp(t: Gallery) {
  vi.advanceTimersByTime(DAY)
  await t.finishInProgressScheduledFunctions()
  await soon(t)
}

test('a bidder hears when somebody bids more, and not about their own bids', async () => {
  const { t, sam, kim } = await withAuction({ reserveCents: 90000 })
  await bid(sam, 100)
  await bid(sam, 200)
  expect(await post(t)).toEqual([])
  await bid(kim, 300)
  expect(await post(t)).toEqual([
    'sam@example.com: Someone bid more than you on Low Tide',
  ])
  await bid(sam, 400)
  await bid(kim, 500)
  // Kim was only behind for a moment, so there's nothing to tell her.
  expect(await post(t)).toEqual([
    'sam@example.com: Someone bid more than you on Low Tide',
  ])
  await timeUp(t)
  expect(await post(t)).toEqual([
    'mia@example.com: Your auction of Low Tide has ended',
  ])
})

test('a winner hears that they won once they’ve paid', async () => {
  const { t, sam } = await withAuction()
  await bid(sam, 100)
  await timeUp(t)
  expect(await post(t)).toEqual([
    'mia@example.com: You sold Low Tide',
    'sam@example.com: You won Low Tide',
  ])
})

test('a winner whose card is refused hears in time to pay', async () => {
  const { t, kim } = await withAuction()
  await bid(kim, 100)
  await timeUp(t)
  await t.mutation(internal.orders.settle)
  expect(await post(t)).toEqual([
    'kim@example.com: You won Low Tide, but your card was refused',
  ])
  vi.advanceTimersByTime(2 * DAY)
  await t.finishInProgressScheduledFunctions()
  expect(await post(t)).toEqual([
    'mia@example.com: Low Tide didn’t sell after all',
  ])
})

test('the highest bidder hears when the gallery stops an auction', async () => {
  const { t, sam, artworkId } = await withAuction()
  await bid(sam, 100)
  const boss = await signIn(t, 'boss@example.com')
  await boss.mutation(api.moderation.stopAuction, { artworkId })
  expect(await post(t)).toEqual([
    'sam@example.com: The auction of Low Tide was stopped',
  ])
})

test.each(['RESEND_API_KEY', 'EMAIL_FROM'])(
  'nothing is sent without %s, and sales still work',
  async (setting) => {
    vi.stubEnv(setting, '')
    const { t, mia, orderId } = await withSale()
    await mia.mutation(api.sales.markSent, { orderId })
    expect(await post(t)).toEqual([])
  },
)

test('an email is tried again when Resend is down, and the sale stands', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  resend.setDown(true)
  const { t, sam, orderId } = await withSale()
  expect(await post(t)).toEqual([])
  expect(await sam.query(api.orders.get, { orderId })).toMatchObject({
    status: 'paid',
  })
  resend.setDown(false)
  expect(await post(t, 60)).toHaveLength(2)
})

test('nothing a stranger types can add to an email', () => {
  const letter = write({
    subject: 'You sold <b>Tide</b>\nBcc: everyone@example.com',
    says: ['Sam says: “<a href="https://bad.example">click</a> & pay”'],
    button: { label: 'See it', url: 'https://art.example.com/"><script>' },
  })
  expect(letter.subject).not.toContain('\n')
  expect(letter.html).not.toMatch(/<b>|<a href="https:\/\/bad|<script>/)
  expect(letter.html).toContain('&lt;a href=&quot;https://bad.example&quot;&gt;')
  expect(letter.text).toContain('& pay')
})
