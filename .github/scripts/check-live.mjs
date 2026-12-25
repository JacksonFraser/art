// Temporary. Logs are public: print outcomes only.
import { spawnSync } from 'node:child_process'
import { ConvexHttpClient } from 'convex/browser'
import { anyApi as api } from 'convex/server'
import { chromium } from 'playwright-core'

const SITE = 'https://art-gallery-psi-beryl.vercel.app'
const CLOUD = 'https://colorful-stork-59.convex.cloud'
const CALLBACK = 'https://colorful-stork-59.convex.site/oauth/google/callback'
const say = (what, answer) => console.log(`${what}: ${answer}`)
const rows = (table) =>
  spawnSync('npx', ['convex', 'data', table, '--component', 'authGoogle', '--format', 'jsonl'],
    { encoding: 'utf8' }).stdout.split('\n').filter((line) => line.startsWith('{')).length
say('Sign-ins waiting before', rows('authorizationRequests'))

const client = new ConvexHttpClient(CLOUD, { logger: false })
for (const elsewhere of ['http://localhost:3000', 'https://evil.example']) {
  const refused = await client
    .mutation(api.auth.startSignInWithGoogle, { redirectTo: elsewhere + '/studio' })
    .then(() => false, () => true)
  say(`Refuses to send people back to ${elsewhere}`, refused)
}
say('Buying is open', await client.query(api.orders.buyingIsOpen))

const browser = await chromium.launch({ channel: 'chrome' })
for (const [name, width] of [['desktop', 1280], ['phone', 390]]) {
  const page = await browser.newPage({ viewport: { width, height: 844 } })
  let problems = []
  page.on('pageerror', (e) => problems.push(e.name))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 120)))
  for (const path of ['/', '/artworks', '/artists', '/studio', '/no-such-page']) {
    const started = Date.now()
    const response = await page.goto(SITE + path, { waitUntil: 'networkidle' })
    const h1 = await page.locator('h1').first().textContent()
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    say(`${name} ${path}`, `${response.status()} “${h1?.trim()}” ${Date.now() - started} ms, sideways scroll: ${wide}, problems: ${problems.join(' | ') || 'none'}`)
    problems = []
  }
  await page.goto(SITE + '/studio', { waitUntil: 'networkidle' })
  let asked
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (url.host === 'accounts.google.com' && url.searchParams.get('state')) asked ??= url
  })
  await page.getByRole('button', { name: /google/i }).click()
  await page.waitForURL((url) => url.host.endsWith('google.com'), { timeout: 20000 })
  await page.waitForLoadState('networkidle').catch(() => {})
  const at = new URL(page.url())
  say(`${name}: the button leads to`, at.host + at.pathname)
  say(`${name}: Google answers to the right address`, asked.searchParams.get('redirect_uri') === CALLBACK)
  // Answer as if the person said no. That also removes the waiting sign-in.
  await page.goto(`${CALLBACK}?state=${encodeURIComponent(asked.searchParams.get('state'))}&error=access_denied`, { waitUntil: 'networkidle' })
  const back = new URL(page.url())
  say(`${name}: Convex returns people to`, back.origin + back.pathname)
  say(`${name}: and the page says`, (await page.getByText(/closed Google|couldn’t sign|Try again/).first().textContent().catch(() => 'nothing')))
  await page.close()
}
await browser.close()
say('Sign-ins waiting after', rows('authorizationRequests'))
