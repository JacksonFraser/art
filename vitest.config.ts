import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'edge-runtime',
    include: ['tests/**/*.test.ts'],
    // A real deployment always provides this one.
    env: { CONVEX_CLOUD_URL: 'https://test.convex.cloud' },
  },
})
