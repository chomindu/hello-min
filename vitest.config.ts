import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { 'react-native': 'react-native-web' } },
  test: { globals: true, environment: 'node', include: ['tests/**/*.test.{ts,tsx}'], testTimeout: 20_000, hookTimeout: 60_000 },
})
