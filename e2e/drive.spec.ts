import { existsSync } from "node:fs";
import { expect, request as pwRequest, test, type APIRequestContext } from "@playwright/test";
import { AUTH_FILE } from "./paths";
import { barAction, card, files, openTrash, select, toast, trashCard, upload } from "./helpers";

/*
 * Runs against a signed-in Mappe and your real Google Drive.
 * Everything happens inside a new folder named "E2E <time>", which is deleted for good at the end.
 * It never presses Empty Trash, so whatever is already in your Trash stays there.
 */
test.skip(!existsSync(AUTH_FILE), "No saved session: run `npm run test:login` first.");
test.describe.configure({ mode: "serial" });

let api: APIRequestContext;
let folderId = "";
const shareIds: string[] = [];
const folderName = `E2E ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;

test.beforeAll(async ({ baseURL }) => {
  api = await pwRequest.newContext({ baseURL, storageState: AUTH_FILE, extraHTTPHeaders: { origin: baseURL! } });
  const r = await api.post("/api/folders", { data: { parentId: null, name: folderName, color: "#8b6cf6" } });
  expect(r.status(), "Session expired? Run `npm run test:login` again.").toBe(200);
  folderId = (await r.json()).folder.id;
});

test.afterAll(async () => {
  for (const id of shareIds) await api.delete(`/api/shares/${id}?forever=1`);
  if (!folderId) return;
  await api.delete(`/api/folders/${folderId}`);
  await api.post("/api/trash", { data: { action: "delete", items: [{ kind: "folder", id: folderId }] } });
  await api.dispose();
});

const fileIds = async () => {
  const r = await api.get(`/api/folders/${folderId}`);
  return ((await r.json()) as { files: { id: string; name: string }[] }).files;
};

test("uploads land in Drive and preview", async ({ page }) => {
  await page.goto(`/app?f=${folderId}`);
  await expect(page.locator(".fvt h1")).toHaveText(folderName);
  await upload(page, [files.txt(), files.csv(), files.png(), files.docx()]);
  expect((await fileIds()).map((f) => f.name).sort()).toEqual(["contract.docx", "expenses.csv", "notes.txt", "photo.png"]);

  await card(page, "expenses.csv").click();
  await expect(page.locator(".vtable td", { hasText: "Berlin, Mitte" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Close" }).click();
});

test("file content is served safely", async ({ baseURL }) => {
  const list = await fileIds();
  const txt = list.find((f) => f.name === "notes.txt")!;
  const docx = list.find((f) => f.name === "contract.docx")!;

  const t = await api.get(`/api/files/${txt.id}/content`);
  expect(t.status()).toBe(200);
  expect(t.headers()["content-type"]).toContain("text/plain");
  expect(t.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  expect(await t.text()).toContain("Bring passport");

  const d = await api.get(`/api/files/${docx.id}/content`);
  expect(d.headers()["content-type"]).toContain("application/octet-stream");
  expect(d.headers()["content-disposition"]).toContain("attachment");

  // Without the session cookie there is nothing to see.
  // An empty storage state on purpose: the runner would otherwise hand this context the saved session.
  const anon = await pwRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  expect((await anon.get(`/api/files/${txt.id}/content`)).status()).toBe(401);
  await anon.dispose();
});

test("shared links: visitors, freeze message, PIN, download off, turn off", async ({ baseURL }) => {
  const list = await fileIds();
  const txt = list.find((f) => f.name === "notes.txt")!;
  const docx = list.find((f) => f.name === "contract.docx")!;
  const make = async (data: object) => {
    const r = await api.post("/api/shares", { data });
    expect(r.status()).toBe(200);
    const share = (await r.json()).share as { id: string; slug: string };
    shareIds.push(share.id);
    return share;
  };
  const base = { kind: "folder", targetId: folderId, title: "E2E share", note: null, color: "#8b6cf6", ownerName: "Tester", allowDownload: false, pin: null, expiresIn: "1h" };
  const share = await make(base);
  // A visitor has no Mappe session at all.
  const visitor = await pwRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] } });

  const page = await visitor.get(`/s/${share.slug}`);
  expect(page.headers()["x-robots-tag"]).toContain("noindex");
  const html = await page.text();
  expect(html).toContain("notes.txt");

  // Viewing inline works; downloading is off; files outside the share are refused.
  const inline = await visitor.get(`/s/${share.slug}/f/${txt.id}`);
  expect(inline.status()).toBe(200);
  expect(await inline.text()).toContain("Bring passport");
  expect((await visitor.get(`/s/${share.slug}/f/${txt.id}?download=1`)).status()).toBe(403);
  expect((await visitor.get(`/s/${share.slug}/f/${docx.id}`)).status()).toBe(403);
  expect((await visitor.get(`/s/${share.slug}/f/00000000-0000-4000-8000-000000000000`)).status()).toBe(404);

  // Freeze with a custom message.
  await api.patch(`/api/shares/${share.id}`, { data: { frozen: true, freezeMessage: "Back tomorrow!" } });
  const frozen = await (await visitor.get(`/s/${share.slug}`)).text();
  expect(frozen).toContain("Back tomorrow!");
  expect(frozen).not.toContain("notes.txt");
  expect((await visitor.get(`/s/${share.slug}/f/${txt.id}`)).status()).toBe(423);
  await api.patch(`/api/shares/${share.id}`, { data: { frozen: false } });
  expect(await (await visitor.get(`/s/${share.slug}`)).text()).toContain("notes.txt");

  // A PIN: closed until the right one, then a cookie for this link only.
  const locked = await make({ ...base, kind: "file", targetId: txt.id, pin: "482193" });
  expect(await (await visitor.get(`/s/${locked.slug}`)).text()).toContain("Tester locked this with a PIN.");
  expect((await visitor.get(`/s/${locked.slug}/f/${txt.id}`)).status()).toBe(401);
  const unlock = (pin: string) => visitor.post(`/s/${locked.slug}/unlock`, { form: { pin }, headers: { origin: baseURL! }, maxRedirects: 0 });
  expect((await unlock("111111")).headers().location).toContain("pin=wrong");
  expect((await unlock("482193")).status()).toBe(303);
  expect((await visitor.get(`/s/${locked.slug}/f/${txt.id}`)).status()).toBe(200);

  // Turned off: gone for everyone.
  await api.delete(`/api/shares/${share.id}`);
  expect(await (await visitor.get(`/s/${share.slug}`)).text()).toContain("Link not available");
  await visitor.dispose();
});

test("profile: encrypted items, reveal only for you, contact buttons never print the number", async ({ baseURL }) => {
  const before = (await (await api.get("/api/profile")).json()).profile;
  const made: string[] = [];
  const add = async (data: object) => {
    const r = await api.post("/api/profile/items", { data });
    expect(r.status()).toBe(201);
    const text = await r.text();
    const item = JSON.parse(text).item as { id: string; secret: string };
    made.push(item.id);
    return { item, text };
  };
  const visitor = await pwRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  try {
    // The number comes back masked, and only the eye (POST, same site) shows it.
    const { item, text } = await add({ section: "ids", fields: { type: "Passport", country: "BD" }, secret: "E2E0000047", expires: "2031-03-03", remind: true, fileId: null });
    expect(item.secret).toBe("E2E••••••7");
    expect(text).not.toContain("E2E0000047");
    expect(await (await api.get("/api/profile/items")).text()).not.toContain("E2E0000047");
    expect((await (await api.post(`/api/profile/items/${item.id}/reveal`)).json()).secret).toBe("E2E0000047");
    expect((await visitor.get("/api/profile/items")).status()).toBe(401);
    expect((await visitor.post(`/api/profile/items/${item.id}/reveal`, { headers: { origin: baseURL! } })).status()).toBe(401);
    // Bad input is refused.
    expect((await api.post("/api/profile/items", { data: { section: "phones", fields: { country: "DE", number: "12" } } })).status()).toBe(400);
    expect((await api.post("/api/profile/items", { data: { section: "ids", fields: { type: "Spaceship" } } })).status()).toBe(400);

    // A WhatsApp number on the profile card: the button goes through the server, the page never has the number.
    await add({ section: "phones", fields: { country: "DE", number: "15199990047", label: "Mobile", whatsapp: "yes" }, expires: null, remind: false, fileId: null });
    await api.put("/api/profile", { data: { ...before, name: "E2E Tester", show: { headline: true, whatsapp: true, email: false, links: true } } });
    const r = await api.post("/api/shares", { data: { kind: "profile", targetId: null, title: "E2E card", note: null, color: "#3D7BFA", ownerName: null, allowDownload: false, pin: null, expiresIn: "1h" } });
    const card = (await r.json()).share as { id: string; slug: string };
    shareIds.push(card.id);
    const html = await (await visitor.get(`/s/${card.slug}`)).text();
    expect(html).toContain("Message on WhatsApp");
    expect(html).not.toContain("15199990047");
    const go = await visitor.get(`/s/${card.slug}/contact/whatsapp`, { maxRedirects: 0 });
    expect(go.status()).toBe(303);
    expect(go.headers().location).toMatch(/^https:\/\/wa\.me\/\d+$/);
    expect((await visitor.get(`/s/${card.slug}/contact/email`, { maxRedirects: 0 })).status()).toBe(404);
  } finally {
    for (const id of made) await api.delete(`/api/profile/items/${id}`);
    await api.put("/api/profile", { data: before });
    await visitor.dispose();
  }
});

test("smart scan notes: sealed per file, searchable only by you, forgotten on request", async ({ baseURL }) => {
  const file = (await fileIds())[0];
  const word = `zebra${Date.now().toString(36)}`;
  const note = { title: "Passport", text: `PASSPORT\nPlace of birth ${word}`, rest: [{ label: "Place of birth", value: word }] };

  expect((await api.get(`/api/files/${file.id}/note`)).status()).toBe(200);
  expect((await api.put(`/api/files/${file.id}/note`, { data: {} })).status()).toBe(400);
  expect((await api.put(`/api/files/00000000-0000-4000-8000-000000000000/note`, { data: note })).status()).toBe(404);
  const put = await api.put(`/api/files/${file.id}/note`, { data: note });
  expect(put.status()).toBe(200);
  expect(put.headers()["cache-control"]).toContain("no-store");
  const got = (await (await api.get(`/api/files/${file.id}/note`)).json()) as { note: { text: string } | null };
  expect(got.note?.text).toContain(word);

  // Found by a word inside the file, with its folder.
  const found = (await (await api.get(`/api/search?q=${word}`)).json()) as { files: { id: string; folder: string; snippet: string }[] };
  expect(found.files.map((f) => f.id)).toEqual([file.id]);
  expect(found.files[0].folder).toBe(folderName);
  expect(found.files[0].snippet).toContain(word);
  expect(((await (await api.get("/api/search?q=a")).json()) as { files: unknown[] }).files).toEqual([]);

  // Nobody else can read or search it.
  // An empty session: otherwise the context takes the saved sign-in from the test config.
  const stranger = await pwRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] }, extraHTTPHeaders: { origin: baseURL! } });
  expect((await stranger.get(`/api/files/${file.id}/note`)).status()).toBe(401);
  expect((await stranger.get(`/api/search?q=${word}`)).status()).toBe(401);
  await stranger.dispose();

  expect((await api.delete(`/api/files/${file.id}/note`)).status()).toBe(204);
  expect(((await (await api.get(`/api/files/${file.id}/note`)).json()) as { note: unknown }).note).toBeNull();
  expect(((await (await api.get(`/api/search?q=${word}`)).json()) as { files: unknown[] }).files).toEqual([]);
});

test("qr scanner check: live links say only what their page shows, turned off ones say nothing", async ({ baseURL }) => {
  const r = await api.post("/api/shares", {
    data: { kind: "folder", targetId: folderId, title: "E2E scan", note: null, color: "#3d7bfa", ownerName: "Tester", allowDownload: true, pin: "246810", expiresIn: "1h" },
  });
  expect(r.status()).toBe(200);
  const share = (await r.json()).share as { id: string; slug: string };
  shareIds.push(share.id);
  type Check = { state: string; own?: boolean; title?: string; hasPin?: boolean; allowDownload?: boolean | null };
  const check = async (ctx: APIRequestContext, slug: string) => {
    const res = await ctx.get(`/api/shares/check?slug=${slug}`);
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toContain("no-store");
    return ((await res.json()) as { check: Check }).check;
  };

  // The owner sees it is theirs.
  expect(await check(api, share.slug)).toMatchObject({ state: "active", own: true, title: "E2E scan", hasPin: true, allowDownload: true });
  // A stranger learns what the PIN page shows, not whether downloads are on.
  const stranger = await pwRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  expect(await check(stranger, share.slug)).toMatchObject({ state: "active", own: false, hasPin: true, allowDownload: null });
  expect(await check(stranger, "NoSuchSlug1234567890")).toEqual({ state: "off" });
  expect(await check(stranger, "bad slug!")).toEqual({ state: "off" });

  // Turned off: nothing about it is told.
  expect((await api.delete(`/api/shares/${share.id}`)).status()).toBeLessThan(300);
  expect(await check(stranger, share.slug)).toEqual({ state: "off" });
  await stranger.dispose();
});

test("trash, restore and delete for good", async ({ page }) => {
  await page.goto(`/app?f=${folderId}`);
  await select(page, ["notes.txt", "photo.png"]);
  await barAction(page, "Trash");
  await expect(toast(page)).toContainText("2 files moved to Trash");
  await expect(page.locator(".fgrid .fcard")).toHaveCount(2);

  await openTrash(page);
  await expect(trashCard(page, "notes.txt")).toContainText(`From ${folderName}`);

  await trashCard(page, "notes.txt").click();
  await barAction(page, "Restore");
  await expect(trashCard(page, "notes.txt")).toHaveCount(0);
  // The card leaves at once; wait for Drive too, or the later "Restored" note hides the next one.
  await expect(toast(page)).toContainText("Restored");

  const photo = trashCard(page, "photo.png").filter({ hasText: folderName });
  await photo.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete for good" }).click();
  await page.locator(".confirm").getByRole("button", { name: "Delete for good" }).click();
  await expect(toast(page)).toContainText("Deleted for good");

  // The server agrees: the photo is gone everywhere, the note is back in the folder.
  const trash = (await (await api.get("/api/trash")).json()) as { items: { name: string; from: string }[] };
  expect(trash.items.filter((i) => i.from === folderName)).toEqual([]);
  expect((await fileIds()).map((f) => f.name).sort()).toEqual(["contract.docx", "expenses.csv", "notes.txt"]);
});

test("delete for good refuses items that are not in the Trash", async () => {
  const live = (await fileIds())[0];
  const r = await api.post("/api/trash", { data: { action: "delete", items: [{ kind: "file", id: live.id }] } });
  expect(r.status()).toBeLessThan(500);
  expect((await fileIds()).map((f) => f.id)).toContain(live.id);
});
