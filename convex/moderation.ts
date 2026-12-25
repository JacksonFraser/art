import { paginationOptsValidator, paginationResultValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin } from './access'
import { end } from './auctions'
import { artworksBy, atMost, runningAuction, syncVisibility } from './model'
import { giveBack, stillHolding } from './orders'
import { availability, orderStatus } from './schema'
import { deleteWork } from './studio'

/** What the gallery can do to anyone's page or work. */

/** Every artist who has joined, newest first, with all of their work. */
export const everyone = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({
      id: v.id('artists'),
      name: v.string(),
      slug: v.string(),
      email: v.optional(v.string()),
      hidden: v.boolean(),
      artworks: v.array(
        v.object({
          id: v.id('artworks'),
          slug: v.string(),
          title: v.string(),
          published: v.boolean(),
          hidden: v.boolean(),
          availability,
          imageUrl: v.union(v.null(), v.string()),
        }),
      ),
    }),
  ),
  handler: async (ctx, { paginationOpts }) => {
    await requireAdmin(ctx)
    // Each of them can have 200 artworks, so only a few artists fit at once.
    const artists = await ctx.db
      .query('artists')
      .order('desc')
      .paginate(atMost(10, paginationOpts))
    const page = await Promise.all(
      artists.page.map(async (artist) => {
        const user = artist.userId && (await ctx.db.get('users', artist.userId))
        return {
          id: artist._id,
          name: artist.name,
          slug: artist.slug,
          email: user?.email,
          hidden: artist.hidden,
          artworks: await Promise.all(
            (await artworksBy(ctx, artist._id)).map(async (artwork) => ({
              id: artwork._id,
              slug: artwork.slug,
              title: artwork.title,
              published: artwork.published,
              hidden: artwork.hidden,
              availability: artwork.availability,
              imageUrl: await ctx.storage.getUrl(artwork.image.storageId),
            })),
          ),
        }
      }),
    )
    return { ...artists, page }
  },
})

/** Hiding is the one to use on someone who breaks the rules: they stay hidden. */
export const setArtistHidden = mutation({
  args: { id: v.id('artists'), hidden: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, hidden }) => {
    await requireAdmin(ctx)
    await ctx.db.patch('artists', id, { hidden })
    await syncVisibility(ctx, id)
    return null
  },
})

export const setWorkHidden = mutation({
  args: { id: v.id('artworks'), hidden: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, hidden }) => {
    await requireAdmin(ctx)
    const artwork = await ctx.db.get('artworks', id)
    if (!artwork) throw new ConvexError('That artwork is already gone.')
    await ctx.db.patch('artworks', id, { hidden })
    await syncVisibility(ctx, artwork.artistId)
    return null
  },
})

/** Stop an auction whatever the bids. Nobody is charged. */
export const stopAuction = mutation({
  args: { artworkId: v.id('artworks') },
  returns: v.null(),
  handler: async (ctx, { artworkId }) => {
    await requireAdmin(ctx)
    const artwork = await ctx.db.get('artworks', artworkId)
    const auction = artwork && (await runningAuction(ctx, artwork))
    if (!auction) throw new ConvexError('That auction is already over.')
    return await end(ctx, auction, 'stopped')
  },
})

export const removeWork = mutation({
  args: { id: v.id('artworks') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx)
    const artwork = await ctx.db.get('artworks', id)
    if (!artwork) return null
    await deleteWork(ctx, artwork)
    await syncVisibility(ctx, artwork.artistId)
    return null
  },
})

/**
 * Delete an artist's page and all of their work for good. Nothing goes if any
 * of it is sold or being bought. The same person can sign up again.
 */
export const removeArtist = mutation({
  args: { id: v.id('artists') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx)
    for (const artwork of await artworksBy(ctx, id)) {
      await deleteWork(ctx, artwork)
    }
    await ctx.db.delete('artists', id)
    return null
  },
})

/** Orders the gallery is still holding money for, trouble first. */
export const openOrders = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.id('orders'),
      status: orderStatus,
      title: v.string(),
      artist: v.string(),
      buyer: v.object({ name: v.string(), email: v.string() }),
      amountCents: v.number(),
      paidAt: v.optional(v.number()),
      problem: v.optional(v.string()),
      disputed: v.boolean(),
    }),
  ),
  handler: async (ctx) => {
    await requireAdmin(ctx)
    const orders = (
      await Promise.all(
        (['paid', 'sent', 'arrived', 'refundDue'] as const).map((status) =>
          stillHolding(ctx, status),
        ),
      )
    ).flat()
    const trouble = (order: (typeof orders)[number]) =>
      Number(Boolean(order.problem || order.disputed))
    orders.sort((a, b) => trouble(b) - trouble(a))

    return await Promise.all(
      orders.map(async (order) => {
        const [artwork, artist] = await Promise.all([
          ctx.db.get('artworks', order.artworkId),
          ctx.db.get('artists', order.artistId),
        ])
        return {
          id: order._id,
          status: order.status,
          title: artwork?.title ?? 'An artwork that’s no longer here',
          artist: artist?.name ?? 'An artist who’s no longer here',
          buyer: { name: order.buyerName, email: order.buyerEmail },
          amountCents: order.amountCents,
          paidAt: order.paidAt,
          problem: order.problem,
          disputed: order.disputed ?? false,
        }
      }),
    )
  },
})

export const refundOrder = mutation({
  args: { id: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx)
    const order = await ctx.db.get('orders', id)
    if (!order) throw new ConvexError('No such order.')
    await giveBack(ctx, order)
    return null
  },
})

/** Settled between them, so the order carries on where it left off. */
export const clearProblem = mutation({
  args: { id: v.id('orders') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx)
    await ctx.db.patch('orders', id, { problem: undefined })
    return null
  },
})
