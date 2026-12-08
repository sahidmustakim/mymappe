import { NextResponse, type NextRequest } from "next/server";
import { deleteFolder, folderContents, parseFolder, saveFolder } from "@/lib/server/folders";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

/** An open folder: its path, the folders inside it and its files. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/folders/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    const contents = await folderContents(user.id, id);
    if (!contents) return NextResponse.json({ error: "This folder no longer exists" }, { status: 404 });
    return NextResponse.json(contents, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}

/** Create or update a folder. The id comes from the browser so the new tile can animate before the server answers. */
export async function PUT(req: NextRequest, ctx: RouteContext<"/api/folders/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const input = parseFolder(await req.json().catch(() => null));
  if (!input) return NextResponse.json({ error: "Bad folder" }, { status: 400 });
  try {
    const saved = await saveFolder(user.id, id, input);
    if (saved === "taken") return NextResponse.json({ error: "A folder with that name already exists here" }, { status: 409 });
    if (saved === "no-parent") return NextResponse.json({ error: "The folder it belongs in is gone or too deep" }, { status: 404 });
    return NextResponse.json({ folder: saved });
  } catch (e) {
    return apiError(e);
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/folders/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    return (await deleteFolder(user.id, id)) ? new NextResponse(null, { status: 204 }) : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (e) {
    return apiError(e);
  }
}
