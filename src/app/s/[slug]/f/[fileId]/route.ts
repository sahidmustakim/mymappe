import { NextResponse, type NextRequest } from "next/server";
import { isConfigured } from "@/lib/server/config";
import { fileMedia } from "@/lib/server/google";
import { fileInShare, findPublic, isUnlocked, unlockCookie } from "@/lib/server/shares";
import { inlineType } from "@/lib/uploads";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function disposition(kind: "inline" | "attachment", name: string) {
  const plain = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return `${kind}; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/**
 * Streams one shared file to a visitor. Every request checks the link again: not frozen, not expired,
 * not turned off, PIN given, and the file really is inside what was shared. Download only when allowed.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/s/[slug]/f/[fileId]">) {
  const { slug, fileId } = await ctx.params;
  const none = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });
  if (!isConfigured() || !UUID.test(fileId)) return none(404, "Not found");
  const found = await findPublic(slug);
  if (!found || found.state !== "active") return none(found?.state === "frozen" ? 423 : 404, found?.state === "frozen" ? "This link is paused" : "Not found");
  if (!(await isUnlocked(found.row, req.cookies.get(unlockCookie(found.row))?.value))) return none(401, "PIN needed");
  const f = await fileInShare(found.row, fileId);
  if (!f) return none(404, "Not found");

  const inline = inlineType(f.mime);
  const wantsDownload = req.nextUrl.searchParams.has("download") || !inline;
  if (wantsDownload && !found.share.allowDownload) return none(403, "Downloading is turned off for this link");

  const upstream = await fileMedia(found.row.user_id, f.driveId, req.headers.get("range"));
  if (!upstream.ok && upstream.status !== 206) return none(upstream.status === 404 ? 404 : 502, "The file could not be loaded");
  const headers = new Headers({
    "content-type": wantsDownload ? "application/octet-stream" : inline!,
    "content-disposition": disposition(wantsDownload ? "attachment" : "inline", f.name),
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
    "x-robots-tag": "noindex, nofollow",
    "accept-ranges": "bytes",
  });
  for (const h of ["content-length", "content-range"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
