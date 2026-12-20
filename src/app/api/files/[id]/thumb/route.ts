import { NextResponse, type NextRequest } from "next/server";
import { fileRow } from "@/lib/server/folders";
import { thumbnail } from "@/lib/server/google";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

/**
 * A preview of the first page or the photo, made by Drive. 404 while Drive is still making it.
 * ?s=1200 gives a large one, for holding a file to look at it.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/files/[id]/thumb">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    const f = await fileRow(user.id, id);
    if (!f) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const t = await thumbnail(user.id, f.drive_id, req.nextUrl.searchParams.get("s") === "1200" ? 1200 : 480);
    if (!t) return new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
    const type = t.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return new NextResponse(null, { status: 404 });
    return new Response(t.body, {
      headers: { "content-type": type, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" },
    });
  } catch (e) {
    return apiError(e);
  }
}
