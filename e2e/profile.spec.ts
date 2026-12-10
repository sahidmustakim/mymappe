import { expect, test, type Page } from "@playwright/test";
import { toast } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  await page.locator('.nav a[href="/app?view=profile"]').click();
  await expect(page.getByText("0 of 6 filled")).toBeVisible();
});

// A local calendar date, as the date field and the app count days (UTC would be a day off around midnight).
const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

async function openSection(page: Page, name: string) {
  await page.locator(".pf-tile", { hasText: name }).click();
  await expect(page.locator(".fvt h1")).toHaveText(name);
}

test("IDs: numbers stay hidden until the eye, and a permit that expires soon shows on Home", async ({ page }) => {
  await openSection(page, "IDs");
  await page.getByRole("button", { name: "Add an ID" }).first().click();
  const sheet = page.getByRole("dialog", { name: "Add an ID" });
  await sheet.getByLabel("Document").selectOption("Residence permit");
  await sheet.getByLabel("Country (optional)").selectOption("DE");
  await sheet.getByLabel("Detail (optional)").fill("Blue Card");
  await sheet.getByLabel("Number", { exact: true }).fill("C01X00T47");
  // Mappe's own calendar: it opens on today; the keyboard moves 5 weeks and 5 days.
  await sheet.getByRole("button", { name: /^Expires: no date/ }).click();
  const cal = page.getByRole("dialog", { name: "Choose Expires" });
  await expect(cal.locator("[data-cursor]")).toBeFocused();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(cal).toHaveCount(0);
  const [y, m, d] = inDays(40).split("-").map(Number);
  await expect(sheet.getByRole("button", { name: /^Expires: / })).toHaveAccessibleName(`Expires: ${d} ${new Date(y, m - 1, 1).toLocaleString("en-GB", { month: "long" })} ${y}`);
  await expect(sheet.getByLabel("Remind me before it expires")).toBeChecked();
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(toast(page)).toContainText("ID added");

  const card = page.locator(".pf-idc", { hasText: "Residence permit" });
  await expect(card.locator(".pf-digits")).toHaveText("C01•••••7");
  await expect(card.locator(".pf-chip")).toHaveText("in 40 days");
  await card.getByRole("button", { name: "Show Number" }).click();
  await expect(card.locator(".pf-digits")).toHaveText("C01X00T47");
  await card.getByRole("button", { name: "Hide Number" }).click();
  await expect(card.locator(".pf-digits")).toHaveText("C01•••••7");

  // Editing without typing a new number keeps the old one.
  await card.getByRole("button", { name: "Edit Residence permit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Residence permit" });
  await edit.getByLabel("Detail (optional)").fill("EU Blue Card");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(toast(page)).toContainText("Saved");
  await card.getByRole("button", { name: "Show Number" }).click();
  await expect(card.locator(".pf-digits")).toHaveText("C01X00T47");

  // The reminder shows on Profile and on Home, and leads back here.
  await page.getByRole("button", { name: "Back to Profile" }).click();
  await expect(page.locator(".pf-due")).toContainText("Residence permit expires soon");
  await expect(page.getByText("1 of 6 filled")).toBeVisible();
  await page.locator('.nav a[href="/app"]').click();
  await page.locator(".pf-due.home").click();
  await expect(page.locator(".fvt h1")).toHaveText("IDs");
});

test("phones: any country, the first 0 is dropped, and one main number", async ({ page }) => {
  await openSection(page, "Phones");
  await page.getByRole("button", { name: "Add a number" }).first().click();
  let sheet = page.getByRole("dialog", { name: "Add a number" });
  await expect(sheet.getByRole("radio", { name: "Germany" })).toBeChecked();
  await sheet.getByLabel("Number", { exact: true }).fill("12");
  await expect(sheet.getByText("That number looks too short or too long.")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Save" })).toBeDisabled();
  await sheet.getByLabel("Number", { exact: true }).fill("0151 2345 6789");
  await sheet.getByText("On WhatsApp").click();
  await sheet.getByText("Main number", { exact: true }).click();
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".pf-row").first()).toContainText("+49 151 2345 6789");

  await page.getByRole("button", { name: "Add a number" }).first().click();
  sheet = page.getByRole("dialog", { name: "Add a number" });
  await sheet.getByLabel("All countries").selectOption("AT");
  await expect(sheet.getByRole("radio", { name: "Austria" })).toBeChecked();
  await sheet.getByLabel("Number", { exact: true }).fill("664 123 4567");
  await sheet.getByText("Main number", { exact: true }).click();
  await sheet.getByRole("button", { name: "Save" }).click();

  // Only the newest main number keeps the Main tag.
  await expect(page.locator(".pf-row")).toHaveCount(2);
  await expect(page.locator(".pf-row", { hasText: "+43" }).locator(".pf-tags .dark")).toHaveText("Main");
  await expect(page.locator(".pf-row", { hasText: "+49" }).locator(".pf-tags .dark")).toHaveCount(0);
});

test("the public card only offers WhatsApp once a number has it, and visitors get the button", async ({ page, context }) => {
  await page.getByRole("button", { name: "Choose what shows" }).click();
  const wa = page.getByRole("checkbox", { name: /WhatsApp/ });
  await expect(wa).toBeDisabled();
  await expect(page.getByText("Mark a number as WhatsApp under Phones first")).toBeVisible();

  await page.getByRole("button", { name: "Back to Profile" }).click();
  await openSection(page, "Phones");
  await page.getByRole("button", { name: "Add a number" }).first().click();
  const sheet = page.getByRole("dialog", { name: "Add a number" });
  await sheet.getByRole("radio", { name: "Bangladesh" }).click();
  await sheet.getByLabel("Number", { exact: true }).fill("01712345678");
  await sheet.getByText("On WhatsApp").click();
  await sheet.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Back to Profile" }).click();

  await page.getByRole("button", { name: "Choose what shows" }).click();
  await expect(page.getByText("+880 •••• 5678. Not printed on the card")).toBeVisible();
  await page.getByText("WhatsApp", { exact: true }).click();
  await page.getByRole("region", { name: "Card details" }).getByLabel("Name").fill("Anna Berg");
  await page.getByRole("button", { name: "Save card" }).click();
  await expect(toast(page)).toContainText("Card saved");
  await expect(page.getByRole("region", { name: "Preview" })).toContainText("Message on WhatsApp");

  await page.getByRole("button", { name: "Get link and QR" }).click();
  const share = page.getByRole("dialog", { name: /^Share / });
  await share.getByRole("button", { name: "Create link and QR" }).click();
  const url = await share.getByLabel("Share link").inputValue();
  const visitor = await context.newPage();
  await visitor.goto(url);
  await expect(visitor.getByRole("heading", { name: "Anna Berg" })).toBeVisible();
  await expect(visitor.getByRole("link", { name: "Message on WhatsApp" })).toHaveAttribute("href", "https://wa.me/8801712345678");
});
