import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// base: './' — сборка кладётся в любую папку на хостинге и работает
// без правок путей, в том числе при ручном деплое в подкаталог.
export default defineConfig({
  base: './',
  plugins: [vue()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
