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
const folderName = `E2E ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;

test.beforeAll(async ({ baseURL }) => {
  api = await pwRequest.newContext({ baseURL, storageState: AUTH_FILE, extraHTTPHeaders: { origin: baseURL! } });
  const r = await api.post("/api/folders", { data: { parentId: null, name: folderName, color: "#8b6cf6" } });
  expect(r.status(), "Session expired? Run `npm run test:login` again.").toBe(200);
  folderId = (await r.json()).folder.id;
});

test.afterAll(async () => {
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
  const anon = await pwRequest.newContext({ baseURL });
  expect((await anon.get(`/api/files/${txt.id}/content`)).status()).toBe(401);
  await anon.dispose();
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
