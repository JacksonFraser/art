import { expect, test } from 'vitest'
import { api, internal } from '../convex/_generated/api'
import { sampleArtworks } from '../convex/samples'
import { seeded } from './helpers'

const RIDGE = 'ridge-at-ten-past-five'

test('seeding twice adds the samples once', async () => {
  const t = await seeded()
  await t.action(internal.seed.run)
  const { artworks } = await t.query(api.artworks.list, { limit: 100 })
  expect(artworks).toHaveLength(sampleArtworks.length)
})

test('artworks come newest first, a page at a time', async () => {
  const t = await seeded()
  const page = await t.query(api.artworks.list, { limit: 3 })
  expect(page.hasMore).toBe(true)
  expect(page.artworks.map((a) => a.title)).toEqual(
    sampleArtworks
      .slice(-3)
      .reverse()
      .map((a) => a.title),
  )
  const all = await t.query(api.artworks.list, {
    limit: sampleArtworks.length,
  })
  expect(all.hasMore).toBe(false)
})

test('filters narrow by medium and by what can be bought', async () => {
  const t = await seeded()
  const count = async (args: {
    medium?: 'glass' | 'painting'
    availableOnly?: boolean
  }) =>
    (await t.query(api.artworks.list, { ...args, limit: 100 })).artworks.length

  expect(await count({ medium: 'glass' })).toBe(2)
  expect(await count({ medium: 'glass', availableOnly: true })).toBe(1)
  expect(await count({ medium: 'painting', availableOnly: true })).toBe(2)
  expect(await count({ availableOnly: true })).toBe(7)
})

test('an artwork page offers other work by the same artist', async () => {
  const t = await seeded()
  const page = await t.query(api.artworks.bySlug, { slug: RIDGE })
  expect(page!.moreByArtist).toHaveLength(2)
  expect(page!.moreByArtist.map((a) => a.slug)).not.toContain(RIDGE)
})
