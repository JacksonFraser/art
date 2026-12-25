import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import {
  action,
  internalMutation,
  internalQuery,
} from './_generated/server'
import { requireArtist } from './access'
import { pageAddress, stripe, stripeProblem } from './stripe'

/**
 * How an artist gets paid. Stripe asks for their identity and bank details on
 * its own pages and keeps them. The gallery only learns whether it's done.
 */

const TRANSFERS = ['configuration.recipient' as const]

/** Open Stripe's page for setting up payouts, or for changing the details. */
export const setUp = action({
  args: {},
  returns: v.string(),
  handler: async (ctx): Promise<string> => {
    const artist = await ctx.runQuery(internal.payouts.mine)
    const client = stripe()
    try {
      let account = artist.stripeAccountId
      if (!account) {
        if (!artist.email) {
          throw new ConvexError('Google hasn’t confirmed your email address.')
        }
        const created = await client.v2.core.accounts.create(
          {
            contact_email: artist.email,
            display_name: artist.name,
            dashboard: 'express',
            identity: { country: 'au' },
            // The gallery sets the prices, so it also answers for the account.
            defaults: {
              responsibilities: {
                fees_collector: 'application',
                losses_collector: 'application',
              },
            },
            configuration: {
              recipient: {
                capabilities: {
                  stripe_balance: { stripe_transfers: { requested: true } },
                },
              },
            },
            metadata: { artistId: artist.id },
          },
          { idempotencyKey: `artist_${artist.id}` },
        )
        account = created.id
        await ctx.runMutation(internal.payouts.save, {
          artistId: artist.id,
          stripeAccountId: account,
        })
      }

      const page = pageAddress('/studio/payouts')
      const link = await client.v2.core.accountLinks.create({
        account,
        use_case: {
          type: 'account_onboarding',
          account_onboarding: {
            collection_options: { fields: 'eventually_due' },
            return_url: page,
            refresh_url: page,
          },
        },
      })
      return link.url
    } catch (error) {
      return stripeProblem(error)
    }
  },
})

/** Ask Stripe whether it can pay this artist yet. */
export const check = action({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    const { id, stripeAccountId } = await ctx.runQuery(internal.payouts.mine)
    if (!stripeAccountId) return null
    const account = await stripe()
      .v2.core.accounts.retrieve(stripeAccountId, { include: TRANSFERS })
      .catch(stripeProblem)
    const transfers =
      account.configuration?.recipient?.capabilities?.stripe_balance
        ?.stripe_transfers
    await ctx.runMutation(internal.payouts.save, {
      artistId: id,
      payoutsReady: transfers?.status === 'active',
    })
    return null
  },
})

export const mine = internalQuery({
  args: {},
  returns: v.object({
    id: v.id('artists'),
    name: v.string(),
    email: v.optional(v.string()),
    stripeAccountId: v.optional(v.string()),
  }),
  handler: async (ctx) => {
    const { _id, name, userId, stripeAccountId } = await requireArtist(ctx)
    const user = userId && (await ctx.db.get('users', userId))
    return { id: _id, name, email: user?.email, stripeAccountId }
  },
})

export const save = internalMutation({
  args: {
    artistId: v.id('artists'),
    stripeAccountId: v.optional(v.string()),
    payoutsReady: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, { artistId, ...details }) => {
    await ctx.db.patch('artists', artistId, details)
    return null
  },
})
