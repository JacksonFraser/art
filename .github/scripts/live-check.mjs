// Temporary: one test of the live Convex server, then this file goes away.
// Logs are public. Never print a token, an env value or a raw error.
import { spawnSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { ConvexHttpClient } from 'convex/browser'
import { anyApi as api } from 'convex/server'

const CLOUD = 'https://colorful-stork-59.convex.cloud'
const SITE = 'https://colorful-stork-59.convex.site'
const DOMAIN = '@gallery-check.invalid'
const AUTH_TABLES = ['createdUserIds', 'sessions', 'refreshTokens', 'ttlConfig']
const uploads = []
const sessions = []
let failed = 0

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
function check(what, ok) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failed++
}
/** The call has to be turned away, for the reason a visitor would read. */
async function refused(what, promise, reason) {
  const error = await promise.then(() => null, (e) => e)
  check(what, error !== null && (!reason || String(error.data).includes(reason)))
}
function cli(...args) {
  const result = spawnSync('npx', ['convex', ...args], { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`convex ${args.slice(0, 2).join(' ')} failed`)
  return result.stdout.trim()
}
const run = (name, args = {}, ...rest) =>
  JSON.parse(cli('run', name, JSON.stringify(args), ...rest) || 'null')
const rows = (table) =>
  cli('data', table, '--component', 'auth', '--format', 'jsonl')
    .split('\n')
    .filter((line) => line.startsWith('{'))
const authCounts = () => AUTH_TABLES.map((table) => rows(table).length)
const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0)

async function signIn(name) {
  const email = name + DOMAIN
  const userId = run('users:createUser', {
    method: { name: 'google', profile: { id: email, email, emailVerified: true } },
  })
  const tokens = run(
    'public:_internal_dangerous_signIn',
    {
      claims: { method: 'google', profile: {} },
      componentPath: 'authGoogle',
      userId,
      accessTokenTtlSeconds: 3600,
      refreshInactivityTimeoutSeconds: 86400,
      sessionMaxLifetimeSeconds: 86400,
    },
    '--component',
    'auth',
  )
  sessions.push(tokens.refreshToken)
  const client = new ConvexHttpClient(CLOUD, { logger: false })
  client.setAuth(tokens.accessToken)
  return { client, tokens }
}
async function upload(client, type, bytes) {
  const url = await client.mutation(api.studio.startUpload)
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': type },
    body: bytes,
  })
  const { storageId } = await response.json()
  uploads.push(storageId)
  return { storageId, width: 1, height: 1 }
}

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)
const work = {
  title: 'Live check',
  description: 'A test picture.',
  medium: 'print',
  materials: 'One pixel',
  year: 2026,
  widthCm: 10,
  heightCm: 10,
  alt: 'One pixel',
  published: true,
  priceCents: 12300,
}

const before = run('liveCheck:counts')
if (total(before) || authCounts().some(Boolean)) {
  console.log('The live database already holds records, so nothing was tested.')
  process.exit(1)
}

