import { tmpdir } from 'node:os';
import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
export default defineConfig({
  testDir: 'tests',
  testMatch: process.env.TEST_SHOWCASE ? '**/customer.spec.ts' : '**/journey.spec.ts',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5174',
    headless: true,
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
      args: ['--no-sandbox'],
    },
  },
  reporter: 'list',
  webServer: process.env.TEST_SHOWCASE
    ? {
        command: 'npm run preview -w apps/web -- --outDir showcase --port 5174',
        url: 'http://127.0.0.1:5174',
        reuseExistingServer: false,
      }
    : [
        {
          cwd: 'apps/api',
          command: 'node --import tsx src/main.ts',
          url: 'http://127.0.0.1:3002/api/health',
          env: {
            APP_MODE: 'demo',
            PORT: '3002',
            DATA_FILE: `${tmpdir()}/rentwheels-test-${Date.now()}-${process.pid}.json`,
          },
          reuseExistingServer: false,
        },
        {
          command: process.env.TEST_BUILD
            ? 'npm run preview -w apps/web -- --port 5174'
            : 'npm run dev -w apps/web -- --port 5174',
          url: 'http://127.0.0.1:5174',
          env: { VITE_API_TARGET: 'http://127.0.0.1:3002' },
          reuseExistingServer: false,
        },
      ],
});
