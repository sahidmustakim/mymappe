import { expect, test } from "@playwright/test";
import { card, files, openFolder, upload } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  await openFolder(page, "Residence");
  // Two different photos (the same bytes twice would be skipped as a duplicate) and a text file.
  const visa = { ...files.png("visa.png"), buffer: Buffer.concat([files.png().buffer, Buffer.from("visa")]) };
  await upload(page, [files.png("permit.png"), visa, files.txt("notes.txt")]);
});

test("holding a file shows it large, and letting go closes it without opening the file", async ({ page }) => {
  const thumb = card(page, "permit.png").locator(".thumb");
  const box = (await thumb.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const peek = page.locator('.peek[data-on="true"]');
  await expect(peek).toBeVisible();
  await expect(peek.locator("figcaption b")).toHaveText("permit.png");
  await expect(peek.locator(".peek-media img")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.peek[data-on="true"]')).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "permit.png" })).toHaveCount(0);

  // A quick tap still opens it.
  await thumb.click();
  await expect(page.getByRole("dialog", { name: "permit.png" })).toBeVisible();
});

test("folder tiles show previews of what is inside and say what kind of files", async ({ page }) => {
  await page.getByRole("button", { name: "Mappe, home" }).click();
  const tile = page.locator(".tiles .tile", { has: page.locator("h3", { hasText: "Residence" }) });
  await expect(tile.locator(".tsum")).toHaveText(/^2 photos · 1 document · \d+ B$/);
  await expect(tile.locator(".fpp img")).toHaveCount(2);
});
