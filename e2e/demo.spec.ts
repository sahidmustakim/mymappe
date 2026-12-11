import { expect, test } from "@playwright/test";
import { barAction, card, files, openFolder, openTrash, select, toast, trashCard, upload } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  await openFolder(page, "Residence");
});

test("uploads any kind of file and previews it", async ({ page }) => {
  await upload(page, [files.txt(), files.csv(), files.png(), files.docx(), files.zip()]);
  await expect(page.locator(".fgrid .fcard")).toHaveCount(5);

  await card(page, "expenses.csv").click();
  const viewer = page.getByRole("dialog", { name: "expenses.csv" });
  await expect(viewer.locator(".vtable th").first()).toHaveText("Name");
  await expect(viewer.locator(".vtable td", { hasText: "Berlin, Mitte" })).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog", { name: "notes.txt" }).locator("pre")).toContainText("Bring passport");

  await page.getByRole("button", { name: "Close" }).click();
  await card(page, "contract.docx").click();
  const doc = page.getByRole("dialog", { name: "contract.docx" });
  await expect(doc.getByText("This kind of file cannot be shown here.")).toBeVisible();
  await expect(doc.locator(".vcard").getByRole("link", { name: "Download", exact: true })).toHaveAttribute("download", "contract.docx");
});

test("deleting from the viewer closes it instead of opening the next file", async ({ page }) => {
  await upload(page, [files.txt(), files.csv()]);
  await card(page, "notes.txt").click();
  await page.getByRole("dialog", { name: "notes.txt" }).getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitem", { name: "Move to Trash" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card(page, "notes.txt")).toHaveCount(0);
  await expect(card(page, "expenses.csv")).toBeVisible();
  await expect(toast(page)).toContainText("“notes.txt” moved to Trash");
  await expect(page.locator(".nav .nbadge")).toHaveText("1");
});

test("long-press menu starts selection; select all, deselect, trash many, undo", async ({ page }) => {
  await upload(page, [files.txt("a.txt"), files.txt("b.txt"), files.txt("c.txt"), files.txt("d.txt")]);

  await card(page, "a.txt").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Select" }).click();
  await card(page, "b.txt").click();
  await card(page, "c.txt").click();
  await expect(page.locator(".selbar b")).toHaveText("3 selected");
  await expect(page.locator(".dock")).toHaveCount(0);

  await page.locator(".selbar").getByRole("button", { name: "Select all" }).click();
  await expect(page.locator(".selbar b")).toHaveText("4 selected");
  await page.locator(".selbar").getByRole("button", { name: "Deselect all" }).click();
  await expect(page.locator(".selbar b")).toHaveText("Select items");

  await card(page, "a.txt").click();
  await card(page, "c.txt").click();
  await expect(page.locator(".selbar").getByRole("button", { name: "Download" })).toBeDisabled();
  await barAction(page, "Trash");

  await expect(page.locator(".fgrid .fcard")).toHaveCount(2);
  await expect(toast(page)).toContainText("2 files moved to Trash");
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".fgrid .fcard")).toHaveCount(4);
});

test("Cmd/Ctrl+A selects everything and Escape cancels", async ({ page }) => {
  await upload(page, [files.txt("a.txt"), files.txt("b.txt")]);
  await page.locator(".fvt h1").click();
  await page.keyboard.press("ControlOrMeta+a");
  await expect(page.locator(".selbar b")).toHaveText("2 selected");
  await page.keyboard.press("Escape");
  await expect(page.locator(".selbar")).toHaveCount(0);
});

test("Trash: restore, delete for good and empty", async ({ page }) => {
  await upload(page, [files.txt("keep.txt"), files.txt("gone.txt"), files.png("old.png"), files.zip("junk.zip")]);
  await select(page, ["keep.txt", "gone.txt", "old.png", "junk.zip"]);
  await barAction(page, "Trash");
  await expect(page.locator(".fgrid .fcard")).toHaveCount(0);

  await openTrash(page);
  await expect(page.locator(".trash .fcard")).toHaveCount(4);
  await expect(trashCard(page, "keep.txt")).toContainText("From Residence");
  await expect(page.locator(".tnote")).toContainText("still use your Google Drive storage");

  // Tap selects in the Trash, then Restore.
  await trashCard(page, "keep.txt").click();
  await barAction(page, "Restore");
  await expect(trashCard(page, "keep.txt")).toHaveCount(0);
  await expect(toast(page)).toContainText("Restored");

  // Delete one for good from its menu; it asks first.
  await trashCard(page, "gone.txt").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete for good" }).click();
  const sheet = page.locator(".confirm");
  await expect(sheet).toContainText("cannot be undone");
  await expect(sheet.getByRole("button", { name: "Cancel" })).toBeFocused();
  await sheet.getByRole("button", { name: "Delete for good" }).click();
  await expect(trashCard(page, "gone.txt")).toHaveCount(0);

  // Empty the rest.
  await page.getByRole("button", { name: "Empty Trash" }).click();
  await expect(page.locator(".confirm")).toContainText("2 items are deleted for good");
  await page.locator(".confirm").getByRole("button", { name: "Empty Trash" }).click();
  await expect(page.getByText("Trash is empty")).toBeVisible();
  await expect(page.locator(".nav .nbadge")).toHaveCount(0);

  // The restored file is back in its folder. (Navigate inside the app: demo files live in memory until a reload.)
  await page.locator('.nav a[href="/app"]').click();
  await openFolder(page, "Residence");
  await expect(card(page, "keep.txt")).toBeVisible();
  await expect(page.locator(".fgrid .fcard")).toHaveCount(1);
});

