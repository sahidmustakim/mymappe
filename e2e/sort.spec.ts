import { expect, test, type Page } from "@playwright/test";
import { files, openFolder, upload, type TestFile } from "./helpers";

const sized = (name: string, mimeType: string, bytes: number): TestFile => ({ name, mimeType, buffer: Buffer.concat([Buffer.from(name), Buffer.alloc(bytes, 3)]) });
const shownFiles = (page: Page) => page.locator(".fgrid .fcard b[title]").evaluateAll((els) => els.map((e) => e.getAttribute("title")));

async function pick(page: Page, button: RegExp, choice: string) {
  await page.getByRole("button", { name: button }).click();
  const item = page.getByRole("menuitemradio", { name: choice, exact: true });
  await item.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
});

test("files in a folder sort by size, name and type, and the menu ticks the current choice", async ({ page }) => {
  await openFolder(page, "Residence");
  await upload(page, [sized("b-medium.pdf", "application/pdf", 3000), sized("a-big.png", "image/png", 9000), sized("c-small.txt", "text/plain", 100)]);

  await pick(page, /^Sort: /, "Largest");
  await expect.poll(() => shownFiles(page)).toEqual(["a-big.png", "b-medium.pdf", "c-small.txt"]);
  await pick(page, /^Sort: /, "Smallest");
  await expect.poll(() => shownFiles(page)).toEqual(["c-small.txt", "b-medium.pdf", "a-big.png"]);
  await pick(page, /^Sort: /, "A to Z");
  await expect.poll(() => shownFiles(page)).toEqual(["a-big.png", "b-medium.pdf", "c-small.txt"]);
  await pick(page, /^Sort: /, "Z to A");
  await expect.poll(() => shownFiles(page)).toEqual(["c-small.txt", "b-medium.pdf", "a-big.png"]);
  await pick(page, /^Sort: /, "Type");
  await expect.poll(() => shownFiles(page)).toEqual(["b-medium.pdf", "a-big.png", "c-small.txt"]);

  await page.getByRole("button", { name: "Sort: Type" }).click();
  await expect(page.getByRole("menuitemradio", { name: "Type" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("menuitemradio", { name: "Newest" })).toHaveAttribute("aria-checked", "false");
});

test("Home sorts by most files and largest, and the choice is remembered after a reload", async ({ page }) => {
  await openFolder(page, "Tax");
  await upload(page, [files.txt("one.txt"), files.txt("two.txt")]);
  await page.getByRole("button", { name: "Mappe, home" }).click();

  await pick(page, /^Sort folders: /, "Most files");
  await expect(page.locator(".tiles .tile h3").first()).toHaveText("Tax");
  await pick(page, /^Sort folders: /, "Largest");
  await expect(page.locator(".tiles .tile h3").first()).toHaveText("Tax");

  await pick(page, /^Sort folders: /, "Z to A");
  const names = await page.locator(".tiles .tile h3").allInnerTexts();
  expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a, "de", { sensitivity: "base" })));
  await page.reload();
  await expect(page.getByRole("button", { name: "Sort folders: Z to A" })).toBeVisible();
});
