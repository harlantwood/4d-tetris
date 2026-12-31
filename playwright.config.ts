import { defineConfig } from '@playwright/test'

const server = 'vite preview --host 127.0.0.1 --port 4173 --strictPort'
export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command:
      process.platform === 'darwin'
        ? 'tail -f /dev/null | script -F -q tmp/browser.log ' + server
        : "script -qefc '" + server + "' tmp/browser.log",
    url: 'http://127.0.0.1:4173',
  },
})
