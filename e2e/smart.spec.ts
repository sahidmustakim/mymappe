import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { openFolder, toast } from "./helpers";
import { extract, ibanOk, kvnrOk, mrzCheck, taxIdOk } from "../src/lib/smart/extract";

// A drawn passport page with a valid machine-readable zone (check digits included). Not a real person.
const passport = { name: "Passport.jpg", mimeType: "image/jpeg", buffer: readFileSync(join(__dirname, "fixtures/passport.jpg")) };
const lines = (t: string) => t.split("\n").map((text) => ({ text, score: 0.95 }));

test.describe("finding details in text", () => {
  test("passport lines: check digits, and a misread letter is fixed by the check", () => {
    const num = "A00000000";
    const l2 = `${num}${mrzCheck(num)}BGD9001011M3103038<<<<<<<<<<<<<<00`;
    const ok = extract(lines(`P<BGDHOSSAIN<<SAHID<<<<<<<<<<<<<<<<<<<<<<<<<\n${l2}`));
    expect(ok.findings[0]).toMatchObject({ section: "ids", title: "Passport", checked: true });
    expect(ok.findings[0].fields.find((f) => f.key === "secret")?.value).toBe("A00000000");
    expect(ok.findings[0].fields.find((f) => f.key === "expires")?.value).toBe("2031-03-03");
    expect(ok.rest).toContainEqual({ label: "Name", value: "Sahid Hossain" });
    // An O read instead of a 0: only one reading passes the check, so it is fixed.
    const fixed = extract(lines(`P<BGDHOSSAIN<<SAHID<<<<<<<<<<<<<<<<<<<<<<<<<\n${l2.replace("A0000", "A00O0")}`));
    expect(fixed.findings[0].fields.find((f) => f.key === "secret")?.value).toBe("A00000000");
  });

  test("IBAN, tax ID and health insurance number only when their checks pass", () => {
    expect(ibanOk("DE89370400440532013000")).toBe(true);
    expect(ibanOk("DE89370400440532013001")).toBe(false);
    const bank = extract(lines("IBAN: DE89 37O4 0044 0532 0130 00\nBIC: COBADEFFXXX"));
    expect(bank.findings[0].fields.find((f) => f.key === "secret")?.value).toBe("DE89370400440532013000");
    expect(extract(lines("IBAN DE89 3704 0044 0532 0130 01")).findings).toHaveLength(0);

    expect(taxIdOk("12345678911")).toBe(true);
    expect(taxIdOk("12345678912")).toBe(false);
    expect(extract(lines("Ihre steuerliche Identifikationsnummer\n12 345 678 911")).findings[0].title).toBe("Tax ID");
    // Without a word that says it is a tax ID, an 11 digit number is left alone.
    expect(extract(lines("Order 12 345 678 911")).findings).toHaveLength(0);

    expect(kvnrOk("A100000003")).toBe(true);
    expect(extract(lines("Gesundheitskarte\nVersichertennummer A100000003\ngültig bis 31.12.2028")).findings[0]).toMatchObject({ section: "insurance" });
    expect(extract(lines("Shopping list\nMilk")).findings).toHaveLength(0);
  });
});

