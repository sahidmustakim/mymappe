import { defineConfig, devices } from "@playwright/test";

/**
 * Three kinds of runs:
 *  - demo  (npm test):            the whole app in demo mode. No keys, no login. Runs on every pull request.
 *  - login (npm run test:login):  opens Chrome once so you can sign in yourself; the session is saved to e2e/.auth.
 *  - drive (npm run test:drive):  uses that session against your real Google Drive, inside a throwaway folder.
 */
const DEMO_PORT = 3100;
const DRIVE_URL = process.env.MAPPE_URL ?? "http://localhost:3000";
import { AUTH_FILE } from "./e2e/paths";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { trace: "retain-on-failure" },
  projects: [
    {
      name: "demo",
      testMatch: /(demo|share|profile|smart|qr|arrange|ask|cards|datepicker|stats|sort|previews|letter|subfolder|saved-where)\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${DEMO_PORT}`, reducedMotion: "reduce" },
    },
    {
      name: "login",
      testMatch: /login\.setup\.ts/,
      timeout: 5 * 60_000,
      use: {
        baseURL: DRIVE_URL,
        headless: false,
        // Real Chrome, without the automation banner: Google refuses sign-in in obviously automated browsers.
        channel: "chrome",
        launchOptions: { args: ["--disable-blink-features=AutomationControlled"], ignoreDefaultArgs: ["--enable-automation"] },
      },
    },
    {
      name: "drive",
      testMatch: /drive\.spec\.ts/,
      fullyParallel: false,
      timeout: 3 * 60_000,
      use: { ...devices["Desktop Chrome"], baseURL: DRIVE_URL, storageState: AUTH_FILE, reducedMotion: "reduce" },
    },
  ],
  // Demo runs start their own production build with every key blanked, so they never touch real data.
  webServer: process.env.PW_NO_SERVER
    ? undefined
    : {
        command: `node scripts/ocr-assets.mjs && npx next build && npx next start -p ${DEMO_PORT}`,
        url: `http://localhost:${DEMO_PORT}/app`,
        reuseExistingServer: !process.env.CI,
        timeout: 240_000,
        env: { AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "", AUTH_SECRET: "", ENCRYPTION_KEY: "", DATABASE_URL: "" },
      },
});
