import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './scripts',
  testMatch: ['website.spec.js', 'english-progress.spec.js', 'data-load.spec.js', 'navigation-perf.spec.js'],
  use: { baseURL: 'http://127.0.0.1:5191' },
  webServer: {
    command: 'vitepress preview docs --host 127.0.0.1 --port 5191 --strictPort',
    url: 'http://127.0.0.1:5191'
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' } }
  ]
})
