import { defineConfig } from '@playwright/test';

const PORT = 47816;
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Capped: the golden suite opens a browser page per state and flakes under heavy CPU load.
  workers: process.env.CI ? 2 : 4,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: process.env.PW_CHANNEL ?? 'chrome',
    viewport: { width: 1400, height: 900 },
  },
  grepInvert: process.env.LIVE ? undefined : /@live/,
  webServer: {
    command: `node serve.mjs ${PORT} ..`,
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: !process.env.CI,
  },
});