try {
  const visitor = new ConvexHttpClient(CLOUD, { logger: false })
  const works = async (args = {}) =>
    (await visitor.query(api.artworks.list, { limit: 200, ...args })).artworks

  check('an empty gallery reads as empty', (await works()).length === 0)
  check('nobody is signed in', (await visitor.query(api.studio.me)) === null)

  run('seed:run')
  const all = await works()
  check('10 sample works and 4 artists are listed',
    all.length === 10 && (await visitor.query(api.artists.list)).length === 4)
  const forSale = await works({ availableOnly: true })
  check('the filter leaves only work for sale',
    forSale.length > 0 && forSale.length < 10 &&
      forSale.every((w) => w.availability === 'available'))
  const pictures = await Promise.all(all.map((w) => fetch(w.image.url)))
  check('every picture loads', pictures.every((p) => p.status === 200))
  check('a work’s own page loads',
    (await visitor.query(api.artworks.bySlug, { slug: all[0].slug }))?.artwork.slug === all[0].slug)

  await refused('a stranger can’t open a studio',
    visitor.mutation(api.studio.saveProfile, { name: 'X', bio: 'X' }), 'Sign in first')
  const forged = new ConvexHttpClient(CLOUD, { logger: false })
  forged.setAuth('e30.e30.e30')
  await refused('a made-up sign-in is turned away', forged.query(api.studio.me))
  await refused('visitors can’t call the gallery’s private functions',
    visitor.mutation('orders:markPaid', { orderId: 'x', paymentReference: 'x' }))

  const a = await signIn('artist-a')
  const b = await signIn('artist-b')
  const boss = await signIn('boss')
  check('a real session is accepted',
    same(await a.client.query(api.studio.me), { artist: null, isAdmin: false }))
  await a.client.mutation(api.studio.saveProfile, { name: 'Check A', bio: 'Test.' })
  await b.client.mutation(api.studio.saveProfile, { name: 'Check B', bio: 'Test.' })
  check('an artist page is saved', (await a.client.query(api.studio.me)).artist.slug === 'check-a')

  const image = await upload(a.client, 'image/png', png)
  const id = await a.client.mutation(api.studio.addWork, { work, image })
  const shown = (await works()).find((w) => w.slug === 'live-check')
  check('an uploaded work goes on show, first in the list',
    shown !== undefined && (await works())[0].slug === 'live-check')
  check('its picture is the one uploaded',
    Buffer.from(await (await fetch(shown.image.url)).arrayBuffer()).equals(png))
  const svg = await upload(a.client, 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"/>')
  await refused('a picture that could hold a script is refused',
    a.client.mutation(api.studio.addWork, { work, image: svg }), 'JPEG, PNG or WebP')

  await refused('another artist can’t edit it',
    b.client.mutation(api.studio.updateWork, { id, work }), 'isn’t yours')
  await refused('another artist can’t delete it',
    b.client.mutation(api.studio.removeWork, { id }), 'isn’t yours')
  await a.client.mutation(api.studio.updateWork, { id, work: { ...work, published: false } })
  check('a draft leaves the public pages',
    (await visitor.query(api.artworks.bySlug, { slug: 'live-check' })) === null)
  await a.client.mutation(api.studio.updateWork, { id, work })

  await refused('nobody is the gallery until it’s set',
    boss.client.query(api.moderation.everyone), 'Only the gallery')
  cli('env', 'set', 'GALLERY_ADMINS', 'boss' + DOMAIN)
  const everyone = await boss.client.query(api.moderation.everyone)
  check('the gallery sees everyone', everyone.length === 6)
  await refused('an artist can’t use the gallery’s controls',
    a.client.query(api.moderation.everyone), 'Only the gallery')
  const pageA = everyone.find((artist) => artist.slug === 'check-a').id
  await boss.client.mutation(api.moderation.setArtistHidden, { id: pageA, hidden: true })
  check('hiding an artist hides their work',
    (await visitor.query(api.artists.bySlug, { slug: 'check-a' })) === null &&
      (await visitor.query(api.artworks.bySlug, { slug: 'live-check' })) === null)
  await boss.client.mutation(api.moderation.setArtistHidden, { id: pageA, hidden: false })

  const buy = (n) =>
    visitor.mutation(api.orders.start, {
      slug: 'live-check', buyerName: `Buyer ${n}`, buyerEmail: `buyer-${n}${DOMAIN}`,
    })
  await refused('buying is closed by default', buy(0), 'isn’t open yet')
  cli('env', 'set', 'BUYING', 'open')
  const race = await Promise.allSettled([1, 2, 3, 4, 5].map((n) =>
    new ConvexHttpClient(CLOUD, { logger: false }).mutation(api.orders.start, {
      slug: 'live-check', buyerName: `Buyer ${n}`, buyerEmail: `buyer-${n}${DOMAIN}`,
    })))
  const won = race.filter((r) => r.status === 'fulfilled')
  check('five buyers at once: one gets the work, four are told it’s gone',
    won.length === 1 && race.filter((r) =>
      String(r.reason?.data).includes('Someone got there first')).length === 4)
  const orderId = won[0].value
  const order = await visitor.query(api.orders.get, { orderId })
  check('the order page leaves out who bought it',
    order.status === 'awaitingPayment' && order.amountCents === 12300 &&
      !JSON.stringify(order).toLowerCase().includes('buyer'))
  check('the hold is set to run out', run('liveCheck:counts').waiting === 1)
  await refused('a held work can’t be deleted',
    a.client.mutation(api.studio.removeWork, { id }), 'only be hidden')
  await visitor.mutation(api.orders.cancel, { orderId })
  check('cancelling puts it back on sale',
    (await works({ availableOnly: true })).some((w) => w.slug === 'live-check'))
  const second = await buy(6)
  check('a confirmed payment marks it sold',
    run('orders:markPaid', { orderId: second, paymentReference: 'live-check' }) === 'paid' &&
      (await visitor.query(api.artworks.bySlug, { slug: 'live-check' })).artwork.availability === 'sold')

  const extra = await a.client.mutation(api.studio.addWork, {
    work: { ...work, title: 'Second check' },
    image: await upload(a.client, 'image/png', png),
  })
  const extraUrl = (await works())[0].image.url
  await a.client.mutation(api.studio.removeWork, { id: extra })
  check('deleting a work deletes its picture', (await fetch(extraUrl)).status === 404)

  const callback = await fetch(`${SITE}/oauth/google/callback`, { redirect: 'manual' })
  check(`Google’s way back exists (answered ${callback.status})`, callback.status !== 404)

  await b.client.mutation(api.auth.signOut, { refreshToken: b.tokens.refreshToken })
  check('signing out ends the session', (await b.client.query(api.studio.me)) === null)
} catch (error) {
  failed++
  const line = String(error.stack).match(/live-check\.mjs:\d+/)?.[0]
  console.log(`FAIL stopped early at ${line} (${error.name})`)
} finally {
  await cleanUp()
}
process.exit(failed ? 1 : 0)

async function cleanUp() {
  // One step failing must not stop the ones after it.
  const step = async (what, act) => {
    try {
      await act()
    } catch {
      failed++
      console.log(`FAIL cleaning up: ${what}`)
    }
  }
  const names = cli('env', 'list', '--names-only').split('\n').map((n) => n.trim())
  for (const name of ['BUYING', 'GALLERY_ADMINS']) {
    if (names.includes(name)) await step(name, () => cli('env', 'remove', name))
  }
  for (const refreshToken of sessions) {
    await step('sessions', () =>
      new ConvexHttpClient(CLOUD, { logger: false }).mutation(api.auth.signOut, { refreshToken }))
  }
  await step('records', () => run('liveCheck:clean', { uploads }))
  // These started empty, so every row in them came from this test.
  for (const table of ['createdUserIds', 'ttlConfig']) {
    await step(table, () => {
      writeFileSync('none.jsonl', '')
      cli('import', '--component', 'auth', '--table', table, '--replace', '-y', 'none.jsonl')
    })
  }
  rmSync('none.jsonl', { force: true })
  await new Promise((resolve) => setTimeout(resolve, 5000))
  await step('the last count', () => {
    const left = run('liveCheck:counts')
    console.log('Records left:', JSON.stringify(left))
    console.log('Sign-in records left:', AUTH_TABLES.map((t, i) => `${t} ${authCounts()[i]}`).join(', '))
    check('the database is empty again', total(left) === 0 && !authCounts().some(Boolean))
  })
}
