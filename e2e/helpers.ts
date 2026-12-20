import { expect, type Page } from "@playwright/test";

export type TestFile = { name: string; mimeType: string; buffer: Buffer };

// A real 1x1 PNG, so image previews and thumbnails have something to draw.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

export const files = {
  txt: (name = "notes.txt"): TestFile => ({ name, mimeType: "text/plain", buffer: Buffer.from(`Bring passport\nBring two photos\n# ${name}\n`) }),
  csv: (name = "expenses.csv"): TestFile => ({ name, mimeType: "text/csv", buffer: Buffer.from('Name,City,Amount\nAnna,"Berlin, Mitte",120\nRatul,Dresden,80\n') }),
  png: (name = "photo.png"): TestFile => ({ name, mimeType: "image/png", buffer: PNG }),
  docx: (name = "contract.docx"): TestFile => ({ name, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.concat([Buffer.from(name), Buffer.alloc(2048, 7)]) }),
  zip: (name = "backup.zip"): TestFile => ({ name, mimeType: "application/zip", buffer: Buffer.concat([Buffer.from(name), Buffer.alloc(512, 1)]) }),
};

export const card = (page: Page, name: string) => page.locator(".fgrid .fcard", { has: page.locator(`b[title="${name}"]`) });
export const toast = (page: Page) => page.locator('.toast[data-on="true"]');

/** Opens a folder from the home screen by its name. */
export async function openFolder(page: Page, name: string) {
  await page.locator(`[data-tile][aria-label^="${name},"]`).first().click();
  await expect(page.locator(".fvt h1")).toHaveText(name);
}

/** Uploads files into the open folder through the + sheet, the way a person would. */
export async function upload(page: Page, list: TestFile[]) {
  await page.getByRole("button", { name: "Add files" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /^Files/ }).click();
  await (await chooser).setFiles(list);
  for (const f of list) await expect(card(page, f.name)).toBeVisible({ timeout: 60_000 });
}

export async function openTrash(page: Page) {
  await page.locator('.nav a[href="/app?view=trash"]').click();
  await expect(page.locator(".trash h1")).toHaveText("Trash");
}

export const trashCard = (page: Page, name: string) => page.locator(".trash .fcard", { has: page.locator(`b[title="${name}"]`) });

/** Ticks cards one by one (Cmd/Ctrl-click), which starts selection mode. */
export async function select(page: Page, names: string[]) {
  for (const n of names) await card(page, n).click({ modifiers: ["ControlOrMeta"] });
  await expect(page.locator(".selbar b")).toHaveText(`${names.length} selected`);
}

export async function barAction(page: Page, label: string) {
  await page.locator(".selbar .sb-a").getByRole("button", { name: label }).click();
}
