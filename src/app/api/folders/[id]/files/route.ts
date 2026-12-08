import { NextResponse, type NextRequest } from "next/server";
import { driveFolderId, recordFile } from "@/lib/server/folders";
import { getFile } from "@/lib/server/google";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

/** Step 2 of an upload: the browser reports the new Drive file; the server checks it with Google before recording it. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/folders/[id]/files">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const b = (await req.json().catch(() => null)) as { driveId?: unknown } | null;
  const driveId = typeof b?.driveId === "string" && /^[\w-]{10,200}$/.test(b.driveId) ? b.driveId : null;
  if (!driveId) return NextResponse.json({ error: "Bad file" }, { status: 400 });

  try {
    const parent = await driveFolderId(user.id, id);
    const f = await getFile(user.id, driveId);
    if (!parent || f.trashed || !f.parents?.includes(parent)) {
      return NextResponse.json({ error: "That file is not in this folder" }, { status: 400 });
    }
    const files = await recordFile(user.id, id, { driveId: f.id, name: f.name, mime: f.mimeType, size: Number(f.size) || 0 });
    return NextResponse.json({ files });
  } catch (e) {
    return apiError(e);
  }
}
