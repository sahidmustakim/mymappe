import { readFileSync } from "node:fs";
import { join } from "node:path";
import QRCode from "qrcode";
import { expect, test, type Page } from "@playwright/test";
import { parseQr, looksLike } from "../src/lib/qr/parse";

const OWN = "https://mymappe.vercel.app";

test.describe("what a code is", () => {
  test("only links to this Mappe count as Mappe links; look-alikes are caught", () => {
    expect(parseQr("https://mymappe.vercel.app/s/abcdefghijKLMNOP", OWN)).toMatchObject({ kind: "mappe", slug: "abcdefghijKLMNOP" });
    expect(parseQr("https://mymappe.vercel.app/s/abcdefghijKLMNOP/f/x", OWN)).toMatchObject({ kind: "mappe" });
    // Not a share path: an ordinary link, even on this site.
    expect(parseQr("https://mymappe.vercel.app/app", OWN).kind).toBe("web");

    const fake = parseQr("https://mymappe-login.vercel.app/s/abcdefghijKLMNOP", OWN);
    expect(fake).toMatchObject({ kind: "fake", host: "mymappe-login.vercel.app" });
    if (fake.kind === "fake") expect(fake.host.slice(...fake.mark)).toBe("-login");
    expect(parseQr("https://mymappe.vercel.app.evil.example/x", OWN).kind).toBe("fake");
    expect(parseQr("https://rnymappe.vercel.app/", OWN).kind).toBe("fake");
    expect(parseQr("https://xn--mappe-9ua.example/s/abcdefghijKLMNOP", OWN).kind).toBe("fake");
    expect(looksLike("dresden.de", "mymappe.vercel.app")).toBe(false);

    expect(parseQr("https://www.dresden.de/termin", OWN)).toMatchObject({ kind: "web", host: "dresden.de", secure: true });
    expect(parseQr("http://example.org", OWN)).toMatchObject({ kind: "web", secure: false });
  });

  test("bank transfer, Wi-Fi and text codes", () => {
    const bank = parseQr("BCD\n002\n1\nSCT\nCOBADEFFXXX\nStadtwerke Dresden\nDE89370400440532013000\nEUR48.00\n\n\nKd-Nr 4471902", OWN);
    expect(bank).toMatchObject({ kind: "bank", name: "Stadtwerke Dresden", iban: "DE89370400440532013000", ibanOk: true, reference: "Kd-Nr 4471902" });
    expect(parseQr("BCD\n002\n1\nSCT\n\nX\nDE89370400440532013001\nEUR1", OWN)).toMatchObject({ kind: "bank", ibanOk: false });

    expect(parseQr(String.raw`WIFI:T:WPA;S:Home\;Net;P:pa\;ss;H:true;;`, OWN)).toEqual({ kind: "wifi", ssid: "Home;Net", password: "pa;ss", security: "WPA", hidden: true });
    expect(parseQr("WIFI:S:Cafe;;", OWN)).toMatchObject({ kind: "wifi", security: "None", password: "" });
    expect(parseQr("Room 2.14", OWN)).toEqual({ kind: "text", text: "Room 2.14" });
  });
});

