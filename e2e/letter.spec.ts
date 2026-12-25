import { expect, test, type Page } from "@playwright/test";
import { mask } from "../src/lib/ask/mask";
import { enoughText, guessOnDevice, parseGuess } from "../src/lib/smart/letter";
import { openFolder, toast } from "./helpers";

// Made-up letters. No real people or accounts.
const TAX = "Finanzamt Dortmund-West\nBescheid für 2025 über Einkommensteuer\nSteuernummer 203/123/45678\nBitte zahlen Sie 120,00 € bis zum 14.02.2027";
const CAR = "Zulassungsbescheinigung Teil I\nKennzeichen DO-XX 123\nNächste Hauptuntersuchung 03.2027\nFahrzeug: Kleinwagen, Farbe blau";
const HOME = ["Identity", "Residence", "Tax", "Health", "Banking", "Education", "Work", "Housing", "Letters & fines"];

test.describe("choosing a folder, without a browser", () => {
  const name = (text: string, folders = HOME) => {
    const g = guessOnDevice(text, folders);
    return g.folder === null ? { create: g.newName } : folders[g.folder];
  };

  test("common German letters find their folder", () => {
    expect(name(TAX)).toBe("Tax");
    expect(name("Techniker Krankenkasse\nIhre Krankenversicherung: neue Gesundheitskarte")).toBe("Health");
    expect(name("Ausländerbehörde\nIhr Aufenthaltstitel läuft ab")).toBe("Residence");
    expect(name("Nebenkostenabrechnung 2025\nSehr geehrte Mieter, Ihre Hausverwaltung")).toBe("Housing");
    expect(name("Anhörung im Bußgeldverfahren\nOrdnungswidrigkeit")).toBe("Letters & fines");
    // OCR often drops the dots of an umlaut.
    expect(name("Auslanderbehorde Termin fur Aufenthaltserlaubnis")).toBe("Residence");
  });

  test("your own folder names count, whatever their language", () => {
    expect(name(TAX, ["Fotos", "Steuer 2025"])).toBe("Steuer 2025");
    expect(name("Ihr Reisepass ist abholbereit", ["Videos", "IDs"])).toBe("IDs");
    // "Videos" holds the letters "id", but it is not an ID folder.
    expect(name("Ihr Reisepass ist abholbereit", ["Videos"])).toEqual({ create: "Identity" });
  });

  test("no folder fits: a new one is suggested; no idea: nothing is", () => {
    expect(name(CAR)).toEqual({ create: "Car" });
    expect(name("Liebe Anna, viele Grüße aus dem Urlaub, bis bald")).toEqual({ create: null });
    expect(enoughText("a b 1")).toBe(false);
    expect(enoughText(TAX)).toBe(true);
  });

  test("the AI's answer is checked before it is used", () => {
    expect(parseGuess({ folder: 3, new_name: null, what: "A tax bill" }, HOME)).toEqual({ folder: 2, newName: null, what: "A tax bill" });
    expect(parseGuess({ folder: 0, new_name: "Car", what: null }, HOME)).toEqual({ folder: null, newName: "Car", what: null });
    // A "new" folder that already exists, a number off the list, and junk.
    expect(parseGuess({ folder: 0, new_name: "tax" }, HOME)?.folder).toBe(2);
    expect(parseGuess({ folder: 99, new_name: null }, HOME)).toBeNull();
    expect(parseGuess("Tax", HOME)).toBeNull();
    expect(parseGuess({ folder: 0, new_name: "x".repeat(200) }, HOME)?.newName).toHaveLength(40);
  });

  test("what would be sent has no tax number, and is still sortable", () => {
    expect(mask(TAX)).not.toContain("203/123/45678");
    expect(name(mask(TAX))).toBe("Tax");
  });
});

/** A picture of a letter, drawn by the browser, so the real reader has something to read. */
async function photo(page: Page, text: string) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 900, height: 640 });
  await p.setContent(`<pre style="font:30px Arial;padding:40px;line-height:1.7;white-space:pre-wrap">${text}</pre>`);
  const buffer = await p.screenshot({ type: "jpeg", quality: 92 });
  await p.close();
  return buffer;
}

async function sort(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByRole("button", { name: /^(Add|Upload)$/ }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: /Sort a letter for me/ }).click();
  await page.locator('input[data-letter="file"]').setInputFiles(file);
  return page.getByRole("dialog", { name: "Sort a letter" });
}

test.describe("Sort a letter", () => {
  // The first read loads the reader itself.
  test.setTimeout(120_000);
  test.beforeEach(async ({ page }) => {
    await page.goto("/app");
    await expect(page.locator("[data-tile]").first()).toBeVisible();
  });

  test("a photo is read on the device, a folder is suggested, and it is saved only after a tap", async ({ page }) => {
    const external: string[] = [];
    page.on("request", (r) => {
      if (!/^(blob:)?http:\/\/localhost[:/]/.test(r.url()) && !r.url().startsWith("data:")) external.push(r.url());
    });
    const dialog = await sort(page, { name: "letter.jpg", mimeType: "image/jpeg", buffer: await photo(page, TAX) });
    await expect(dialog.getByRole("heading", { name: "Put it in Tax?" })).toBeVisible({ timeout: 90_000 });
    await expect(page.locator('[data-tile][aria-label^="Tax,"]')).toHaveAttribute("aria-label", /0 files/);
    await dialog.getByRole("button", { name: /Save in Tax/ }).click();
    await expect(toast(page)).toContainText("Added letter.jpg to Tax");
    await expect(dialog).toHaveCount(0);
    await openFolder(page, "Tax");
    await expect(page.locator('.fcard b[title="letter.jpg"]')).toBeVisible();
    // The text was not kept: the file counts as never read.
    await page.locator(".fcard", { has: page.locator('b[title="letter.jpg"]') }).click();
    await page.getByRole("button", { name: "Details" }).click();
    await expect(page.getByText("This photo has not been read yet.")).toBeVisible();
    expect(external).toEqual([]);
  });

  test("no folder fits: the suggested name can be changed, then the folder is created with the letter in it", async ({ page }) => {
    const dialog = await sort(page, { name: "car.jpg", mimeType: "image/jpeg", buffer: await photo(page, CAR) });
    await expect(dialog.getByRole("heading", { name: "No folder fits yet" })).toBeVisible({ timeout: 90_000 });
    await expect(dialog.getByLabel("New folder")).toHaveValue("Car");
    await dialog.getByLabel("New folder").fill("My car");
    await dialog.getByRole("button", { name: "Create and save" }).click();
    await expect(toast(page)).toContainText("Added car.jpg to My car");
    await openFolder(page, "My car");
    await expect(page.locator('.fcard b[title="car.jpg"]')).toBeVisible();
  });

  test("a photo without text can still be filed by hand, and closing files nothing", async ({ page }) => {
    const blank = { name: "blank.jpg", mimeType: "image/jpeg", buffer: await photo(page, "") };
    let dialog = await sort(page, blank);
    await expect(dialog.getByRole("heading", { name: "Where should it go?" })).toBeVisible({ timeout: 90_000 });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('[data-tile][aria-label^="Work,"]')).toHaveAttribute("aria-label", /0 files/);
    dialog = await sort(page, blank);
    await dialog.getByRole("button", { name: "Choose a folder" }).click({ timeout: 90_000 });
    await page.getByRole("dialog", { name: /which folder/ }).getByRole("button", { name: /^Work/ }).click();
    await expect(toast(page)).toContainText("Added blank.jpg to Work");
  });
});
