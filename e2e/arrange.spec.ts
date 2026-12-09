import { expect, test, type Page } from "@playwright/test";

/** The names of the home folders, in the order they are shown. */
const homeOrder = (page: Page) =>
  page.locator(".tiles > [data-tile]").evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? "").split(",")[0]));

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
});

test("folders are dragged into a new order, moved with Alt+Arrow keys, and the order stays after a reload", async ({ page }) => {
  const before = await homeOrder(page);
  expect(before.length).toBeGreaterThan(3);
  const [first, second, third] = before;

  // Drag the first folder past the third.
  await page.locator(`[data-tile][aria-label^="${third},"]`).first().scrollIntoViewIfNeeded();
  const from = (await page.locator(`[data-tile][aria-label^="${first},"]`).first().boundingBox())!;
  const to = (await page.locator(`[data-tile][aria-label^="${third},"]`).first().boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width * 0.75, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => homeOrder(page)).toEqual([second, third, first, ...before.slice(3)]);
  // A drag never opens the folder.
  await expect(page.locator(".fvt h1")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Your order/ })).toBeVisible();

  // Keyboard: Alt+ArrowLeft moves the focused folder one place back.
  await page.locator(`[data-tile][aria-label^="${first},"]`).first().focus();
  await page.keyboard.press("Alt+ArrowLeft");
  await expect.poll(() => homeOrder(page)).toEqual([second, first, third, ...before.slice(3)]);

  await page.reload();
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  await expect.poll(() => homeOrder(page)).toEqual([second, first, third, ...before.slice(3)]);
});

test("dragging files over Home shows where they will go", async ({ page }) => {
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(["x"], "a.txt", { type: "text/plain" }));
    dt.items.add(new File(["y"], "b.txt", { type: "text/plain" }));
    window.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.locator(".homedrop")).toContainText("Drop to add 2 items");
  await page.evaluate(() => window.dispatchEvent(new DragEvent("dragleave", { bubbles: true, relatedTarget: null })));
  await expect(page.locator(".homedrop")).toHaveCount(0);
});

test("ended share cards can be deleted one by one or all at once, with Undo", async ({ page }) => {
  await page.evaluate(() => {
    const base = { kind: "folder", targetId: null, note: null, color: "#3d7bfa", ownerName: null, allowDownload: false, hasPin: false, pin: null, frozen: false, freezeMessage: null, views: 0 };
    const now = Date.now();
    localStorage.setItem(
      "mappe:demo-shares",
      JSON.stringify([
        { ...base, id: crypto.randomUUID(), slug: "LiveSlug12345678", title: "Visa office", expiresAt: now + 86400000, revoked: false, createdAt: now },
        { ...base, id: crypto.randomUUID(), slug: "OffSlug123456789", title: "Old landlord", expiresAt: now + 86400000, revoked: true, createdAt: now - 1000 },
        { ...base, id: crypto.randomUUID(), slug: "PastSlug12345678", title: "Bank 2025", expiresAt: now - 86400000, revoked: false, createdAt: now - 2000 },
      ]),
    );
  });
  await page.goto("/app?view=shares");
  const ended = page.getByRole("region", { name: "Ended cards" });
  await expect(ended).toContainText("Old landlord");
  await expect(ended).toContainText("Bank 2025");

  await ended.getByRole("button", { name: "Delete Old landlord card" }).click();
  await expect(ended).not.toContainText("Old landlord");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(ended).toContainText("Old landlord");

  await ended.getByRole("button", { name: "Delete all 2" }).click();
  await expect(ended).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Live cards" })).toContainText("Visa office");
});
