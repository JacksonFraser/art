/**
 * Just enough of Stripe to test against: it answers the calls the gallery
 * makes, and refuses the mistakes that Stripe would.
 */

interface Session {
  id: string
  url: string
  mode: string
  customer: string | null
  setup_intent: unknown
  status: 'open' | 'complete' | 'expired'
  payment_status: 'paid' | 'unpaid' | 'no_payment_required'
  currency: string
  amount_total: number
  client_reference_id: string
  payment_intent: string | null
  collected_information: unknown
}
interface Payment {
  id: string
  amount: number
  refunded: boolean
  /** How the bank's dispute stands, if there is one. */
  dispute: string | null
}
interface Transfer {
  id: string
  amount: number
  destination: string
  transfer_group: string
  source_transaction: string
}

const API = 'https://api.stripe.com'

export function fakeStripe() {
  const sessions = new Map<string, Session>()
  const payments = new Map<string, Payment>()
  const accounts = new Map<string, { email: string; ready: boolean }>()
  const transfers: Transfer[] = []
  /** Every saved card, and whether its bank will pay. */
  const cards = new Map<string, { customer: string; works: boolean }>()
  const answered = new Map<string, unknown>()
  let down = false
  let busy = false
  let ids = 0
  const newId = (kind: string) => `${kind}_${++ids}`

  function answer(method: string, url: URL, body: URLSearchParams, raw: string) {
    const [, version, ...path] = url.pathname.split('/')
    const what = `${method} ${version} ${path.join('/').replace(/\w+_\d+/, ':id')}`
    const id = path.find((part) => /^\w+_\d+$/.test(part)) ?? ''
    switch (what) {
      case 'POST v1 checkout/sessions': {
        const setup = body.get('mode') === 'setup'
        const minutes = (Number(body.get('expires_at')) * 1000 - Date.now()) / 60000
        if (!setup && minutes < 30) throw new Refusal('expires_at is too soon')
        if (setup && body.has('shipping_address_collection[allowed_countries][0]')) {
          throw new Refusal('no addresses when saving a card')
        }
        const session: Session = {
          id: newId('cs'),
          url: '',
          mode: body.get('mode')!,
          customer: body.get('customer'),
          setup_intent: null,
          status: 'open',
          payment_status: setup ? 'no_payment_required' : 'unpaid',
          currency: body.get('line_items[0][price_data][currency]')!,
          amount_total: Number(body.get('line_items[0][price_data][unit_amount]')),
          client_reference_id: body.get('client_reference_id')!,
          payment_intent: null,
          collected_information: null,
        }
        session.url = `https://checkout.stripe.com/${session.id}`
        sessions.set(session.id, session)
        return session
      }
      case 'GET v1 checkout/sessions/:id':
        return sessions.get(id)
      case 'POST v1 checkout/sessions/:id/expire': {
        const session = sessions.get(id)!
        if (session.status !== 'open') throw new Refusal('not open')
        session.status = 'expired'
        return session
      }
      case 'POST v1 customers':
        return { id: newId('cus') }
      case 'POST v1 payment_methods/:id/detach':
        cards.delete(id)
        return { id }
      case 'POST v1 payment_intents': {
        const card = cards.get(body.get('payment_method')!)
        if (card?.customer !== body.get('customer')) {
          throw new Refusal('No such card')
        }
        if (!card?.works) {
          throw new Refusal('Declined', 'card_declined', 'card_error')
        }
        const amount = Number(body.get('amount'))
        const payment = { id: newId('pi'), amount, refunded: false, dispute: null }
        payments.set(payment.id, payment)
        return { id: payment.id, amount, status: 'succeeded' }
      }
      case 'GET v1 payment_intents/:id': {
        const { amount, refunded } = payments.get(id)!
        const amount_refunded = refunded ? amount : 0
        return {
          id,
          latest_charge: { id: `ch_${id}`, refunded, amount_refunded },
        }
      }
      // Each payment has one dispute at most, so they can share a number.
      case 'GET v1 disputes/:id': {
        const payment_intent = id.replace('du_', 'pi_')
        return { id, payment_intent, status: payments.get(payment_intent)!.dispute }
      }
      case 'GET v1 disputes': {
        const status = payments.get(url.searchParams.get('payment_intent')!)!.dispute
        return { object: 'list', data: status ? [{ status }] : [], has_more: false }
      }
      case 'POST v1 refunds': {
        const payment = payments.get(body.get('payment_intent')!)!
        if (payment.refunded) {
          throw new Refusal('already refunded', 'charge_already_refunded')
        }
        payment.refunded = true
        return { id: newId('re'), status: 'succeeded' }
      }
      case 'GET v1 transfers': {
        const group = url.searchParams.get('transfer_group')
        const data = transfers.filter((made) => made.transfer_group === group)
        return { object: 'list', data, has_more: false }
      }
      case 'POST v1 transfers': {
        const destination = body.get('destination')!
        if (!accounts.get(destination)?.ready) throw new Refusal('cannot be paid')
        const transfer = {
          id: newId('tr'),
          amount: Number(body.get('amount')),
          destination,
          transfer_group: body.get('transfer_group')!,
          source_transaction: body.get('source_transaction')!,
        }
        transfers.push(transfer)
        return transfer
      }
      case 'POST v2 core/accounts': {
        const account = newId('acct')
        accounts.set(account, { email: JSON.parse(raw).contact_email, ready: false })
        return { id: account, object: 'v2.core.account' }
      }
      case 'GET v2 core/accounts/:id': {
        const status = accounts.get(id)!.ready ? 'active' : 'restricted'
        const stripe_balance = { stripe_transfers: { status } }
        return { id, configuration: { recipient: { capabilities: { stripe_balance } } } }
      }
      case 'POST v2 core/account_links':
        return { url: `https://connect.stripe.com/${JSON.parse(raw).account}` }
      default:
        throw new Error(`The pretend Stripe doesn’t know ${what}.`)
    }
  }

  const fetch = async (input: unknown, init: RequestInit = {}) => {
    const url = new URL(String(input))
    if (url.origin !== API) throw new Error(`Unexpected call to ${url.origin}.`)
    const reply = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      })
    // The library tries these again by itself, so say not to.
    if (busy) {
      return new Response('{"error":{"message":"busy"}}', {
        status: 500,
        headers: { 'stripe-should-retry': 'false' },
      })
    }
    if (down) return reply(400, { error: { message: 'pretending to be down' } })

    const key = new Headers(init.headers as HeadersInit).get('idempotency-key')
    if (key && answered.has(key)) return reply(200, answered.get(key))
    try {
      const raw = String(init.body ?? '')
      const body = answer(init.method ?? 'GET', url, new URLSearchParams(raw), raw)
      if (key) answered.set(key, body)
      return reply(200, body)
    } catch (error) {
      if (!(error instanceof Refusal)) throw error
      const { message, code, type } = error
      return reply(400, { error: { type, message, code } })
    }
  }

  return {
    fetch,
    payments,
    accounts,
    transfers,
    cards,
    sessions,
    setDown: (value: boolean) => void (down = value),
    /** Failing for reasons of its own, rather than refusing. */
    setBusy: (value: boolean) => void (busy = value),
    /** Forget the keys, as Stripe does after a day or so. */
    forgetKeys: () => answered.clear(),
    /** The patron types in a card on Stripe's page. */
    saveCard(sessionId: string, works = true) {
      const session = sessions.get(sessionId)!
      const id = newId('pm')
      cards.set(id, { customer: session.customer!, works })
      return Object.assign(session, {
        status: 'complete',
        setup_intent: {
          id: newId('seti'),
          payment_method: { id, card: { brand: 'visa', last4: '4242' } },
        },
      })
    },
    /** The patron pays on Stripe's page. */
    pay(sessionId: string) {
      const session = sessions.get(sessionId)!
      if (session.status !== 'open') throw new Error('That page has closed.')
      const payment = {
        id: newId('pi'),
        amount: session.amount_total,
        refunded: false,
        dispute: null,
      }
      payments.set(payment.id, payment)
      Object.assign(session, {
        status: 'complete',
        payment_status: 'paid',
        payment_intent: payment.id,
        collected_information: {
          shipping_details: {
            name: 'Sam Buyer',
            address: {
              line1: '1 Example Street',
              line2: null,
              city: 'Lismore',
              state: 'NSW',
              postal_code: '2480',
              country: 'AU',
            },
          },
        },
      })
      return session
    },
  }
}

class Refusal extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly type = 'invalid_request_error',
  ) {
    super(message)
  }
}

export type FakeStripe = ReturnType<typeof fakeStripe>
