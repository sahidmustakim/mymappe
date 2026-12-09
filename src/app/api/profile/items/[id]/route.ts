import { NextResponse, type NextRequest } from "next/server";
import { UUID, apiError, requireUser } from "@/lib/server/guard";
import { deleteItem, saveItem } from "@/lib/server/profile";
import { parseItemInput } from "@/lib/profile";

export async function PUT(req: NextRequest, ctx: RouteContext<"/api/profile/items/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const input = parseItemInput(await req.json().catch(() => null));
  if (!input) return NextResponse.json({ error: "Check the details" }, { status: 400 });
  try {
    const item = await saveItem(user.id, input, id);
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ item }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/profile/items/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    return (await deleteItem(user.id, id)) ? new NextResponse(null, { status: 204 }) : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (e) {
    return apiError(e);
  }
}
