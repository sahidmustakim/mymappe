import { NextResponse, type NextRequest } from "next/server";
import { cleanFileName } from "@/lib/uploads";
import { moveFile, renameFile, setFileTrashed } from "@/lib/server/folders";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

/** Rename a file, move it to another folder, or restore it after "Undo". One change per call. */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/files/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const b = (await req.json().catch(() => null)) as { name?: unknown; folderId?: unknown; restore?: unknown } | null;
  try {
    if (b?.restore === true) {
      const file = await setFileTrashed(user.id, id, false);
      return file ? NextResponse.json({ file }) : NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (b?.name !== undefined) {
      const name = cleanFileName(b.name);
      if (!name) return NextResponse.json({ error: "Give the file a name" }, { status: 400 });
      const file = await renameFile(user.id, id, name);
      return file ? NextResponse.json({ file }) : NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (typeof b?.folderId === "string" && UUID.test(b.folderId)) {
      const file = await moveFile(user.id, id, b.folderId);
      if (file === "no-folder") return NextResponse.json({ error: "That folder no longer exists" }, { status: 404 });
      return file ? NextResponse.json({ file }) : NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  } catch (e) {
    return apiError(e);
  }
}

/** Moves the file to the Drive trash, where it stays recoverable for 30 days. */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/files/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    return (await setFileTrashed(user.id, id, true)) ? new NextResponse(null, { status: 204 }) : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (e) {
    return apiError(e);
  }
}
