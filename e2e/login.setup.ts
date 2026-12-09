import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test } from "@playwright/test";
import { AUTH_FILE } from "./paths";

/**
 * Opens Chrome on the sign-in page. Sign in with your own Google account in that window;
 * the test waits up to 5 minutes, then saves the session for the drive tests.
 * The saved file holds your session cookie: it is git-ignored and must never be shared.
 */
test("sign in once and save the session", async ({ page }) => {
  await page.goto("/signin");
  await expect(page).toHaveURL(/\/app(\?|$)/, { timeout: 5 * 60_000 });
  await expect(page.getByText("Demo mode", { exact: true })).toHaveCount(0);
  mkdirSync(dirname(AUTH_FILE), { recursive: true });
  await page.context().storageState({ path: AUTH_FILE });
});