test.describe("Smart scan in the app", () => {
  // The reader is about 40 MB the first time (then cached), and runs on the CPU in CI.
  test.setTimeout(120_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  });

  async function addPhoto(page: Page) {
    await openFolder(page, "Residence");
    await page.getByRole("button", { name: "Add files" }).click();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: /^Photos/ }).click();
    await (await chooser).setFiles(passport);
  }

  test("a passport photo is read on the device, checked, and added to the Profile after a look", async ({ page }) => {
    const external: string[] = [];
    page.on("request", (r) => {
      if (!/^(blob:)?http:\/\/localhost[:/]/.test(r.url()) && !r.url().startsWith("data:")) external.push(r.url());
    });
    await addPhoto(page);
    const sheet = page.getByRole("dialog", { name: "Check what Smart scan found" });
    await expect(sheet).toBeVisible({ timeout: 90_000 });
    // Nothing about the photo or the reader went to another site.
    expect(external).toEqual([]);

    const found = sheet.getByRole("region", { name: "Passport" });
    await expect(found).toContainText("Check digits match");
    await expect(found).toContainText("A00000000");
    await expect(found).toContainText("3 Mar 2031");
    await found.getByText("Issued", { exact: true }).click();
    await expect(sheet.getByRole("button", { name: "Add 3 details to Profile" })).toBeVisible();
    await expect(sheet).toContainText("more details");
    await sheet.getByRole("button", { name: "Add 3 details to Profile" }).click();
    await expect(toast(page)).toContainText("Added to Profile: Passport");

    // The file opens with its Details: the Profile card, the other details and the text.
    await page.locator(".fgrid .fcard").first().click();
    await page.getByRole("button", { name: "Details" }).click();
    const details = page.getByRole("complementary", { name: "Details" });
    await expect(details).toContainText("In your Profile");
    await expect(details).toContainText("Place of birth");
    await details.getByRole("tab", { name: "Full text" }).click();
    await expect(details.locator(".fdet-text")).toContainText("BANGLADESH");

    // Search finds the file by a word inside it.
    await page.keyboard.press("Escape");
    await page.getByRole("searchbox").fill("dhaka");
    await expect(page.getByRole("region", { name: "Files found" })).toContainText("Passport.jpg");

    // And the Profile has the new card, number hidden.
    await page.getByRole("searchbox").fill("");
    await page.locator('.nav a[href="/app?view=profile"]').click();
    await page.locator(".pf-tile", { hasText: "IDs" }).click();
    const cardEl = page.locator(".pf-idc", { hasText: "Passport" });
    await expect(cardEl.locator(".pf-digits")).toHaveText("A00•••••0");
  });

  test("a PDF with text is read directly: the passport lines inside are found and checked", async ({ page }) => {
    await openFolder(page, "Residence");
    await page.getByRole("button", { name: "Add files" }).click();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: /^Files/ }).click();
    await (await chooser).setFiles({ name: "Passport copy.pdf", mimeType: "application/pdf", buffer: readFileSync(join(__dirname, "fixtures/passport-text.pdf")) });
    const sheet = page.getByRole("dialog", { name: "Check what Smart scan found" });
    await expect(sheet).toBeVisible({ timeout: 60_000 });
    const found = sheet.getByRole("region", { name: "Passport" });
    await expect(found).toContainText("Check digits match");
    await expect(found).toContainText("L898902C3");
  });

  test("Forget the text keeps the file, and Smart scan can be turned off", async ({ page }) => {
    await addPhoto(page);
    const sheet = page.getByRole("dialog", { name: "Check what Smart scan found" });
    await expect(sheet).toBeVisible({ timeout: 90_000 });
    await sheet.getByRole("button", { name: "Only save the file" }).click();
    await expect(sheet).toHaveCount(0);

    await page.locator(".fgrid .fcard").first().click();
    await page.getByRole("button", { name: "Details" }).click();
    const details = page.getByRole("complementary", { name: "Details" });
    await details.getByRole("button", { name: "Forget the text" }).click();
    await details.getByRole("button", { name: "Tap again to forget it" }).click();
    await expect(toast(page)).toContainText("Text forgotten");
    await expect(details.getByRole("button", { name: "Read this photo" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".fgrid .fcard")).toHaveCount(1);

    await page.getByRole("button", { name: /^Account/ }).click();
    await page.getByText("Smart scan", { exact: true }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Add files" }).click();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: /^Photos/ }).click();
    await (await chooser).setFiles({ ...passport, name: "Second.jpg" });
    await expect(toast(page)).toContainText("Added Second.jpg");
    await expect(page.getByRole("dialog", { name: /Smart scan/ })).toHaveCount(0);
  });
});
