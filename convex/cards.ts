import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { ActionCtx } from './_generated/server'
import {
  action,
  internalMutation,
  internalQuery,
} from './_generated/server'
import { requirePatron } from './access'
import { deliverTo } from './schema'
import { idOf, pageAddress, stripe, stripeProblem } from './stripe'
import { text } from './studio'

/**
 * The card a patron saves before bidding. They type it on Stripe's page and
 * Stripe keeps it. The gallery knows its brand and last four digits.
 */

/** Get ready to bid: an address, an agreement, and a page to save a card on. */
export const save = action({
  args: {
    deliverTo,
    /** They ticked that a winning bid is charged to the card. */
    agreed: v.boolean(),
    /** The artwork to come back to. */
    slug: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, { slug, ...details }): Promise<string> => {
    const patron = await ctx.runMutation(internal.cards.getReady, details)
    const client = stripe()
    try {
      let customer = patron.stripeCustomerId
      if (!customer) {
        const created = await client.customers.create(
          {
            email: patron.email,
            name: patron.name,
            metadata: { patronId: patron.id },
          },
          { idempotencyKey: `patron_${patron.id}` },
        )
        customer = created.id
      }
      const back = pageAddress(
        slug ? `/artworks/${encodeURIComponent(slug)}` : '/collection/bids',
      )
      const session = await client.checkout.sessions.create({
        mode: 'setup',
        customer,
        client_reference_id: patron.id,
        allowed_payment_method_types: ['card'],
        success_url: `${back}?card=saved`,
        cancel_url: back,
      })
      if (!session.url) throw new Error('Stripe gave no page for the card.')
      await ctx.runMutation(internal.cards.saveCheckout, {
        patronId: patron.id,
        stripeCustomerId: customer,
        cardCheckoutId: session.id,
      })
      return session.url
    } catch (error) {
      return stripeProblem(error)
    }
  },
})

/** Ask Stripe directly, for a patron who's back before its message is. */
export const check = action({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    const { cardCheckoutId } = await ctx.runQuery(internal.cards.mine)
    if (cardCheckoutId) {
      await recordCard(ctx, cardCheckoutId).catch(stripeProblem)
    }
    return null
  },
})

/** Note the card saved on one of Stripe's pages, once there is one. */
export async function recordCard(ctx: ActionCtx, checkoutId: string) {
  const session = await stripe().checkout.sessions.retrieve(checkoutId, {
    expand: ['setup_intent.payment_method'],
  })
  const { status, setup_intent, client_reference_id } = session
  const stripeCustomerId = idOf(session.customer)
  if (
    status !== 'complete' ||
    !client_reference_id ||
    !stripeCustomerId ||
    !setup_intent ||
    typeof setup_intent === 'string'
  ) {
    return
  }
  const method = setup_intent.payment_method
  if (!method || typeof method === 'string' || !method.card) return
  await ctx.runMutation(internal.cards.saveCard, {
    checkoutId,
    stripeCustomerId,
    patronId: client_reference_id,
    card: {
      id: method.id,
      brand: method.card.brand,
      last4: method.card.last4 ?? '',
    },
  })
}

/** Forget the card, here and at Stripe. */
export const remove = action({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    const { cardId } = await ctx.runMutation(internal.cards.forget)
    if (cardId) {
      await stripe().paymentMethods.detach(cardId).catch(stripeProblem)
    }
    return null
  },
})

export const getReady = internalMutation({
  args: { deliverTo, agreed: v.boolean() },
  returns: v.object({
    id: v.id('patrons'),
    name: v.string(),
    email: v.string(),
    stripeCustomerId: v.optional(v.string()),
  }),
  handler: async (ctx, { deliverTo: to, agreed }) => {
    const patron = await requirePatron(ctx)
    if (!agreed) {
      throw new ConvexError('Agree to being charged if you win, or don’t bid.')
    }
    const postcode = to.postcode.trim()
    if (!/^\d{4}$/.test(postcode)) {
      throw new ConvexError('Enter an Australian postcode, such as 2480.')
    }
    await ctx.db.patch('patrons', patron._id, {
      agreedAt: Date.now(),
      deliverTo: {
        name: text('The name', to.name, 120),
        line1: text('The street address', to.line1, 200),
        line2: to.line2?.trim() ? text('The second line', to.line2, 200) : undefined,
        city: text('The suburb or town', to.city, 100),
        state: text('The state', to.state, 40),
        postcode,
      },
    })
    const { _id, name, email, stripeCustomerId } = patron
    return { id: _id, name, email, stripeCustomerId }
  },
})

export const saveCheckout = internalMutation({
  args: {
    patronId: v.id('patrons'),
    stripeCustomerId: v.string(),
    cardCheckoutId: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { patronId, ...details }) => {
    await ctx.db.patch('patrons', patronId, details)
    return null
  },
})

export const saveCard = internalMutation({
  args: {
    checkoutId: v.string(),
    /** Whatever Stripe's page says it was for. */
    patronId: v.string(),
    stripeCustomerId: v.string(),
    card: v.object({ id: v.string(), brand: v.string(), last4: v.string() }),
  },
  returns: v.null(),
  handler: async (ctx, { checkoutId, stripeCustomerId, card, ...args }) => {
    const id = ctx.db.normalizeId('patrons', args.patronId)
    const patron = id && (await ctx.db.get('patrons', id))
    // An older page's message can't bring back a card they've replaced.
    if (
      patron?.cardCheckoutId === checkoutId &&
      patron.stripeCustomerId === stripeCustomerId
    ) {
      await ctx.db.patch('patrons', patron._id, { card })
    }
    return null
  },
})

export const mine = internalQuery({
  args: {},
  returns: v.object({ cardCheckoutId: v.optional(v.string()) }),
  handler: async (ctx) => {
    const { cardCheckoutId } = await requirePatron(ctx)
    return { cardCheckoutId }
  },
})

export const forget = internalMutation({
  args: {},
  returns: v.object({ cardId: v.optional(v.string()) }),
  handler: async (ctx) => {
    const patron = await requirePatron(ctx)
    const running = await ctx.db
      .query('auctions')
      .withIndex('by_status_and_end', (q) => q.eq('status', 'running'))
      .take(1000)
    if (running.some(({ top }) => top?.patronId === patron._id)) {
      throw new ConvexError(
        'You’re the highest bidder on something, so the card has to stay for now.',
      )
    }
    // Forgetting the page as well stops a late message bringing the card back.
    await ctx.db.patch('patrons', patron._id, { card: undefined, cardCheckoutId: undefined })
    return { cardId: patron.card?.id }
  },
})
