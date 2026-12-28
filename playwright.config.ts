import { defineConfig, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = 3050;
/** The test Firefox needs a home folder of its own, or it can't start on a Mac that has never had Firefox. */
const home = join(tmpdir(), 'carbonsense-firefox');
mkdirSync(home, { recursive: true });
/** Browser tests run on the finished site, the same files that would go online. `npm run build` comes first. */
export default defineConfig({
  testDir: 'e2e',
  testIgnore: process.env.CS_ALONE ? [] : ['**/opening.spec.ts'],
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: 6,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1440, height: 900 },
    actionTimeout: 8_000,
    serviceWorkers: 'block',
  },
  webServer: {
    command: `npm exec -w @cs/web -- next start -p ${port}`,
    url: `http://localhost:${port}/icon.svg`,
    // A server from before the build would hand out files that are gone, and nearly everything would fail.
    reuseExistingServer: !process.env.CS_CHECK,
    timeout: 30_000,
    // Empty, so a test never uses the owner's own keys from .env.local. That would cost money and send things to other companies.
    env: {
      CS_LOCAL_DB: 'memory://',
      OWNER_KEY: 'only-for-tests-on-this-computer',
      GROQ_API_KEY: '',
      ANTHROPIC_API_KEY: '',
      DATABASE_URL: '',
    },
  },
  projects: [
    {
      name: 'chrome',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        viewport: { width: 1440, height: 900 },
        launchOptions: { args: ['--use-angle=metal', '--enable-gpu'] },
      },
    },
    {
      name: 'safari',
      use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
      testMatch: /(first|pages|scan|opening|dock)\.spec/,
    },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 1440, height: 900 },
        launchOptions: { env: { ...process.env, HOME: home, CFFIXED_USER_HOME: home } },
      },
      testMatch: /(first|pages|scan|opening|dock)\.spec/,
    },
  ],
});
