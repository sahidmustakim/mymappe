import { NextResponse, type NextRequest } from "next/server";
import { UUID, apiError, requireUser } from "@/lib/server/guard";
import { deleteNote, getNote, saveNote } from "@/lib/server/notes";
import { parseNote } from "@/lib/smart/notes";

const NO_STORE = { "cache-control": "no-store" };

/** The text Smart scan read from a file, and its other details. Only the owner gets it. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/files/[id]/note">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    return NextResponse.json({ note: await getNote(user.id, id) }, { headers: NO_STORE });
  } catch (e) {
    return apiError(e);
  }
}

export async function PUT(req: NextRequest, ctx: RouteContext<"/api/files/[id]/note">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const input = parseNote(await req.json().catch(() => null));
  if (!input) return NextResponse.json({ error: "Nothing to save" }, { status: 400 });
  try {
    const note = await saveNote(user.id, id, input);
    if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ note }, { headers: NO_STORE });
  } catch (e) {
    return apiError(e);
  }
}

/** Forget the text: the file itself stays. */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/files/[id]/note">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    await deleteNote(user.id, id);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return apiError(e);
  }
}
