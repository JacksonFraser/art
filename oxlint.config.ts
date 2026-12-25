import convexPlugin from '@convex-dev/eslint-plugin'
import { defineConfig } from 'oxlint'

/** Convex's own rules for `convex/`, which its docs recommend. */
export default defineConfig({
  options: { typeAware: true },
  jsPlugins: ['@convex-dev/eslint-plugin'],
  ignorePatterns: ['convex/_generated', '.agents', '.claude'],
  overrides: [
    {
      files: ['**/convex/**/*.ts'],
      rules: {
        ...convexPlugin.configs.recommended[0].rules,
        '@convex-dev/no-collect-in-query': 'error',
        'typescript/no-floating-promises': 'error',
      },
    },
  ],
})
