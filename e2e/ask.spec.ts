import { expect, test } from "@playwright/test";
import { mask } from "../src/lib/ask/mask";
import { findPassages, languageOf, termsOf } from "../src/lib/ask/find";
import { isProfileQuestion, profileAnswer } from "../src/lib/ask/local";
import { dateChecked, parseHistory, quoted } from "../src/lib/ask/check";
import type { ProfileItem } from "../src/lib/profile";

const item = (id: string, type: string, expires: string | null, remind = false): ProfileItem => ({
  id,
  section: "ids",
  fields: { type },
  secret: "••••1234",
  hasSecret: true,
  expires,
  remind,
  file: null,
  updatedAt: 0,
});

test.describe("Ask Mappe, without a browser", () => {
  test("numbers that identify a person are masked, dates and amounts stay", () => {
    const out = mask(
      [
        "Zahlen Sie 1.234,56 € bis zum 14.02.2027",
        "IBAN: DE89 3704 0044 0532 0130 00",
        "Steuernummer 203/123/45678",
        "Identifikationsnummer 12 345 678 911",
        "Versichertennummer A100000003",
        "Passport C01X00T47, PLZ 01069",
        "P<BGDHOSSAIN<<SAHID<<<<<<<<<<<<<<<<<<<<<<<<<",
      ].join("\n"),
    );
    expect(out).toContain("1.234,56 €");
    expect(out).toContain("14.02.2027");
    expect(out).toContain("01069");
    for (const secret of ["DE89", "0532 0130", "203/123", "345 678", "A100000003", "C01X00T47", "HOSSAIN"]) expect(out).not.toContain(secret);
    expect(out).toContain("[IBAN hidden]");
    expect(out).toContain("[ID lines hidden]");
  });

  test("online-banking logins are hidden, the BIC and bank name stay", () => {
    const out = mask(["Deutsche Bank ID QWERTZUI", "Kundennummer: 123456789012", "Login-ID abc12", "BIC DEUTDEDBESS", "Ihre Deutsche Bank Card"].join("\n"));
    for (const secret of ["QWERTZUI", "123456789012", "abc12"]) expect(out).not.toContain(secret);
    expect(out).toContain("Deutsche Bank ID [login hidden]");
    expect(out).toContain("BIC DEUTDEDBESS");
    expect(out).toContain("Ihre Deutsche Bank Card");
  });

  test("the Finder ranks the file that answers, and names count", () => {
    const docs = [
      { id: "1", name: "Mietvertrag.pdf", folder: "Home", text: "Der Mietvertrag endet am 31.03.2028. Kündigungsfrist drei Monate." },
      { id: "2", name: "Payslip.pdf", folder: "Work", text: "Gehalt Oktober 3.100,00 €" },
      { id: "3", name: "Empty.pdf", folder: "Misc", text: "" },
    ];
    const found = findPassages(docs, termsOf("When does my Mietvertrag end?"));
    expect(found.map((p) => p.doc.id)).toEqual(["1"]);
    expect(termsOf("What is the the and")).toEqual([]);
  });

  test("answers come in the language of the question, not of the documents", () => {
    expect(languageOf("Which documents do I have about my residence or visa?")).toBe("English");
    expect(languageOf("When does my Aufenthaltstitel expire?")).toBe("English");
    expect(languageOf("Wann läuft mein Aufenthaltstitel ab?")).toBe("German");
    expect(languageOf("Was muss ich bis zum Termin mitbringen")).toBe("German");
    expect(languageOf("Finanzamt")).toBe("English");
  });

  test("expiry questions are answered from the Profile alone", () => {
    const today = new Date(2026, 11, 10).getTime();
    expect(isProfileQuestion("What expires this year?")).toBe(true);
    expect(isProfileQuestion("What do I need to renew my residence permit?")).toBe(false);
    const a = profileAnswer("What expires this year?", [item("a", "Residence permit", "2027-02-14"), item("b", "Passport", "2031-01-01"), item("c", "Driving licence", "2027-06-01", true)], today)!;
    expect(a.text).toContain("Residence permit");
    expect(a.text).toContain("Driving licence");
    expect(a.text).not.toContain("Passport");
    expect(a.sources.map((s) => s.id)).toEqual(["a", "c"]);
    // A reminder is offered for the one without one, 30 days before.
    expect(a.action).toMatchObject({ kind: "reminder", date: "2027-01-15" });
    expect(profileAnswer("What expires?", [], today)!.text).toContain("No expiry dates");
    // German: "what must I do" goes to the Reader; a plain expiry question is answered here, in German.
    expect(isProfileQuestion("Wann läuft mein Reisepass ab und was muss ich tun?")).toBe(false);
    expect(isProfileQuestion("Muss ich meinen Aufenthaltstitel verlängern, wenn er abläuft?")).toBe(false);
    const de = profileAnswer("Was läuft dieses Jahr ab?", [item("a", "Residence permit", "2027-02-14")], today)!;
    expect(de.text).toContain("In den nächsten 12 Monaten läuft 1 Sache ab:");
    expect(de.text).toContain("14. Februar 2027, in 2 Monaten, keine Erinnerung");
    expect(de.action?.title).toContain("läuft am 14. Februar 2027 ab");
  });

  test("dates and amounts only count as checked when the letter says them", () => {
    const letter = "Bitte zahlen Sie 245,00 EUR bis zum 14. Februar 2027.";
    expect(quoted(letter, "245,00 EUR")).toBe(true);
    expect(quoted(letter, "254,00 EUR")).toBe(false);
    expect(dateChecked(letter, "14. Februar 2027", "2027-02-14")).toBe(true);
    expect(dateChecked(letter, "14. Februar 2027", "2027-02-15")).toBe(false);
    expect(parseHistory([{ q: "a", a: "b" }, { q: 1 }, "x"])).toEqual([{ q: "a", a: "b" }]);
  });
});

