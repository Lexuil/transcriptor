import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:8799', locale: 'es-CO' },
  webServer: {
    command: 'npm run build && node dist/server/index.js',
    url: 'http://localhost:8799/api/health',
    env: { PORT: '8799', TRANSCRIBE_MOCK: '1', TRANSCRIBE_MOCK_DELAY_MS: '1500' },
  },
});
