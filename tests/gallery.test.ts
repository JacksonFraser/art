import type { FunctionReturnType } from 'convex/server'
import { expect, test } from 'vitest'
import { api, internal } from '../convex/_generated/api'
import { sampleArtworks } from '../convex/samples'
import { find, pageOf, seeded } from './helpers'

const RIDGE = 'ridge-at-ten-past-five'

test('seeding twice adds the samples once', async () => {
  const t = await seeded()
  await t.action(internal.seed.run)
  const all = await t.query(api.artworks.list, pageOf())
  expect(all.page).toHaveLength(sampleArtworks.length)
})

test('artworks come newest first, a page at a time', async () => {
  const t = await seeded()
  const titles: string[] = []
  const sizes: number[] = []
  for (let cursor: string | null = null, isDone = false; !isDone; ) {
    const next: FunctionReturnType<typeof api.artworks.list> = await t.query(
      api.artworks.list,
      pageOf(4, cursor),
    )
    titles.push(...next.page.map((a) => a.title))
    sizes.push(next.page.length)
    ;({ isDone, continueCursor: cursor } = next)
  }
  expect(sizes.slice(0, 3)).toEqual([4, 4, 2])
  expect(titles).toEqual(sampleArtworks.map((a) => a.title).reverse())
})

test('a long list has no end that can’t be reached', async () => {
  const t = await seeded()
  const { _id, _creationTime, slug, ...ridge } = await find(t, RIDGE)
  await t.run(async (ctx) => {
    for (let i = 0; i < 245; i++) {
      await ctx.db.insert('artworks', { ...ridge, slug: `copy-${i}` })
    }
  })
  // However many are asked for, one page stays small enough to read.
  const first = await t.query(api.artworks.list, pageOf(10_000))
  expect(first.page).toHaveLength(200)
  expect(first.isDone).toBe(false)
  const rest = await t.query(
    api.artworks.list,
    pageOf(10_000, first.continueCursor),
  )
  expect(rest.page).toHaveLength(55)
  expect(rest.isDone).toBe(true)
  const slugs = [...first.page, ...rest.page].map((a) => a.slug)
  expect(new Set(slugs).size).toBe(255)
})

test('filters narrow by medium and by what can be bought', async () => {
  const t = await seeded()
  const count = async (args: {
    medium?: 'glass' | 'painting'
    only?: 'forSale'
  }) =>
    (await t.query(api.artworks.list, { ...args, ...pageOf() })).page.length

  expect(await count({ medium: 'glass' })).toBe(2)
  expect(await count({ medium: 'glass', only: 'forSale' })).toBe(1)
  expect(await count({ medium: 'painting', only: 'forSale' })).toBe(2)
  expect(await count({ only: 'forSale' })).toBe(7)
})

test('an artwork page offers other work by the same artist', async () => {
  const t = await seeded()
  const page = await t.query(api.artworks.bySlug, { slug: RIDGE })
  expect(page!.moreByArtist).toHaveLength(2)
  expect(page!.moreByArtist.map((a) => a.slug)).not.toContain(RIDGE)
})
