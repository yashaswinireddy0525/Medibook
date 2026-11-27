import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { API_PORT, ROOT, SLOW_MO, VIEWPORT, WEB_PORT, WORK } from './lib/config';

/**
 * The recorded product demo — a separate Playwright project, never part of `npm test` / `npm run test:e2e`.
 * Run it with `npm run demo:record` (e2e/demo/record.mjs resets the demo database first and assembles the videos).
 * Own servers: API :4500 on medibook_hms_demo + Redis db 1, web :5190 — the dev database is never used.
 */
export default defineConfig({
  testDir: '.',
  testMatch: /\d\d-[a-z-]+\.spec\.ts$/,
  outputDir: join(WORK, 'test-results'),
  timeout: 20 * 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  maxFailures: 1, // each chapter continues the story of the one before
  reporter: [['list']],
  projects: [
    {
      name: 'demo',
      use: {
        browserName: 'chromium',
        baseURL: `http://localhost:${WEB_PORT}`,
        viewport: VIEWPORT,
        actionTimeout: 20_000,
        navigationTimeout: 90_000, // Vite's first page load after a restart can be slow
        launchOptions: { slowMo: SLOW_MO },
        video: 'off', // each chapter records its own windows (lib/director.ts)
      },
    },
  ],
  webServer: [
    {
      command: 'node e2e/demo/start-demo-api.mjs',
      cwd: ROOT,
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: !!process.env.DEMO_REUSE, // set by nothing in normal runs; handy while editing a chapter
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: 'npm run dev -w web',
      cwd: ROOT,
      url: `http://localhost:${WEB_PORT}`,
      env: { WEB_PORT: String(WEB_PORT), API_PROXY_TARGET: `http://localhost:${API_PORT}` },
      reuseExistingServer: !!process.env.DEMO_REUSE, // set by nothing in normal runs; handy while editing a chapter
      timeout: 120_000,
    },
  ],
});
