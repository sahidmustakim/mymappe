import { NextResponse, type NextRequest } from "next/server";
import { UUID, apiError, requireUser } from "@/lib/server/guard";
import { revealItem } from "@/lib/server/profile";

/** The full number behind the eye. POST, so it is never cached or prefetched, and the Origin check applies. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/profile/items/[id]/reveal">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const secret = await revealItem(user.id, id);
    if (secret == null) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ secret }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
