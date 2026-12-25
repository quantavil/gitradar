import { defineConfig, lazyPlugins } from 'vite-plus'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig({
  fmt: { semi: false, singleQuote: true, printWidth: 120 },
  lint: {
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    // Types are checked by svelte-check, which can run the Svelte content mapper that TypeScript 7 needs.
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
  plugins: lazyPlugins(() => [svelte()]),
})
