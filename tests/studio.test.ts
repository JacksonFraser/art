import type { FunctionReturnType } from 'convex/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../convex/_generated/api'
import type { Id } from '../convex/_generated/dataModel'
import { artist as join, empty, find, pageOf, seeded, signIn } from './helpers'
import type { Gallery } from './helpers'

const work = {
  title: 'Low Tide',
  description: 'The flats at six in the morning.',
  medium: 'painting' as const,
  materials: 'Oil on board',
  year: 2025,
  widthCm: 40,
  heightCm: 30,
  alt: '',
  published: true,
  priceCents: 45000,
}
const LOW_TIDE = { slug: 'low-tide' }

const upload = (t: Gallery, type = 'image/jpeg') =>
  t.run((ctx) => ctx.storage.store(new Blob(['picture'], { type })))

const image = (storageId: Id<'_storage'>) => ({
  storageId,
  width: 1200,
  height: 900,
})

async function withWork() {
  const t = empty()
  const mia = await join(t, 'mia@example.com', 'Mia Okoro')
  const id = await mia.mutation(api.studio.addWork, {
    work,
    image: image(await upload(t)),
  })
  return { t, mia, id }
}

const titles = async (t: Gallery) =>
  (await t.query(api.artworks.list, pageOf())).page.map(
    (a) => a.title,
  )

beforeEach(() => void vi.stubEnv('GALLERY_ADMINS', 'Boss@example.com, x@y.zz'))
afterEach(() => void vi.unstubAllEnvs())

test('anyone can join, add work and see it on show', async () => {
  const { t } = await withWork()
  expect(await titles(t)).toEqual(['Low Tide'])
  const page = await t.query(api.artworks.bySlug, LOW_TIDE)
  expect(page!.artwork.artist).toEqual({ name: 'Mia Okoro', slug: 'mia-okoro' })
  expect(page!.artwork.image.alt).toBe('Low Tide')
  expect((await t.query(api.artists.list, pageOf())).page).toHaveLength(1)
})

test('nothing in the studio works without signing in', async () => {
  const { t, id } = await withWork()
  expect(await t.query(api.account.me)).toBeNull()
  expect(await t.query(api.studio.myWork)).toEqual([])
  for (const attempt of [
    t.mutation(api.studio.saveProfile, { name: 'X', bio: 'X' }),
    t.mutation(api.studio.startUpload),
    t.mutation(api.studio.updateWork, { id, work }),
    t.mutation(api.studio.removeWork, { id }),
  ]) {
    await expect(attempt).rejects.toThrow('Sign in first')
  }
})

test('artists cannot touch each other’s work', async () => {
  const { t, id } = await withWork()
  const rival = await join(t, 'rival@example.com', 'Rival')
  await expect(
    rival.mutation(api.studio.updateWork, { id, work }),
  ).rejects.toThrow('isn’t yours')
  await expect(rival.mutation(api.studio.removeWork, { id })).rejects.toThrow(
    'isn’t yours',
  )
  const { image: taken } = await find(t, LOW_TIDE.slug)
  await expect(
    rival.mutation(api.studio.addWork, { work, image: image(taken.storageId) }),
  ).rejects.toThrow('Choose the picture again')
  expect(await rival.query(api.studio.myWork)).toEqual([])
})

test('two artists with one name get their own pages', async () => {
  const { t } = await withWork()
  const other = await join(t, 'mia2@example.com', 'Mia Okoro')
  expect((await other.query(api.account.me))!.artist!.slug).toBe('mia-okoro-2')
})

test('a draft shows to its artist and to nobody else', async () => {
  const { t, mia, id } = await withWork()
  await mia.mutation(api.studio.updateWork, {
    id,
    work: { ...work, published: false },
  })
  expect(await titles(t)).toEqual([])
  expect(await t.query(api.artworks.bySlug, LOW_TIDE)).toBeNull()
  expect((await t.query(api.artists.list, pageOf())).page).toEqual([])
  expect(await mia.query(api.studio.myWork)).toHaveLength(1)
})

test('only real pictures are taken', async () => {
  const { t, mia } = await withWork()
  const svg = image(await upload(t, 'image/svg+xml'))
  await expect(
    mia.mutation(api.studio.addWork, { work, image: svg }),
  ).rejects.toThrow('JPEG, PNG or WebP')
})

test('bad details are turned away with a reason', async () => {
  const { mia, id } = await withWork()
  const change = (changes: Partial<typeof work>) =>
    mia.mutation(api.studio.updateWork, { id, work: { ...work, ...changes } })
  await expect(change({ title: ' ' })).rejects.toThrow('title')
  await expect(change({ year: 25 })).rejects.toThrow('year')
  await expect(change({ widthCm: 0 })).rejects.toThrow('centimetres')
  await expect(change({ priceCents: 10 })).rejects.toThrow('price')
  await expect(change({ priceCents: NaN })).rejects.toThrow('price')
})

