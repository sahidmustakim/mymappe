import { expect, test, type Page } from "@playwright/test";
import { files, openFolder, toast } from "./helpers";

/** Home, with a folder "Payslips" inside Work. */
async function homeWithSubfolder(page: Page) {
  await page.goto("/app");
  await expect(page.locator("[data-tile]").first()).toBeVisible();
  await page.evaluate(() => {
    const key = "mymappe:demo:folders:v1";
    const list = JSON.parse(localStorage.getItem(key)!) as { id: string; name: string }[];
    const work = list.find((f) => f.name === "Work")!;
    localStorage.setItem(key, JSON.stringify([...list, { ...work, id: crypto.randomUUID(), name: "Payslips", parentId: work.id }]));
  });
  await page.reload();
  await expect(page.locator("[data-tile]").first()).toBeVisible();
}

async function expectInPayslips(page: Page, name: string) {
  await expect(toast(page)).toContainText(`Added ${name} to Payslips`);
  await openFolder(page, "Work");
  await openFolder(page, "Payslips");
  await expect(page.locator(`.fcard b[title="${name}"]`)).toBeVisible();
}

test("an upload from Home into a folder inside another folder is saved there", async ({ page }) => {
  await homeWithSubfolder(page);
  await page.getByRole("button", { name: /^(Add|Upload)$/ }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: /^Files/ }).click();
  await page.getByRole("button", { name: "Look inside Work" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("dialog").getByRole("button", { name: /^Payslips/ }).click();
  await (await chooser).setFiles(files.txt("october.txt"));
  await expectInPayslips(page, "october.txt");
});

test("files dropped on Home can go into a folder inside another folder", async ({ page }) => {
  await homeWithSubfolder(page);
  const data = await page.evaluateHandle(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(["dropped"], "november.txt", { type: "text/plain" }));
    return dt;
  });
  for (const type of ["dragenter", "dragover", "drop"]) await page.locator("main").first().dispatchEvent(type, { dataTransfer: data });
  await page.getByRole("button", { name: "Look inside Work" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Payslips/ }).click();
  await expectInPayslips(page, "november.txt");
});
