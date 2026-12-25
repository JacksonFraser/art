import { Resend } from '@convex-dev/resend'
import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { components, internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { env, internalMutation } from './_generated/server'
import { adminEmails } from './access'
import { write } from './letters'
import type { Letter } from './letters'
import { dollars, pageAddress } from './stripe'

/**
 * What people hear by email. Whoever changes an order or an auction calls
 * `tellAboutOrder` or `tellAboutAuction`, and everything that gets said is here.
 *
 * Each email is written in a transaction of its own, so one that goes wrong
 * can't undo a sale. Resend's component then queues it and tries again if
 * Resend doesn't answer.
 */

const orderNews = v.union(
  v.literal('paid'),
  /** They won it, and their bank wouldn't pay. */
  v.literal('refused'),
  /** They won it, and never paid. */
  v.literal('unpaid'),
  v.literal('sent'),
  v.literal('problem'),
  v.literal('paidOut'),
  v.literal('refunded'),
)

/** Nothing is written or sent until both settings are there. */
const emailsAreOn = () =>
  Boolean(env.RESEND_API_KEY && env.EMAIL_FROM && env.SITE_URL)

export async function tellAboutOrder(
  ctx: MutationCtx,
  orderId: Id<'orders'>,
  news: Infer<typeof orderNews>,
) {
  if (!emailsAreOn()) return
  await ctx.scheduler.runAfter(0, internal.emails.aboutOrder, { orderId, news })
}

/** Someone was outbid, when `outbid` says who, or the auction ended unsold. */
export async function tellAboutAuction(
  ctx: MutationCtx,
  auctionId: Id<'auctions'>,
  outbid?: Id<'patrons'>,
) {
  if (!emailsAreOn()) return
  await ctx.scheduler.runAfter(0, internal.emails.aboutAuction, {
    auctionId,
    outbid,
  })
}

/** Send one, or nothing to someone who has no address with us. */
async function send(ctx: MutationCtx, to: string | undefined, letter: Letter) {
  if (!to) return
  // Without this the component only writes to Resend's own test addresses.
  const resend = new Resend(components.resend, {
    apiKey: env.RESEND_API_KEY,
    testMode: false,
  })
  await resend.sendEmail(ctx, { from: env.EMAIL_FROM!, to, ...write(letter) })
}

const button = (label: string, path: string) => ({
  label,
  url: pageAddress(path),
})

/** The address Google confirmed. The sample artists don't have one. */
async function emailOf(ctx: MutationCtx, artist: Doc<'artists'> | null) {
  const user = artist?.userId && (await ctx.db.get('users', artist.userId))
  return user?.email
}

export const aboutOrder = internalMutation({
  args: { orderId: v.id('orders'), news: orderNews },
  returns: v.null(),
  handler: async (ctx, { orderId, news }) => {
    const order = await ctx.db.get('orders', orderId)
    if (!order) return null
    const [artwork, artist] = await Promise.all([
      ctx.db.get('artworks', order.artworkId),
      ctx.db.get('artists', order.artistId),
    ])
    const title = artwork?.title ?? 'An artwork'
    const maker = artist?.name ?? 'The artist'
    const buyer = order.buyerName
    const price = dollars(order.amountCents)
    const share = dollars(order.amountCents - order.galleryCents)

    const orderPage = `/orders/${orderId}`
    const tellPatron = (letter: Letter) => send(ctx, order.buyerEmail, letter)
    const tellArtist = async (letter: Letter) =>
      send(ctx, await emailOf(ctx, artist), letter)

    switch (news) {
      case 'paid':
        await tellPatron({
          subject: order.auctionId ? `You won ${title}` : `${title} is yours`,
          says: [
            `Your payment of ${price} came through, and ${maker} can see where to send it.`,
            'The gallery keeps your money until it arrives. If it isn’t sent within 30 days, you get all of it back.',
          ],
          button: button('See your order', orderPage),
        })
        await tellArtist({
          subject: `You sold ${title}`,
          says: [
            `${buyer} paid ${price}, and your share is ${share}. You’re paid once it arrives.`,
            'Send it within 30 days, or they get their money back.',
          ],
          button: button('See where to send it', '/studio/sales'),
        })
        break
      case 'refused':
        await tellPatron({
          subject: `You won ${title}, but your card was refused`,
          says: [
            `Your bank wouldn’t pay the ${price}, so you haven’t been charged.`,
            'Pay within two days of the auction ending, or it goes back to the artist.',
          ],
          button: button('Pay now', orderPage),
        })
        break
      case 'unpaid':
        await tellArtist({
          subject: `${title} didn’t sell after all`,
          says: [
            'The winner of your auction didn’t pay in time, so it’s yours to sell again.',
          ],
          button: button('See the artwork', `/studio/${order.artworkId}`),
        })
        break
      case 'sent':
        await tellPatron({
          subject: `${title} is on its way`,
          says: [
            order.tracking
              ? `${maker} has sent it. The tracking number is ${order.tracking}.`
              : `${maker} has sent it.`,
            'Tell us when you have it, so the artist gets paid. If you don’t say anything, it counts as arrived after 14 days.',
          ],
          button: button('Open your order', orderPage),
        })
        break
      case 'problem': {
        const says = [
          `${buyer} says: “${order.problem ?? ''}”`,
          'Nobody is paid until the gallery has settled it.',
        ]
        await tellArtist({
          subject: `There’s a problem with ${title}`,
          says,
          button: button('See the sale', '/studio/sales'),
        })
        for (const admin of adminEmails()) {
          await send(ctx, admin, {
            subject: `Order to settle: ${title}`,
            says,
            button: button('Settle it', '/manage'),
          })
        }
        break
      }
      case 'paidOut':
        await tellArtist({
          subject: `You’ve been paid for ${title}`,
          says: [
            `It arrived, so your share of ${share} has gone to your Stripe account. Stripe sends it on to your bank.`,
          ],
          button: button('See your sales', '/studio/sales'),
        })
        break
      case 'refunded':
        await tellPatron({
          subject: `Your money for ${title} is on its way back`,
          says: [
            `You’re getting back all of the ${price} you paid. Your bank can take a few days to show it.`,
          ],
          button: button('See your order', orderPage),
        })
        // One that was paid for too late was never a sale.
        if (order.paidAt === undefined) break
        await tellArtist({
          subject: `The sale of ${title} is off`,
          says: [
            `${buyer} is getting their money back.`,
            'It isn’t for sale now. Give it a price when you want to sell it again.',
          ],
          button: button('See the artwork', `/studio/${order.artworkId}`),
        })
        break
    }
    return null
  },
})

export const aboutAuction = internalMutation({
  args: { auctionId: v.id('auctions'), outbid: v.optional(v.id('patrons')) },
  returns: v.null(),
  handler: async (ctx, { auctionId, outbid }) => {
    const auction = await ctx.db.get('auctions', auctionId)
    const artwork = auction && (await ctx.db.get('artworks', auction.artworkId))
    if (!artwork) return null
    const { title } = artwork
    const { top, status } = auction

    if (outbid) {
      // It may have moved on again since.
      if (!top || status !== 'running' || top.patronId === outbid) return null
      const patron = await ctx.db.get('patrons', outbid)
      await send(ctx, patron?.email, {
        subject: `Someone bid more than you on ${title}`,
        says: [`The highest bid is now ${dollars(top.amountCents)}.`],
        button: button('Bid again', `/artworks/${artwork.slug}`),
      })
      return null
    }

    if (status === 'unsold') {
      const artist = await ctx.db.get('artists', auction.artistId)
      await send(ctx, await emailOf(ctx, artist), {
        subject: `Your auction of ${title} has ended`,
        says: [
          top
            ? `The highest bid was ${dollars(top.amountCents)}. That’s under your lowest price, so it didn’t sell.`
            : 'Nobody bid, so it didn’t sell.',
        ],
        button: button('See the artwork', `/studio/${artwork._id}`),
      })
    }
    if (status === 'stopped' && top) {
      const patron = await ctx.db.get('patrons', top.patronId)
      await send(ctx, patron?.email, {
        subject: `The auction of ${title} was stopped`,
        says: ['You had the highest bid. Nobody won it, and you won’t be charged.'],
        button: button('See your bids', '/collection/bids'),
      })
    }
    return null
  },
})

/** They name people and what they paid, so don't keep them for long. */
export const KEEP_EMAILS_MS = 30 * 24 * 60 * 60 * 1000

export const forget = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { cleanupOldEmails, cleanupAbandonedEmails } = components.resend.lib
    const olderThan = KEEP_EMAILS_MS
    await ctx.scheduler.runAfter(0, cleanupOldEmails, { olderThan })
    await ctx.scheduler.runAfter(0, cleanupAbandonedEmails, { olderThan })
    return null
  },
})
