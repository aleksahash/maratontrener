import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:5174', browserName: 'chromium' },
  webServer: [
    {
      command: 'node ./node_modules/tsx/dist/cli.mjs server/index.ts',
      url: 'http://127.0.0.1:3100/api/profil',
      env: { PORT: '3100', DB_PATH: 'data/e2e.sqlite' },
      reuseExistingServer: !process.env.CI,
    },
    {
      command:
        'node ./node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174',
      url: 'http://127.0.0.1:5174',
      env: { PORT: '3100' },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
