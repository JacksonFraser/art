import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin } from './access'
import { artworksBy, syncVisibility } from './model'
import { availability } from './schema'
import { deleteWork } from './studio'

/** What the gallery can do to anyone's page or work. */

/** Every artist who has joined, newest first, with all of their work. */
export const everyone = query({
  args: {},
  returns: v.array(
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
  handler: async (ctx) => {
    await requireAdmin(ctx)
    const artists = await ctx.db.query('artists').order('desc').take(50)
    return await Promise.all(
      artists.map(async (artist) => {
        const user = artist.userId && (await ctx.db.get(artist.userId))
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
  },
})

/** Hiding is the one to use on someone who breaks the rules: they stay hidden. */
export const setArtistHidden = mutation({
  args: { id: v.id('artists'), hidden: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, hidden }) => {
    await requireAdmin(ctx)
    await ctx.db.patch(id, { hidden })
    await syncVisibility(ctx, id)
    return null
  },
})

export const setWorkHidden = mutation({
  args: { id: v.id('artworks'), hidden: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, hidden }) => {
    await requireAdmin(ctx)
    const artwork = await ctx.db.get(id)
    if (!artwork) throw new ConvexError('That artwork is already gone.')
    await ctx.db.patch(id, { hidden })
    await syncVisibility(ctx, artwork.artistId)
    return null
  },
})

export const removeWork = mutation({
  args: { id: v.id('artworks') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx)
    const artwork = await ctx.db.get(id)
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
    await ctx.db.delete(id)
    return null
  },
})
