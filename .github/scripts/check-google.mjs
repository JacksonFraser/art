// Temporary. Logs are public: print outcomes only, never a value.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { ConvexHttpClient } from 'convex/browser'
import { anyApi as api } from 'convex/server'
import { chromium } from 'playwright-core'

const CLOUD = 'https://colorful-stork-59.convex.cloud'
const CALLBACK = 'https://colorful-stork-59.convex.site/oauth/google/callback'
const HOME = 'http://localhost:3000'
const say = (what, answer) => console.log(`${what}: ${answer}`)
const waiting = () =>
  spawnSync('npx', ['convex', 'data', 'authorizationRequests', '--component', 'authGoogle', '--format', 'jsonl'],
    { encoding: 'utf8' }).stdout.split('\n').filter((line) => line.startsWith('{')).length
/** Where Google sent us, and its own name for what is wrong, if anything. */
function verdict(url) {
  const { host, pathname, searchParams } = new URL(url)
  const raw = searchParams.get('authError')
  const why = raw && Buffer.from(raw, 'base64').toString('latin1').match(/[a-z]+(_[a-z]+)+/)?.[0]
  return `${host}${pathname.replace(/\d{5,}/g, '#')}${why ? ` (${why})` : ''}`
}

say('Sign-ins waiting before', waiting())
const client = new ConvexHttpClient(CLOUD, { logger: false })
const { redirect } = await client.mutation(api.auth.startSignInWithGoogle, {
  redirectTo: `${HOME}/studio`,
})
const google = new URL(redirect)
const id = google.searchParams.get('client_id') ?? ''
say('Sends people to', google.origin)
say('Client ID is still the placeholder', id === 'not-set-yet')
say('Client ID has Google’s shape', /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id))
say('Redirect address is right', google.searchParams.get('redirect_uri') === CALLBACK)
say('Asks Google for', google.searchParams.get('scope'))

// A made-up code: "invalid_grant" means Google accepted the client and secret
// and only refused the code. "invalid_client" means the ID or secret is wrong.
const logs = spawn('npx', ['convex', 'logs', '--history', '0'], { detached: true })
let seen = ''
logs.stdout.on('data', (d) => (seen += d))
logs.stderr.on('data', (d) => (seen += d))
await new Promise((r) => setTimeout(r, 6000))
const back = await fetch(
  `${CALLBACK}?state=${encodeURIComponent(google.searchParams.get('state'))}&code=made-up-code`,
  { redirect: 'manual' },
)
const location = new URL(back.headers.get('location') ?? 'http://none')
say('A failed sign-in goes back to the site',
  `${location.origin === HOME} (${location.searchParams.get('convexAuthError')})`)
await new Promise((r) => setTimeout(r, 6000))
try { process.kill(-logs.pid) } catch {}
say('Google’s answer to the client and secret',
  seen.match(/"error"\s*:\s*\\?"(\w+)/)?.[1] ??
    seen.match(/invalid_\w+|unauthorized_client|redirect_uri_mismatch/)?.[0] ??
    `not found in ${seen.length} characters of log`)

// The real button, in a real browser.
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
for (const [name, width] of [['desktop', 1280], ['phone', 390]]) {
  const page = await browser.newPage({ viewport: { width, height: 844 } })
  const problems = []
  page.on('pageerror', (e) => problems.push(e.name))
  page.on('console', (m) => m.type() === 'error' && problems.push('console'))
  for (const path of ['/', '/artworks', '/artists', '/studio']) {
    const response = await page.goto(HOME + path, { waitUntil: 'networkidle' })
    say(`${name} ${path}`, `${response.status()}, problems: ${problems.splice(0).length}`)
    await page.screenshot({ path: `shots/${name}${path.replace('/', '-')}.png`, fullPage: true })
  }
  if (name === 'desktop') {
    let state
    page.on('request', (r) => {
      const url = new URL(r.url())
      if (url.host === 'accounts.google.com') state ??= url.searchParams.get('state')
    })
    await page.getByRole('button', { name: /google/i }).click()
    await page.waitForURL((url) => url.host.endsWith('google.com'), { timeout: 20000 })
    await page.waitForLoadState('networkidle').catch(() => {})
    say('The button leads to', verdict(page.url()))
    await page.screenshot({ path: 'shots/google.png' })
    // Answer as if the person said no, which removes the waiting sign-in.
    await page.goto(`${CALLBACK}?state=${encodeURIComponent(state)}&error=access_denied`, { waitUntil: 'networkidle' })
    say('Saying no at Google returns to', new URL(page.url()).pathname)
    await page.screenshot({ path: 'shots/declined.png' })
  }
  await page.close()
}
await browser.close()
say('Sign-ins waiting after', waiting())
