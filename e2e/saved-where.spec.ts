import { expect, test, type Page } from "@playwright/test";
import { card, files, toast } from "./helpers";

test.use({ viewport: { width: 400, height: 820 }, hasTouch: true });
test.setTimeout(120_000);

async function photo(page: Page) {
  const p = await page.context().newPage();
  await p.setContent('<pre style="font:34px Arial;padding:40px;line-height:1.7">Hello from the school\nParents evening is on Monday\nPlease bring a pen</pre>');
  const buffer = await p.screenshot({ type: "jpeg" });
  await p.close();
  return { name: "image.jpg", mimeType: "image/jpeg", buffer };
}

/** From Home on a phone: +, what to add, then a folder. */
async function addFromHome(page: Page, kind: RegExp, folder: string, file: Awaited<ReturnType<typeof photo>>) {
  await page.locator(".dock .plus").click();
  await page.getByRole("button", { name: kind }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("dialog").getByRole("button", { name: new RegExp(`^${folder}`) }).click();
  await (await chooser).setFiles(file);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await expect(page.locator("[data-tile]").first()).toBeVisible();
});

test("a scan names its folder while it is read and after, and opens it with the file marked", async ({ page }) => {
  await addFromHome(page, /^Scan Camera/, "Banking", await photo(page));
  const sheet = page.getByRole("dialog", { name: "Smart scan" });
  await expect(sheet.locator(".savedto")).toContainText("Banking");
  await expect(sheet.locator(".ss-done")).toBeVisible({ timeout: 90_000 });
  await expect(sheet.locator(".savedto")).toContainText("Saved in");
  await sheet.getByRole("button", { name: "Open Banking" }).click();
  await expect(page.locator(".fvt h1")).toHaveText("Banking");
  await expect(card(page, "image.jpg")).toHaveClass(/fresh/);
  await expect(card(page, "image.jpg")).toBeInViewport();
});

test("skipping the reading still says where the scan went", async ({ page }) => {
  await addFromHome(page, /^Scan Camera/, "Tax", await photo(page));
  await page.getByRole("button", { name: "Skip, just save the file" }).click();
  await expect(toast(page)).toContainText("Added image.jpg to Tax");
  await toast(page).getByRole("button", { name: "Show" }).click();
  await expect(page.locator(".fvt h1")).toHaveText("Tax");
  await expect(card(page, "image.jpg")).toHaveClass(/fresh/);
});

test("a normal upload from Home has a Show button", async ({ page }) => {
  await addFromHome(page, /^Files/, "Work", files.txt("plan.txt"));
  await toast(page).getByRole("button", { name: "Show" }).click();
  await expect(page.locator(".fvt h1")).toHaveText("Work");
  await expect(card(page, "plan.txt")).toHaveClass(/fresh/);
});

test("a scan that could not be uploaded never says it was saved", async ({ page }) => {
  const file = await photo(page);
  // The demo keeps a file by making a link to it, so the first link failing is a failed upload.
  await page.evaluate(() => {
    const real = URL.createObjectURL.bind(URL);
    URL.createObjectURL = () => {
      URL.createObjectURL = real;
      throw new Error("disk full");
    };
  });
  await addFromHome(page, /^Scan Camera/, "Banking", file);
  const done = page.locator(".ss-done");
  await expect(done).toBeVisible({ timeout: 90_000 });
  await expect(done).toContainText("The file was not saved");
  await expect(done).not.toContainText("Saved in");
  await expect(done.getByRole("button", { name: /^Open/ })).toHaveCount(0);
});
