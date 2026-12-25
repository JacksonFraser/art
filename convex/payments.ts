import { ConvexError, v } from 'convex/values'
import Stripe from 'stripe'
import type { Id } from './_generated/dataModel'
import { internal } from './_generated/api'
import type { ActionCtx } from './_generated/server'
import { action, env, httpAction, internalAction } from './_generated/server'
import { recordCard } from './cards'
import {
  CHECKOUT_MS,
  CURRENCY,
  idOf,
  pageAddress,
  stripe,
  stripeProblem,
} from './stripe'

/** Everything that moves money, all of it through Stripe. */

interface Payable {
  orderId: Id<'orders'>
  title: string
  artist: string
  email: string
  amountCents: number
}

/** Make Stripe's payment page for an order, and remember it. */
async function openPaymentPage(ctx: ActionCtx, order: Payable, key: string) {
  const { orderId, title, artist, email, amountCents } = order
  const orderPage = pageAddress(`/orders/${orderId}`)
  const session = await stripe().checkout.sessions.create(
    {
      mode: 'payment',
      client_reference_id: orderId,
      customer_email: email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: CURRENCY,
            unit_amount: amountCents,
            product_data: { name: title, description: `By ${artist}` },
          },
        },
      ],
      // Cards settle on the spot, so a paid session really is paid.
      allowed_payment_method_types: ['card'],
      adaptive_pricing: { enabled: false },
      shipping_address_collection: { allowed_countries: ['AU'] },
      payment_intent_data: {
        transfer_group: orderId,
        metadata: { orderId },
      },
      expires_at: Math.floor((Date.now() + CHECKOUT_MS) / 1000),
      success_url: `${orderPage}?paid=true`,
      cancel_url: orderPage,
    },
    { idempotencyKey: key },
  )
  if (!session.url) throw new Error('Stripe gave no payment page.')
  await ctx.runMutation(internal.orders.saveCheckout, {
    orderId,
    checkout: { id: session.id, url: session.url },
  })
  return session.url
}

/** Hold an artwork and open Stripe's payment page for it. */
export const checkout = action({
  args: { slug: v.string() },
  returns: v.string(),
  handler: async (ctx, args): Promise<string> => {
    const order = await ctx.runMutation(internal.orders.hold, args)
    const { orderId } = order
    try {
      return await openPaymentPage(ctx, order, `checkout_${orderId}`)
    } catch (error) {
      await ctx.runMutation(internal.orders.release, {
        orderId,
        status: 'cancelled',
      })
      return stripeProblem(error)
    }
  },
})

/** Charge the card a winner saved before they bid. Safe to ask for twice. */
export const chargeWinner = internalAction({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }): Promise<null> => {
    const win = await ctx.runQuery(internal.orders.winToCharge, { orderId })
    if (!win) return null
    const { customer, card, title, amountCents } = win
    try {
      if (!customer || !card) throw new NoCard()
      const payment = await stripe().paymentIntents.create(
        {
          amount: amountCents,
          currency: CURRENCY,
          customer,
          payment_method: card,
          allowed_payment_method_types: ['card'],
          off_session: true,
          confirm: true,
          description: title,
          transfer_group: orderId,
          metadata: { orderId },
        },
        { idempotencyKey: `win_${orderId}` },
      )
      if (payment.status !== 'succeeded') throw new NoCard()
      await ctx.runMutation(internal.orders.markPaid, {
        orderId,
        paymentReference: payment.id,
        amountCents: payment.amount,
      })
    } catch (error) {
      // Anything else could be Stripe having a moment, so it's tried again.
      const refused =
        error instanceof NoCard ||
        error instanceof Stripe.errors.StripeCardError ||
        error instanceof Stripe.errors.StripeInvalidRequestError
      if (!refused) throw error
      await ctx.runMutation(internal.orders.markChargeFailed, { orderId })
    }
    return null
  },
})

class NoCard extends Error {}

/** A payment page for a winner whose card was refused. */
export const payForWin = action({
  args: { orderId: v.id('orders') },
  returns: v.string(),
  handler: async (ctx, args): Promise<string> => {
    const win = await ctx.runQuery(internal.orders.ownWin, args)
    try {
      // Only ever one page at a time, so nobody can pay twice.
      if (win.checkoutId) {
        const last = await stripe().checkout.sessions.retrieve(win.checkoutId)
        if (last.status === 'open' && last.url) return last.url
        if (last.status === 'complete') {
          await recordPayment(ctx, last)
          throw new ConvexError('Your payment has already gone through.')
        }
      }
      const key = `checkout_${win.orderId}_after_${win.checkoutId ?? 'none'}`
      return await openPaymentPage(ctx, win, key)
    } catch (error) {
      return stripeProblem(error)
    }
  },
})

/**
 * The patron changed their mind. The payment page closes first, so nobody can
 * pay for an artwork that's back on sale.
 */
export const cancel = action({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const { orderId, checkoutId, won } = await ctx.runQuery(
      internal.orders.ownCheckout,
      args,
    )
    if (won) throw new ConvexError('A winning bid can’t be taken back.')
    if (checkoutId) {
      const sessions = stripe().checkout.sessions
      const session = await sessions
        .retrieve(checkoutId)
        .then((found) =>
          found.status === 'open' ? sessions.expire(checkoutId) : found,
        )
        .catch(stripeProblem)
      if (session.status === 'complete') {
        await recordPayment(ctx, session)
        throw new ConvexError('Your payment has already gone through.')
      }
    }
    await ctx.runMutation(internal.orders.release, {
      orderId,
      status: 'cancelled',
    })
    return null
  },
})

