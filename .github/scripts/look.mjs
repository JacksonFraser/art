import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
let problems = []
page.on('pageerror', (e) => problems.push(e.message.slice(0, 150)))
page.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 150)))
const look = async (path) => {
  await page.goto('http://localhost:3000' + path, { waitUntil: 'networkidle' })
  await page.locator('h1').first().waitFor({ timeout: 10000 }).catch(() => {})
  const h1 = await page.locator('h1').first().textContent({ timeout: 1000 }).catch(() => 'NO HEADING')
  const buttons = await page.locator('main button').allTextContents()
  console.log('LOOK', path, '|', await page.title(), '|', h1, '|', buttons.join(', '), '|', problems.join(' ; ') || 'no problems')
  problems = []
}
for (const path of ['/', '/artworks', '/artists', '/account', '/studio', '/studio/profile', '/collection', '/collection/details', '/manage', '/orders/x', '/buy/no-such-work']) await look(path)
await page.goto('http://localhost:3000/')
await page.locator('header').getByRole('link', { name: 'Account' }).click()
await page.getByRole('button', { name: 'Sign in as a patron' }).waitFor()
console.log('LOOK clicking Account works')
await browser.close()