test('sold work keeps its price and cannot be deleted', async () => {
  const { t, mia, id } = await withWork()
  await t.run((ctx) => ctx.db.patch(id, { availability: 'sold' }))
  await expect(
    mia.mutation(api.studio.updateWork, {
      id,
      work: { ...work, priceCents: 100 },
    }),
  ).rejects.toThrow('price can’t change')
  await expect(mia.mutation(api.studio.removeWork, { id })).rejects.toThrow(
    'only be hidden',
  )
  await mia.mutation(api.studio.updateWork, {
    id,
    work: { ...work, title: 'Low Tide, Six AM' },
  })
  expect((await find(t, LOW_TIDE.slug)).availability).toBe('sold')
})

test('deleting work deletes its picture too', async () => {
  const { t, mia, id } = await withWork()
  const { image: picture } = await find(t, LOW_TIDE.slug)
  await mia.mutation(api.studio.removeWork, { id })
  expect(await titles(t)).toEqual([])
  expect(
    await t.run((ctx) => ctx.db.system.get(picture.storageId)),
  ).toBeNull()
})

test('only the gallery’s own verified addresses get the controls', async () => {
  const { t, mia, id } = await withWork()
  const impostor = await signIn(t, 'boss@example.com', false)
  for (const visitor of [t, mia, impostor]) {
    await expect(visitor.query(api.moderation.everyone, pageOf())).rejects.toThrow()
    await expect(
      visitor.mutation(api.moderation.setWorkHidden, { id, hidden: true }),
    ).rejects.toThrow()
    await expect(
      visitor.mutation(api.moderation.removeWork, { id }),
    ).rejects.toThrow()
  }
  const boss = await signIn(t, 'boss@example.com')
  expect((await boss.query(api.account.me))!.isAdmin).toBe(true)
  expect((await boss.query(api.moderation.everyone, pageOf())).page).toMatchObject([
    { email: 'mia@example.com' },
  ])
})

test('the gallery can get to every artist', async () => {
  const t = empty()
  const boss = await signIn(t, 'boss@example.com')
  await t.run(async (ctx) => {
    for (let i = 0; i < 60; i++) {
      await ctx.db.insert('artists', {
        name: `Artist ${i}`,
        slug: `artist-${i}`,
        bio: 'Paints.',
        hidden: false,
        onShow: false,
      })
    }
  })
  const names = new Set<string>()
  let cursor: string | null = null
  for (let i = 0; i < 6; i++) {
    const next: FunctionReturnType<typeof api.moderation.everyone> =
      await boss.query(api.moderation.everyone, pageOf(50, cursor))
    expect(next.page).toHaveLength(10)
    for (const { name } of next.page) names.add(name)
    cursor = next.continueCursor
  }
  expect(names.size).toBe(60)
})

test('hidden work stays hidden whatever the artist does', async () => {
  const { t, mia, id } = await withWork()
  const boss = await signIn(t, 'boss@example.com')
  await boss.mutation(api.moderation.setWorkHidden, { id, hidden: true })
  await mia.mutation(api.studio.updateWork, { id, work })
  expect(await titles(t)).toEqual([])
  await boss.mutation(api.moderation.setWorkHidden, { id, hidden: false })
  expect(await titles(t)).toEqual(['Low Tide'])
})

test('hiding an artist takes everything of theirs down until it is undone', async () => {
  const { t, mia } = await withWork()
  const boss = await signIn(t, 'boss@example.com')
  const { id } = (await boss.query(api.moderation.everyone, pageOf())).page[0]!
  await boss.mutation(api.moderation.setArtistHidden, { id, hidden: true })

  expect(await titles(t)).toEqual([])
  expect(
    await t.query(api.artists.bySlug, { slug: 'mia-okoro' }),
  ).toBeNull()
  await expect(mia.mutation(api.studio.startUpload)).rejects.toThrow(
    'taken your page down',
  )
  await mia.mutation(api.studio.addWork, {
    work: { ...work, title: 'Sneaky' },
    image: image(await upload(t)),
  })
  expect(await titles(t)).toEqual([])

  await boss.mutation(api.moderation.setArtistHidden, { id, hidden: false })
  expect(await titles(t)).toHaveLength(2)
})

test('removing an artist removes their work, unless some is sold', async () => {
  const t = await seeded()
  const boss = await signIn(t, 'boss@example.com')
  const { page: everyone } = await boss.query(
    api.moderation.everyone,
    pageOf(),
  )
  const called = (name: string) => everyone.find((a) => a.name === name)!.id

  await expect(
    boss.mutation(api.moderation.removeArtist, { id: called('Odette Marsh') }),
  ).rejects.toThrow('only be hidden')
  expect(await titles(t)).toHaveLength(10)

  await boss.mutation(api.moderation.removeArtist, {
    id: called('Wren Halloway'),
  })
  expect(await titles(t)).toHaveLength(7)
  expect(
    await t.query(api.artists.bySlug, { slug: 'wren-halloway' }),
  ).toBeNull()
})
