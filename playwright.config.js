import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:5175',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node backend/src/scripts/e2eServer.js',
      port: 5055,
      timeout: 120000,
      reuseExistingServer: false,
    },
    {
      command: 'npm --prefix frontend run dev -- --port 5175 --host 127.0.0.1',
      port: 5175,
      timeout: 60000,
      reuseExistingServer: false,
      env: {
        VITE_API_URL: 'http://127.0.0.1:5055/api/v1',
        VITE_SOCKET_URL: 'http://127.0.0.1:5055',
      },
    },
  ],
});