test.describe("Ask Mappe in the demo", () => {
  test("a Profile question is answered without AI, and a reminder waits for a tap", async ({ page }) => {
    await page.addInitScript(() => {
      if (localStorage.getItem("mappe:demo-profile-items")) return;
      const d = new Date(Date.now() + 60 * 86_400_000);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      localStorage.setItem(
        "mappe:demo-profile-items",
        JSON.stringify([{ id: "p1", section: "ids", fields: { type: "Residence permit" }, expires: iso, remind: false, fileId: null, updatedAt: 0 }]),
      );
    });
    await page.goto("/app");
    await page.getByRole("button", { name: "Ask Mappe" }).click();
    const panel = page.getByRole("dialog", { name: "Ask Mappe" });
    await expect(panel.getByText("DEMO · NO AI")).toBeVisible();
    await panel.getByRole("button", { name: "What expires this year?" }).click();
    await expect(panel.locator(".ask-rich")).toContainText("Residence permit");
    await expect(panel.getByText("Answered from your Profile only. Nothing was sent to an AI.")).toBeVisible();
    await expect(panel.getByRole("list", { name: "Sources" })).toContainText("PROFILE");

    // Nothing is added until the tap.
    await panel.getByRole("button", { name: "Add reminder" }).click();
    await expect(panel.getByText(/Reminder added/)).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mappe:demo-reminders") ?? "[]").length)).toBe(1);

    // A source opens the Profile.
    await panel.getByRole("list", { name: "Sources" }).getByRole("button").first().click();
    await expect(page).toHaveURL(/view=profile/);
  });

  test("What the AI sees, and switching Ask Mappe off", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("button", { name: "Ask Mappe" }).click();
    await page.getByRole("button", { name: "What the AI sees" }).click();
    const sheet = page.getByRole("dialog", { name: "What the AI sees" });
    await expect(sheet.getByText("Never sent")).toBeVisible();
    await expect(sheet.getByText("BUILT IN")).toBeVisible();
    await sheet.locator("label.switch", { hasText: "Ask Mappe" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Ask Mappe" })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("button", { name: "Ask Mappe" })).toHaveCount(0);
  });

  test("a question about files points to matching files", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("button", { name: "Ask Mappe" }).click();
    const panel = page.getByRole("dialog", { name: "Ask Mappe" });
    await panel.getByRole("textbox", { name: "Ask about your documents" }).fill("Where is my rental contract?");
    await panel.getByRole("button", { name: "Send" }).click();
    await expect(panel.locator(".ask-rich")).toContainText("The demo has no AI");
    await expect(panel.locator(".ask-steps")).toContainText("Finder");
  });
});