test("deleted folders go to the Trash and come back with Restore", async ({ page }) => {
  await page.locator('.nav a[href="/app"]').click();
  await page.getByRole("button", { name: "More for Tax" }).click();
  await page.getByRole("menuitem", { name: /Delete folder/ }).click();
  await expect(toast(page)).toContainText("“Tax” moved to Trash");
  await openTrash(page);
  await page.locator(".trash .fcard", { hasText: "Tax" }).click();
  await barAction(page, "Restore");
  await expect(toast(page)).toContainText("Restored");
  await page.locator('.nav a[href="/app"]').click();
  await expect(page.getByRole("button", { name: "More for Tax" })).toBeVisible();
});

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the bin and paper ball run and clean up after themselves", async ({ page }) => {
    await upload(page, [files.txt("x.txt"), files.txt("y.txt")]);
    await select(page, ["x.txt", "y.txt"]);
    await barAction(page, "Trash");
    await expect(page.locator(".bin.front")).toBeVisible();
    await expect(page.locator(".fgrid .fcard")).toHaveCount(0, { timeout: 5000 });

    await openTrash(page);
    await page.getByRole("button", { name: "Empty Trash" }).click();
    await page.locator(".confirm").getByRole("button", { name: "Empty Trash" }).click();
    await expect(page.locator(".paperball")).toBeVisible();
    await expect(page.getByText("Trash is empty")).toBeVisible({ timeout: 6000 });
    await expect(page.locator(".bin, .paperball, .puff, .ghost-fly")).toHaveCount(0, { timeout: 6000 });
  });
});

test("a fresh copy's setup page walks through one step at a time and makes two valid keys in the browser", async ({ page }) => {
  await page.goto("/setup");
  await expect(page.getByRole("heading", { name: "Finish setting up" })).toBeVisible();
  await expect(page.getByText("0 of 5 steps done")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Add the free database" })).toBeVisible();
  await page.getByRole("button", { name: "Next: Connect Google sign-in →" }).click();
  const title = page.getByRole("heading", { level: 2, name: "Connect Google sign-in" });
  await expect(title).toBeFocused();
  const origin = new URL(page.url()).origin;
  await expect(page.locator(".su-val").filter({ hasText: "Authorized redirect URI" }).locator("code")).toHaveText(`${origin}/api/auth/callback/google`);
  await page.getByRole("navigation", { name: "Setup steps" }).getByRole("button", { name: /Add two secret keys/ }).click();
  await page.getByRole("button", { name: "Make my two keys" }).click();
  const auth = await page.locator(".su-val").filter({ hasText: "AUTH_SECRET" }).locator("code").innerText();
  const enc = await page.locator(".su-val").filter({ hasText: "ENCRYPTION_KEY" }).locator("code").innerText();
  expect(auth).not.toBe(enc);
  for (const k of [auth, enc]) expect(Buffer.from(k, "base64")).toHaveLength(32);
  await page.goto("/signin");
  await expect(page.getByRole("link", { name: "Finish setting up" })).toHaveAttribute("href", "/setup");
});

test("setup ticks and the current step survive a reload, and a ticked-off step counts as done", async ({ page }) => {
  await page.goto("/setup");
  await page.getByRole("checkbox", { name: "Create the database in Vercel" }).check();
  await page.getByRole("checkbox", { name: "Connect it to Mappe" }).check();
  await expect(page.getByText("1 of 5 steps done")).toBeVisible();
  await page.getByRole("button", { name: /^Next: Connect Google/ }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: "Connect Google sign-in" })).toBeVisible();
  await expect(page.getByText("1 of 5 steps done")).toBeVisible();
  await page.getByRole("navigation", { name: "Setup steps" }).getByRole("button", { name: /Add the free database.*done/ }).click();
  await expect(page.getByRole("checkbox", { name: "Connect it to Mappe" })).toBeChecked();
  await page.getByRole("navigation", { name: "Setup steps" }).getByRole("button", { name: /Say who may sign in/ }).click();
  await page.getByLabel("Gmail address whose Drive will hold your files").fill("a@gmail.com,b@gmail.com");
  await expect(page.locator(".su-val").filter({ hasText: "Value" }).locator("code")).toHaveText("a@gmail.com, b@gmail.com");
});

