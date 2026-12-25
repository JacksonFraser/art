import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../convex/_generated/api'
import { empty } from './helpers'

beforeEach(() => {
  // Google's component reads these under its own names.
  vi.stubEnv('CLIENT_ID', 'our-client-id')
  vi.stubEnv('CLIENT_SECRET', 'our-client-secret')
  vi.stubEnv('CONVEX_SITE_URL', 'https://test.convex.site/oauth/google')
})
afterEach(() => void vi.unstubAllEnvs())

test('signing in sends people to Google and only back to this site', async () => {
  const t = empty()
  const { redirect } = await t.mutation(api.auth.startSignInWithGoogle, {
    redirectTo: 'http://localhost:3000/studio',
  })
  const google = new URL(redirect)
  expect(google.origin).toBe('https://accounts.google.com')
  expect(google.searchParams.get('client_id')).toBe('our-client-id')
  expect(google.searchParams.get('redirect_uri')).toBe(
    'https://test.convex.site/oauth/google/callback',
  )
  // Without this, Google signs the same person straight back in.
  expect(google.searchParams.get('prompt')).toBe('select_account')

  await expect(
    t.mutation(api.auth.startSignInWithGoogle, {
      redirectTo: 'https://evil.example/studio',
    }),
  ).rejects.toThrow('not in allowedRedirectOrigins')
})
