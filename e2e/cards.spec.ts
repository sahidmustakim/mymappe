import { expect, test, type Page } from "@playwright/test";
import { parseShareInput, parseSharePatch, isLight } from "../src/lib/shares";
import { toast } from "./helpers";

const base = { kind: "folder", targetId: "f1", title: "Lisbon", color: "#3D7BFA", expiresIn: "7d" };

test.describe("card designs, checked like the server checks them", () => {
  test("a card without a design keeps the bank-card look", () => {
    expect(parseShareInput(base)).toMatchObject({ design: "documents", details: {} });
  });

  test("details are kept only for the design that prints them, and cut to length", () => {
    const s = parseShareInput({ ...base, design: "ticket", details: { from: "DUSSELDORF", to: "LIS", role: "Engineer", junk: "x" } });
    expect(s?.details).toEqual({ from: "DUSS", to: "LIS" });
    expect(parseShareInput({ ...base, design: "work", details: { role: "Nurse <b>", from: "DUS" } })?.details).toEqual({ role: "Nurse <b>" });
  });

  test("a cover needs a real file id and a photo design; zoom and position are kept in range", () => {
    const id = "0b7e7d36-3f7a-4d0c-9c55-6a1f6f0e2a11";
    expect(parseShareInput({ ...base, design: "postcard", details: { cover: { fileId: id, zoom: 9, x: -1, y: 0.25 } } })?.details.cover).toEqual({ fileId: id, zoom: 3, x: 0, y: 0.25 });
    expect(parseShareInput({ ...base, design: "postcard", details: { cover: { fileId: "../etc" } } })).toBeNull();
    expect(parseShareInput({ ...base, design: "minimal", details: { cover: { fileId: id } } })?.details).toEqual({});
  });

  test("unknown designs and bad colours are refused; design and details change together", () => {
    expect(parseShareInput({ ...base, design: "neon" })).toBeNull();
    expect(parseShareInput({ ...base, color: "red" })).toBeNull();
    expect(parseSharePatch({ details: { count: "4" } })).toBeNull();
    expect(parseSharePatch({ design: "postcard", details: { count: "42 photos" } })).toEqual({ design: "postcard", details: { count: "42 photos" } });
  });

  test("soft colours get dark text", () => {
    expect(isLight("#DCEAFA")).toBe(true);
    expect(isLight("#1C3041")).toBe(false);
    expect(isLight("#3D7BFA")).toBe(false);
  });
});

async function shareFolder(page: Page, name: string) {
  await page.getByRole("button", { name: `More for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Share link and QR…" }).click();
  return page.getByRole("dialog", { name: `Share ${name}` });
}

test.describe("in the app", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  });

  test("pick a design and a colour, fill its words, and the card, the PNG and the visitor's page follow", async ({ page, context }) => {
    const sheet = await shareFolder(page, "Residence");
    const designs = sheet.getByRole("radiogroup", { name: "Card design" });
    await expect(designs.getByRole("radio", { name: "Documents" })).toHaveAttribute("aria-checked", "true");

    // Travel: its own fields, and the card shows them as they are typed.
    await designs.getByRole("radio", { name: "Travel" }).click();
    await sheet.getByLabel("From").fill("dus");
    await expect(sheet.getByLabel("From")).toHaveValue("DUS");
    await sheet.getByLabel("To").fill("LIS");
    await sheet.getByLabel("Trip dates").fill("12 – 18 June 2027");
    await expect(sheet.locator(".scard.d-ticket .tk-route")).toContainText("DUS");
    await expect(sheet.getByText("Add photos to this folder to use one as the cover.")).toBeVisible();

    // Soft colours: the text turns dark.
    await sheet.getByRole("radiogroup", { name: "Card colour" }).getByRole("radio", { name: "Sky" }).click();
    await expect(sheet.locator(".scard")).toHaveClass(/light/);

    // Work has no soft colours: a soft one switches to a strong one.
    await designs.getByRole("radio", { name: "Work" }).click();
    await expect(sheet.getByRole("radio", { name: "Sky" })).toHaveCount(0);
    await expect(sheet.getByRole("radio", { name: "Blue" })).toHaveAttribute("aria-checked", "true");
    await sheet.getByLabel("Your name on the card").fill("Sahid Hossain Mustakim");
    await sheet.getByLabel("Role or field").fill("Researcher · Essen");
    await sheet.getByRole("radio", { name: "Teal" }).click();
    await expect(sheet.locator(".scard.d-work .wk-name")).toHaveText("Sahid Hossain Mustakim");
    await expect(sheet.locator(".scard.d-work .wk-mono")).toHaveText("SH");

    await sheet.getByRole("button", { name: "Create link and QR" }).click();
    await expect(toast(page)).toContainText("Link ready");
    await expect(sheet.getByRole("img", { name: "QR code for Residence" })).toBeVisible();
    const url = await sheet.getByLabel("Share link").inputValue();

    const download = page.waitForEvent("download");
    await sheet.getByRole("button", { name: "Save card" }).click();
    expect((await download).suggestedFilename()).toBe("Residence - Mappe card.png");

    const visitor = await context.newPage();
    await visitor.goto(url);
    await expect(visitor.getByRole("heading", { name: "Residence" })).toBeVisible();
    await expect(visitor.locator("main.pub.pd-work")).toBeVisible();

    // Change the design later: the link stays the same.
    await sheet.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("dialog", { name: "Link settings" }).getByRole("button", { name: "Change design" }).click();
    await page.getByRole("dialog", { name: "Card design" }).getByRole("radio", { name: "Minimal" }).click();
    await page.getByRole("dialog", { name: "Card design" }).getByRole("button", { name: "Save design" }).click();
    await expect(toast(page)).toContainText("Design saved");
    await expect(page.getByRole("dialog").locator(".scard")).toHaveClass(/d-minimal/);
    await expect(page.getByRole("dialog").getByLabel("Share link")).toHaveValue(url);
    await visitor.reload();
    await expect(visitor.locator("main.pub.pd-minimal")).toBeVisible();

    // The list of cards shows each in its own design.
    await page.keyboard.press("Escape");
    await page.locator('.nav a[href="/app?view=shares"]').click();
    await expect(page.locator(".scard.d-minimal").first()).toBeVisible();
  });
});