test.describe("the scanner in the app", () => {
  const SLUG = "TestSlug12345678";

  test.beforeEach(async ({ page }) => {
    // A demo share card of this browser, as Shares would make it.
    await page.addInitScript((slug) => {
      if (localStorage.getItem("mappe:demo-shares")) return;
      const share = { id: crypto.randomUUID(), slug, kind: "folder", targetId: null, title: "Residence", note: null, color: "#3d7bfa", ownerName: "Sahid", allowDownload: false, hasPin: true, pin: "123456", expiresAt: Date.now() + 5 * 86400000, frozen: false, freezeMessage: null, revoked: false, views: 0, createdAt: Date.now() };
      localStorage.setItem("mappe:demo-shares", JSON.stringify([share]));
    }, SLUG);
    await page.goto("/app");
    await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  });

  async function scanPicture(page: Page, text: string, opts: QRCode.QRCodeToBufferOptions = { width: 480, margin: 4 }) {
    const scanner = page.getByRole("dialog", { name: "Scan a QR code" });
    if (!(await scanner.isVisible())) await page.getByRole("button", { name: "Scan a QR code" }).click();
    await expect(scanner).toBeVisible();
    const chooser = page.waitForEvent("filechooser");
    await scanner.getByRole("button", { name: /From a photo|Choose a file/ }).click();
    await (await chooser).setFiles({ name: "code.png", mimeType: "image/png", buffer: await QRCode.toBuffer(text, opts) });
    return scanner.getByRole("region", { name: "What the code holds" });
  }

  test("a live link of this Mappe turns green, others red, and nothing is opened by itself", async ({ page, baseURL }) => {
    const pages: string[] = [];
    page.context().on("page", (p) => pages.push(p.url()));

    let sheet = await scanPicture(page, `${baseURL}/s/${SLUG}`);
    await expect(sheet).toContainText("Mappe link, checked");
    await expect(sheet).toContainText("A 6 digit PIN");
    await expect(sheet).toContainText("This is your own link");
    await expect(page.locator(".qs.go")).toBeVisible();
    await sheet.getByRole("button", { name: "Scan another" }).click();

    sheet = await scanPicture(page, `${baseURL}/s/GoneSlug12345678`);
    await expect(sheet).toContainText("This link was turned off");
    await expect(page.locator(".qs.stop")).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Open" })).toHaveCount(0);
    await sheet.getByRole("button", { name: "Scan another" }).click();

    sheet = await scanPicture(page, "https://mappe-login.example.com/s/TestSlug12345678");
    await expect(sheet).toContainText("Not your Mappe");
    // Next to "localhost" nothing matches, so the whole address is marked.
    await expect(sheet.locator("mark")).toHaveText("mappe-login.example.com");
    await expect(sheet.getByRole("button", { name: "Open" })).toHaveCount(0);
    await sheet.getByRole("button", { name: "Scan another" }).click();

    sheet = await scanPicture(page, "WIFI:T:WPA;S:FRITZ!Box 7530 KL;P:sunny-garden-42;;");
    await expect(sheet).toContainText("FRITZ!Box 7530 KL");
    await expect(sheet).not.toContainText("sunny-garden-42");
    await sheet.getByRole("button", { name: "Show password" }).click();
    await expect(sheet).toContainText("sunny-garden-42");

    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Scan a QR code" })).toHaveCount(0);
    expect(pages).toEqual([]);
  });

  test("the + menu opens it too, and a picture with no code says so", async ({ page }) => {
    await page.getByRole("button", { name: "Upload" }).click();
    await page.getByRole("button", { name: /Scan a QR code/ }).last().click();
    const scanner = page.getByRole("dialog", { name: "Scan a QR code" });
    await expect(scanner).toBeVisible();
    const chooser = page.waitForEvent("filechooser");
    await scanner.getByRole("button", { name: /From a photo|Choose a file/ }).click();
    // A plain 1x1 picture.
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    await (await chooser).setFiles({ name: "blank.png", mimeType: "image/png", buffer: png });
    await expect(page.locator('.toast[data-on="true"]')).toContainText("No QR code found");
  });

  test("codes saved from the web read too: see-through background, no border, small", async ({ page }) => {
    const clear = await scanPicture(page, "https://example.com/menu", { width: 300, margin: 0, color: { dark: "#000000ff", light: "#00000000" } });
    await expect(clear).toContainText("example.com");
    await clear.getByRole("button", { name: "Scan another" }).click();
    const tiny = await scanPicture(page, "https://example.com/menu", { width: 110, margin: 0 });
    await expect(tiny).toContainText("example.com");
  });

  test("on a computer: pictures and PDFs first, a code on page 2 of a PDF is found, and a pasted screenshot is read", async ({ page }) => {
    await page.getByRole("button", { name: "Scan a QR code" }).click();
    const scanner = page.getByRole("dialog", { name: "Scan a QR code" });
    await expect(scanner.getByRole("tab", { name: "Picture or PDF" })).toHaveAttribute("aria-selected", "true");
    await expect(scanner).toContainText("Drop a picture or PDF");

    const chooser = page.waitForEvent("filechooser");
    await scanner.getByRole("button", { name: "Choose a file" }).click();
    await (await chooser).setFiles({ name: "contract.pdf", mimeType: "application/pdf", buffer: readFileSync(join(__dirname, "fixtures/qr-two-pages.pdf")) });
    const sheet = scanner.getByRole("region", { name: "What the code holds" });
    await expect(sheet).toContainText("example.com", { timeout: 30_000 });
    await expect(scanner.locator(".qs-src")).toHaveText("contract.pdf · page 2");
    // On a wide screen the result sits beside the picture.
    const box = await sheet.boundingBox();
    expect(box && box.x).toBeGreaterThan(700);
    await sheet.getByRole("button", { name: "Scan another" }).click();

    // Paste goes to the scanner, never into a folder behind it.
    const png = (await QRCode.toBuffer("Hello from the clipboard", { width: 300 })).toString("base64");
    await page.evaluate((b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], "image.png", { type: "image/png" }));
      window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    }, png);
    await expect(sheet).toContainText("Hello from the clipboard");
  });
});
