import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { card, files, openFolder, toast, upload } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  await openFolder(page, "Residence");
  await upload(page, [files.txt(), files.csv(), files.docx()]);
});

test("videos get their own type in Stats, even when the phone sent no file type", async ({ page }) => {
  await upload(page, [{ name: "clip.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(4096, 9) }, { name: "reel.mov", mimeType: "application/octet-stream", buffer: Buffer.alloc(3000, 8) }]);
  await page.locator('.nav a[href="/app?view=stats"]').click();
  const videos = page.locator(".st-legend li", { hasText: "Videos" });
  await expect(videos).toContainText("2 files");
  await expect(page.locator(".st-file", { hasText: "clip.mp4" }).locator(".st-kind")).toHaveText("VID");
});

test("an upload skips files the folder already has, and the same bytes picked twice", async ({ page }) => {
  await page.getByRole("button", { name: "Add files" }).click();
  let chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /^Files/ }).click();
  await (await chooser).setFiles([files.txt()]);
  await expect(toast(page)).toContainText("Nothing new: 1 already there, skipped");
  await expect(page.locator(".fgrid .fcard")).toHaveCount(3);

  await page.getByRole("button", { name: "Add files" }).click();
  chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /^Files/ }).click();
  await (await chooser).setFiles([files.png("a.png"), files.png("same-photo.png")]);
  await expect(card(page, "a.png")).toBeVisible();
  await expect(toast(page)).toContainText("1 already there, skipped");
  await expect(page.locator(".fgrid .fcard")).toHaveCount(4);
});

test("Stats shows totals, types, folders and the largest files, and opens a file from there", async ({ page }) => {
  await page.locator('.nav a[href="/app?view=stats"]').click();
  await expect(page.locator(".stats h1")).toHaveText("Stats");
  const tiles = page.locator(".st-tile");
  await expect(tiles.filter({ hasText: "Files" }).locator("b")).toHaveText("3");
  await expect(tiles.filter({ hasText: "Largest file" })).toContainText("contract.docx");
  await expect(page.locator(".st-legend")).toContainText("Documents");
  await expect(page.locator(".st-h", { has: page.locator("#st-dupes") }).locator(".mono")).toHaveText("None");

  const residence = page.locator(".st-row", { hasText: "Residence" }).first();
  await expect(residence).toContainText("3 files");
  await expect(residence.getByRole("button", { name: "Download Residence as ZIP" })).toBeEnabled();

  await page.locator(".st-file", { hasText: "contract.docx" }).first().click();
  await expect(page.getByRole("dialog", { name: "contract.docx" })).toBeVisible();
});

test("a folder downloads as a ZIP with every file inside it", async ({ page }) => {
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Residence as ZIP" }).click();
  const d = await dl;
  expect(d.suggestedFilename()).toBe("Residence.zip");
  const path = test.info().outputPath("Residence.zip");
  await d.saveAs(path);
  const out = execFileSync("python3", ["-c", "import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print('\\n'.join(sorted(z.namelist())))", path]).toString();
  expect(out.trim().split("\n")).toEqual(["Residence/contract.docx", "Residence/expenses.csv", "Residence/notes.txt"]);
  await expect(toast(page)).toContainText("Saved Residence.zip");
});