/** Ask Stripe directly, for a patron who's back before its message is. */
export const check = action({
  args: { orderId: v.string() },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const { checkoutId } = await ctx.runQuery(internal.orders.ownCheckout, args)
    if (!checkoutId) return null
    const session = await stripe()
      .checkout.sessions.retrieve(checkoutId)
      .catch(stripeProblem)
    await recordPayment(ctx, session)
    return null
  },
})

async function recordPayment(ctx: ActionCtx, session: Stripe.Checkout.Session) {
  const paymentReference = idOf(session.payment_intent)
  if (
    session.payment_status !== 'paid' ||
    session.currency !== CURRENCY ||
    !session.client_reference_id ||
    !paymentReference
  ) {
    return
  }
  const delivery = session.collected_information?.shipping_details
  await ctx.runMutation(internal.orders.markPaid, {
    orderId: session.client_reference_id,
    paymentReference,
    amountCents: session.amount_total ?? 0,
    deliverTo: delivery
      ? {
          name: delivery.name,
          line1: delivery.address.line1 ?? '',
          line2: delivery.address.line2 ?? undefined,
          city: delivery.address.city ?? '',
          state: delivery.address.state ?? '',
          postcode: delivery.address.postal_code ?? '',
        }
      : undefined,
  })
}

/**
 * Stripe's messages about payments, at <CONVEX_SITE_URL>/stripe/webhook. A
 * failure here answers with an error, and Stripe sends the message again.
 */
export const webhook = httpAction(async (ctx, request) => {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return new Response('Payments aren’t connected.', { status: 503 })
  }
  let event: Stripe.Event
  try {
    event = await stripe().webhooks.constructEventAsync(
      await request.text(),
      request.headers.get('stripe-signature') ?? '',
      env.STRIPE_WEBHOOK_SECRET,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    )
  } catch {
    return new Response('That isn’t from Stripe.', { status: 400 })
  }

  switch (event.type) {
    case 'checkout.session.completed':
      if (event.data.object.mode === 'setup') {
        await recordCard(ctx, event.data.object.id)
      } else {
        await recordPayment(ctx, event.data.object)
      }
      break
    case 'charge.refunded': {
      const paymentReference = idOf(event.data.object.payment_intent)
      // `refunded` is only true once all of it has gone back.
      if (paymentReference && event.data.object.refunded) {
        await ctx.runMutation(internal.orders.markRefunded, { paymentReference })
      }
      break
    }
    case 'charge.dispute.created':
    case 'charge.dispute.closed': {
      // These can come out of order, so ask how it stands now.
      const { payment_intent, status } = await stripe().disputes.retrieve(
        event.data.object.id,
      )
      const paymentReference = idOf(payment_intent)
      if (!paymentReference) break
      // A lost dispute sends the money back, just as a refund would.
      if (status === 'lost') {
        await ctx.runMutation(internal.orders.markRefunded, { paymentReference })
      } else {
        await ctx.runMutation(internal.orders.setDisputed, {
          paymentReference,
          disputed: isOpen(status),
        })
      }
      break
    }
  }
  return new Response(null, { status: 200 })
})

const isOpen = (dispute: Stripe.Dispute.Status) =>
  dispute !== 'won' && dispute !== 'warning_closed' && dispute !== 'prevented'

/** Send the artist their share. Asking twice never pays twice. */
export const payArtist = internalAction({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }): Promise<null> => {
    const due = await ctx.runQuery(internal.orders.payoutDue, { orderId })
    if (!due) return null

    const client = stripe()
    const [{ latest_charge: charge }, disputes] = await Promise.all([
      client.paymentIntents.retrieve(due.paymentReference, {
        expand: ['latest_charge'],
      }),
      client.disputes.list({ payment_intent: due.paymentReference }),
    ])
    if (!charge || typeof charge === 'string') {
      throw new Error(`Order ${orderId} has no payment at Stripe.`)
    }
    // Stripe knows first. Its message may still be on the way.
    const disputed = disputes.data.some(({ status }) => isOpen(status))
    if (disputed || charge.amount_refunded > 0) {
      console.error(`Order ${orderId} was refunded or disputed, so not paid out.`)
      return null
    }

    await ctx.runMutation(internal.orders.markPaidOut, {
      orderId,
      payoutReference: await transferOnce(client, orderId, charge.id, due),
    })
    return null
  },
})

/** Stripe forgets an idempotency key in time, so look for the transfer first. */
async function transferOnce(
  client: Stripe,
  orderId: Id<'orders'>,
  chargeId: string,
  due: { stripeAccountId: string; shareCents: number },
) {
  const made = await client.transfers.list({ transfer_group: orderId, limit: 1 })
  const transfer =
    made.data[0] ??
    (await client.transfers.create(
      {
        amount: due.shareCents,
        currency: CURRENCY,
        destination: due.stripeAccountId,
        source_transaction: chargeId,
        transfer_group: orderId,
        metadata: { orderId },
      },
      { idempotencyKey: `payout_${orderId}` },
    ))
  return transfer.id
}

/** Give the patron all of it back. Stripe refuses a second refund. */
export const refund = internalAction({
  args: { orderId: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { orderId }): Promise<null> => {
    const paymentReference = await ctx.runQuery(internal.orders.refundOwed, {
      orderId,
    })
    if (!paymentReference) return null
    try {
      await stripe().refunds.create(
        { payment_intent: paymentReference, metadata: { orderId } },
        { idempotencyKey: `refund_${orderId}` },
      )
    } catch (error) {
      const done =
        error instanceof Stripe.errors.StripeError &&
        error.code === 'charge_already_refunded'
      if (!done) throw error
    }
    await ctx.runMutation(internal.orders.markRefunded, { paymentReference })
    return null
  },
})
