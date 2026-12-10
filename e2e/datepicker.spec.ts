import { expect, test } from "@playwright/test";
import { addDays, addMonths, daysIn, parseIso, toIso } from "../src/lib/datepick";

test.describe("dates", () => {
  test("months keep the day inside the month, and days roll over", () => {
    expect(addMonths({ y: 2027, m: 0, d: 31 }, 1)).toEqual({ y: 2027, m: 1, d: 28 });
    expect(addMonths({ y: 2026, m: 11, d: 10 }, 120)).toEqual({ y: 2036, m: 11, d: 10 });
    expect(addMonths({ y: 2026, m: 0, d: 15 }, -1)).toEqual({ y: 2025, m: 11, d: 15 });
    expect(addDays({ y: 2026, m: 11, d: 31 }, 1)).toEqual({ y: 2027, m: 0, d: 1 });
    expect(daysIn(2028, 1)).toBe(29);
    expect(toIso(parseIso("2031-03-03")!)).toBe("2031-03-03");
    expect(parseIso("3.3.2031")).toBeNull();
  });
});

test.describe("Mappe's own date picker", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/app");
    await page.locator('.nav a[href="/app?view=profile"]').click();
    await page.locator(".pf-tile", { hasText: "IDs" }).click();
    await page.getByRole("button", { name: "Add an ID" }).first().click();
  });

  test("quick years, zooming out to months and years, clear, and Escape closes only the calendar", async ({ page }) => {
    const sheet = page.getByRole("dialog", { name: "Add an ID" });
    const field = sheet.getByRole("button", { name: /^Expires: / });
    await field.click();
    const cal = page.getByRole("dialog", { name: "Choose Expires" });
    await cal.getByRole("button", { name: "+10 years" }).click();
    await expect(cal).toHaveCount(0);
    const t = new Date();
    await expect(field).toHaveAccessibleName(new RegExp(`${t.getFullYear() + 10}$`));

    // Title → months → years, then pick 14 Feb 2030.
    await field.click();
    await cal.getByRole("button", { name: "Choose month", exact: true }).click();
    await cal.getByRole("button", { name: "Choose year", exact: true }).click();
    await cal.getByRole("button", { name: "2030", exact: true }).click();
    await cal.getByRole("button", { name: "Feb", exact: true }).click();
    await cal.getByRole("gridcell", { name: /^Thursday,? 14 February 2030$/ }).click();
    await expect(field).toHaveAccessibleName("Expires: 14 February 2030");

    await field.click();
    await page.keyboard.press("Escape");
    await expect(cal).toHaveCount(0);
    await expect(sheet).toBeVisible();

    await sheet.getByRole("button", { name: "Clear Expires" }).click();
    await expect(field).toHaveAccessibleName("Expires: no date");
  });

  test("every look can be chosen under Account, and the Wheel picks as it turns", async ({ page }) => {
    await page.keyboard.press("Escape");
    await page.locator(".av").first().click();
    await page.getByRole("button", { name: /Date picker/ }).click();
    const sheet = page.getByRole("dialog", { name: "Date picker" });
    await expect(sheet.getByRole("radio")).toHaveCount(6);
    await sheet.getByRole("radio", { name: /Wheel/ }).click();
    await expect(sheet.getByRole("radio", { name: /Wheel/ })).toHaveAttribute("aria-checked", "true");
    expect(await page.evaluate(() => localStorage.getItem("mappe:date-picker"))).toBe("wheel");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Add an ID" }).first().click();
    const form = page.getByRole("dialog", { name: "Add an ID" });
    await form.getByRole("button", { name: /^Expires: / }).click();
    const cal = page.getByRole("dialog", { name: "Choose Expires" });
    await expect(cal.locator(".dp-wheel")).toBeVisible();
    await cal.getByRole("listbox", { name: "Year" }).getByRole("option", { name: "2035" }).click();
    await cal.getByRole("listbox", { name: "Month" }).getByRole("option", { name: "July" }).click();
    await cal.getByRole("listbox", { name: "Day" }).getByRole("option", { name: "4", exact: true }).click();
    await cal.getByRole("button", { name: "Done" }).click();
    await expect(form.getByRole("button", { name: /^Expires: / })).toHaveAccessibleName("Expires: 4 July 2035");
  });
});