test("setup Copy buttons announce success, and select the text when the clipboard is blocked", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/setup");
  await page.getByRole("button", { name: /^Next: Connect Google/ }).click();
  const row = page.locator(".su-val").filter({ hasText: "Authorized redirect URI" });
  await row.getByRole("button", { name: "Copy Authorized redirect URI" }).click();
  await expect(row.getByRole("status")).toHaveText("Authorized redirect URI copied");
  await expect(row.getByRole("button")).toHaveText("Copied");
  const origin = new URL(page.url()).origin;
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/api/auth/callback/google`);

  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("blocked")); });
  const origRow = page.locator(".su-val").filter({ hasText: "Authorized JavaScript origin" });
  await origRow.getByRole("button", { name: "Copy Authorized JavaScript origin" }).click();
  await expect(origRow.getByText(/Couldn't copy here/)).toBeVisible();
  await expect(origRow.getByRole("status")).toHaveText(/Couldn't copy Authorized JavaScript origin/);
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(origin);
});

test("the setup guide is a page on the site, and its contents links jump to the right section", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Read the setup guide" }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await expect(page.getByRole("heading", { level: 1, name: "Set up your own Mappe" })).toBeVisible();
  await page.getByRole("link", { name: "Connect Google sign-in" }).first().click();
  await expect(page).toHaveURL(/#6-connect-google-sign-in$/);
  await expect(page.locator('[id="6-connect-google-sign-in"]')).toBeInViewport();
  await expect(page.getByRole("link", { name: /^changelog/ })).toHaveAttribute("href", /github\.com\/sahidmustakim\/mymappe\/blob\/main\/CHANGELOG\.md$/);
});

test("the guide's How it works animation plays, pauses, and can be stepped through", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.goto(new URL("/guide#1-how-it-works-in-one-minute", test.info().project.use.baseURL).href);
  const fig = page.getByRole("figure", { name: /How Mappe's parts work together/ });
  await fig.scrollIntoViewIfNeeded();
  await expect(fig.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(fig).toContainText("1/5", { timeout: 2000 });
  await expect(fig).toContainText("2/5", { timeout: 6000 });
  await fig.getByRole("button", { name: "Pause" }).click();
  await expect(fig.getByRole("button", { name: "Play" })).toBeVisible();
  await fig.getByRole("button", { name: /^Part 3:/ }).click();
  await expect(fig).toContainText("straight into your own Google Drive");
  await page.waitForTimeout(4600);
  await expect(fig).toContainText("3/5");
  await ctx.close();
});

test("with reduced motion, the How it works animation starts paused", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(new URL("/guide#1-how-it-works-in-one-minute", test.info().project.use.baseURL).href);
  const fig = page.getByRole("figure", { name: /How Mappe's parts work together/ });
  await expect(fig.getByRole("button", { name: "Play" })).toBeVisible();
  await page.waitForTimeout(4600);
  await expect(fig).toContainText("1/5");
  await ctx.close();
});

test("on the landing page, the folder's count goes from 12 to 13 files as the letter lands", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.goto(new URL("/", test.info().project.use.baseURL).href);
  const was = page.locator(".lp-count .was");
  const now = page.locator(".lp-count .now");
  await expect(was).toHaveCSS("opacity", "1");
  await expect(now).toHaveCSS("opacity", "0");
  await expect(now).toHaveCSS("opacity", "1", { timeout: 4000 });
  await expect(was).toHaveCSS("opacity", "0");
  await ctx.close();
});

test("the landing page explains Mappe, its card demo switches designs, and it links to sign-in and the guide", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Every letter,\s*in its folder\./);
  await expect(page.getByRole("link", { name: "Sign in with Google" })).toHaveAttribute("href", "/signin");
  await expect(page.getByRole("link", { name: "Read the setup guide" })).toHaveAttribute("href", "/guide");
  const travel = page.getByRole("group", { name: "Card design" }).getByRole("button", { name: "Travel" });
  await travel.click();
  await expect(travel).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("img", { name: /Travel share card: Lisbon trip/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Generate the code again", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/signin$/);
});
