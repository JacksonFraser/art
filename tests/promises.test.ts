import { expect, test } from 'vitest'
import { KEEP_EMAILS_MS } from '../convex/emails'
import {
  ARRIVES_WITHIN_MS,
  CHECKOUT_MS,
  SEND_WITHIN_MS,
  WINNER_PAYS_WITHIN_MS,
} from '../convex/stripe'
import { promises } from '../src/lib/business'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

test('the terms, refund and privacy pages say what the gallery does', () => {
  expect(promises).toEqual({
    // Stripe's page stays open a minute longer than that.
    payWithinMinutes: CHECKOUT_MS / MINUTE - 1,
    sendWithinDays: SEND_WITHIN_MS / DAY,
    arrivesWithinDays: ARRIVES_WITHIN_MS / DAY,
    winnerPaysWithinDays: WINNER_PAYS_WITHIN_MS / DAY,
    keepEmailsForDays: KEEP_EMAILS_MS / DAY,
  })
})
