import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:5173', browserName: 'chromium' },
  webServer: [
    { command: 'node ./node_modules/tsx/dist/cli.mjs server/index.ts', url: 'http://127.0.0.1:3000/api/profil', reuseExistingServer: !process.env.CI },
    { command: 'node ./node_modules/vite/bin/vite.js --host 127.0.0.1', url: 'http://127.0.0.1:5173', reuseExistingServer: !process.env.CI },
  ],
});
