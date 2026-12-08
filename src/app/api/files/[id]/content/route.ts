import { NextResponse, type NextRequest } from "next/server";
import { inlineType } from "@/lib/uploads";
import { fileRow } from "@/lib/server/folders";
import { fileMedia } from "@/lib/server/google";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

/** Header value that keeps any file name intact, with a plain fallback for old browsers. */
function disposition(kind: "inline" | "attachment", name: string) {
  const plain = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return `${kind}; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/**
 * Streams a file from the user's Drive through this server. The browser never sees Drive ids or links.
 * ?download=1 saves it instead of opening it. Range requests pass through, so big PDFs start fast.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/files/[id]/content">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    const f = await fileRow(user.id, id);
    if (!f) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const upstream = await fileMedia(user.id, f.drive_id, req.headers.get("range"));
    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json({ error: upstream.status === 404 ? "This file is no longer in your Drive" : "Drive did not send the file" }, { status: upstream.status === 404 ? 404 : 502 });
    }
    // Only known safe types open in the page (text always as plain text). Anything else is downloaded,
    // so a stored file can never run as a web page on this site.
    const inline = f.mime ? inlineType(f.mime) : null;
    const download = req.nextUrl.searchParams.has("download") || !inline;
    const headers = new Headers({
      "content-type": download ? "application/octet-stream" : inline!,
      "content-disposition": disposition(download ? "attachment" : "inline", f.name),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "accept-ranges": "bytes",
    });
    for (const h of ["content-length", "content-range"]) {
      const v = upstream.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (e) {
    return apiError(e);
  }
}
