import { expect, test, type Page } from "@playwright/test";
import { toast } from "./helpers";

/** Opens the share sheet for a home-screen folder through its menu. */
async function shareFolder(page: Page, name: string) {
  await page.getByRole("button", { name: `More for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Share link and QR…" }).click();
  return page.getByRole("dialog", { name: `Share ${name}` });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
});

test("a folder link can be frozen with a custom message, unfrozen and turned off", async ({ page, context }) => {
  const sheet = await shareFolder(page, "Residence");
  await sheet.getByRole("button", { name: "Add your name or a note" }).click();
  await sheet.getByLabel("Your name for visitors (optional)").fill("Sahid");
  // The form is one short list: choices open under their row and close once picked.
  await expect(sheet.getByRole("radio", { name: "24 hours" })).toHaveCount(0);
  await sheet.getByRole("button", { name: /Works for/ }).click();
  await sheet.getByRole("radio", { name: "24 hours" }).click();
  await expect(sheet.getByRole("button", { name: /Works for/ })).toContainText("24 hours");
  await sheet.getByRole("button", { name: "Create link and QR" }).click();
  await expect(toast(page)).toContainText("Link ready");
  await expect(sheet.getByRole("img", { name: "QR code for Residence" })).toBeVisible();
  const url = await sheet.getByLabel("Share link").inputValue();
  expect(url).toMatch(/\/s\/[A-Za-z0-9]{12}$/);

  // Visitors see the shared folder while the link is live.
  const visitor = await context.newPage();
  await visitor.goto(url);
  await expect(visitor.getByRole("heading", { name: "Residence" })).toBeVisible();
  await expect(visitor.getByText("Shared by Sahid")).toBeVisible();

  // Freeze with a custom message: visitors see that message and nothing else.
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Freeze", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Freeze link" })).toBeVisible();
  await dialog.getByLabel("Message for visitors").fill("Updating these documents. Back tomorrow!");
  await dialog.getByRole("button", { name: "Freeze link" }).click();
  await expect(toast(page)).toContainText("Link frozen");
  await expect(dialog.locator(".sstate")).toHaveText("Frozen");
  await expect(dialog.locator(".scard .sc-freeze")).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByRole("heading", { name: "Link paused" })).toBeVisible();
  await expect(visitor.getByText("Updating these documents. Back tomorrow!")).toBeVisible();
  await expect(visitor.getByText("Shared by Sahid")).toHaveCount(0);

  // No custom message: the default one, changed from Settings.
  await dialog.getByRole("button", { name: "Settings" }).click();
  await dialog.getByLabel("Message while frozen").fill("");
  await dialog.getByRole("button", { name: "Save message" }).click();
  await expect(toast(page)).toContainText("Message saved");
  await dialog.getByRole("button", { name: "Back" }).click();
  await visitor.reload();
  await expect(visitor.getByText("This link is paused right now. Try again in a few hours.")).toBeVisible();

  // Unfreeze: the same link works again.
  await dialog.getByRole("button", { name: "Unfreeze" }).click();
  await expect(toast(page)).toContainText("Link works again");
  await visitor.reload();
  await expect(visitor.getByRole("heading", { name: "Residence" })).toBeVisible();

  // Turn off for good.
  await dialog.getByRole("button", { name: "Turn off link for good" }).click();
  await dialog.getByRole("button", { name: "Turn off", exact: true }).click();
  await expect(dialog.locator(".sstate")).toHaveText("Turned off");
  await visitor.reload();
  await expect(visitor.getByRole("heading", { name: "Link not available" })).toBeVisible();
});

test("a PIN keeps the link closed until the right PIN is given", async ({ page, context }) => {
  const sheet = await shareFolder(page, "Tax");
  await sheet.getByRole("button", { name: /^PIN/ }).click();
  await sheet.getByLabel("PIN, 6 digits").fill("482193");
  await sheet.getByRole("button", { name: "Create link and QR" }).click();
  const url = await sheet.getByLabel("Share link").inputValue();

  const visitor = await context.newPage();
  await visitor.goto(url);
  const keypad = visitor.getByRole("group", { name: "Keypad" });
  const type = async (digits: string) => {
    for (const d of digits) await keypad.getByRole("button", { name: d, exact: true }).click();
  };
  await expect(visitor.getByText("Sahid locked this with a PIN.")).toHaveCount(0);
  await type("111111");
  await expect(visitor.locator(".perr")).toHaveText("That PIN is not right. Try again.");
  await expect(visitor.locator(".dots6 i.on")).toHaveCount(0);
  // The keyboard works as well as the keypad.
  await visitor.keyboard.type("482193");
  await expect(visitor.locator(".lockcard.open")).toBeVisible();
  await expect(visitor.getByRole("heading", { name: "Tax" })).toBeVisible();
  await expect(visitor.locator(".ptimer .cdown")).toHaveText(/^\dd \d\d:\d\d:\d\d$/);
});

test("the profile card shows your name and links, and the card downloads as a PNG", async ({ page, context }) => {
  // Shares points to the card's new home in Profile.
  await page.locator('.nav a[href="/app?view=shares"]').click();
  await expect(page.locator(".fvt h1")).toHaveText("Shares");
  await page.getByRole("region", { name: "Profile card" }).getByRole("button", { name: "Edit in Profile" }).click();
  await expect(page.locator(".fvt h1")).toHaveText("Public card");
  const editor = page.getByRole("region", { name: "Card details" });
  await editor.getByLabel("Name").fill("Anna Berg");
  await editor.getByLabel("About you").fill("Nurse in Dresden");
  await editor.getByLabel("Link 1 label").fill("LinkedIn");
  await editor.getByLabel("Link 1 address").fill("www.linkedin.com/in/example");
  await editor.getByRole("button", { name: "Save card" }).click();
  await expect(toast(page)).toContainText("Card saved");

  await page.getByRole("button", { name: "Get link and QR" }).click();
  const sheet = page.getByRole("dialog", { name: /^Share / });
  await sheet.getByRole("button", { name: "Create link and QR" }).click();
  const url = await sheet.getByLabel("Share link").inputValue();
  await expect(sheet.locator(".scard")).toContainText("NO EXPIRY");

  const download = page.waitForEvent("download");
  await sheet.getByRole("button", { name: "Save card" }).click();
  expect((await download).suggestedFilename()).toBe("Anna Berg - Mappe card.png");

  const visitor = await context.newPage();
  await visitor.goto(url);
  await expect(visitor.getByRole("heading", { name: "Anna Berg" })).toBeVisible();
  await expect(visitor.getByText("Nurse in Dresden")).toBeVisible();
  // "https://" is added to a link typed without it.
  await expect(visitor.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/example");
  await expect(visitor.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("rel", /noopener/);

  // The new card is listed with its views.
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await page.locator('.nav a[href="/app?view=shares"]').click();
  await expect(page.locator(".sitem")).toHaveCount(1);
});
