import { NextResponse, type NextRequest } from "next/server";
import { fileRow } from "@/lib/server/folders";
import { webLink } from "@/lib/server/google";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

/** Opens the file in Google Drive, for comments, sharing or other apps. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/files/[id]/drive">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    const f = await fileRow(user.id, id);
    const link = f && (await webLink(user.id, f.drive_id));
    if (!link || !link.startsWith("https://drive.google.com/")) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.redirect(link, 302);
  } catch (e) {
    return apiError(e);
  }
}
