import { ConvexError } from 'convex/values'
import Stripe from 'stripe'
import { env } from './_generated/server'

/**
 * What the rest of the backend needs to know about Stripe. The gallery takes
 * each payment itself, keeps it while the artwork travels, then transfers the
 * artist's share to the Stripe account they set up from their studio.
 */

export const CURRENCY = 'aud'

/** $500, or $487.50 when there are cents. */
export const dollars = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-AU', {
    minimumFractionDigits: cents % 100 ? 2 : 0,
  })}`

const DAY_MS = 24 * 60 * 60 * 1000
/** An artist who hasn't sent the work by then loses the sale. */
export const SEND_WITHIN_MS = 30 * DAY_MS
/** A work counts as arrived by then, unless the patron reports a problem. */
export const ARRIVES_WITHIN_MS = 14 * DAY_MS

/** A bid this close to the end moves the end back by as much again. */
export const LAST_MINUTES_MS = 5 * 60 * 1000
/** How long a winner has to pay by hand when their card is refused. */
export const WINNER_PAYS_WITHIN_MS = 2 * DAY_MS
export const SHORTEST_AUCTION_MS = 60 * 60 * 1000
export const LONGEST_AUCTION_MS = 30 * DAY_MS

/** Stripe won't let a payment page expire in under 30 minutes. */
export const CHECKOUT_MS = 31 * 60 * 1000
/** A little longer, so nobody can pay for an artwork that's back on sale. */
export const HOLD_MS = 35 * 60 * 1000

export const paymentsAreConnected = () => Boolean(env.STRIPE_SECRET_KEY)

/** The gallery's share of a sale, from 0 to 90 percent. Unset until chosen. */
function cutPercent() {
  const percent = Number(env.GALLERY_CUT_PERCENT?.trim() || NaN)
  return percent >= 0 && percent <= 90 ? percent : null
}

/** Opening takes every setting, so a missing one can't take money. */
export const buyingOpen = () =>
  env.BUYING === 'open' &&
  paymentsAreConnected() &&
  Boolean(env.STRIPE_WEBHOOK_SECRET && env.SITE_URL) &&
  cutPercent() !== null

export function galleryShare(amountCents: number) {
  const percent = cutPercent()
  if (percent === null) throw new Error('GALLERY_CUT_PERCENT is not set.')
  return Math.round((amountCents * percent) / 100)
}

export function stripe() {
  if (!env.STRIPE_SECRET_KEY) {
    throw new ConvexError('Payments aren’t connected yet.')
  }
  return new Stripe(env.STRIPE_SECRET_KEY, {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 2,
    telemetry: false,
  })
}

/** Stripe gives either an id or the whole thing, depending on what was asked. */
export const idOf = (thing: string | { id: string } | null) =>
  typeof thing === 'string' ? thing : (thing?.id ?? null)

export function pageAddress(path: string) {
  if (!env.SITE_URL) throw new ConvexError('Payments aren’t connected yet.')
  return env.SITE_URL + path
}

/** Say something useful to the person, and keep Stripe's own words in the log. */
export function stripeProblem(error: unknown): never {
  if (error instanceof ConvexError) throw error
  console.error(error instanceof Error ? error.message : 'Stripe failed.')
  throw new ConvexError('Stripe didn’t answer. Try again in a minute.')
}
