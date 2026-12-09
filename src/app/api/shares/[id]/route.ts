import { NextResponse, type NextRequest } from "next/server";
import { UUID, apiError, requireUser } from "@/lib/server/guard";
import { revokeShare, updateShare } from "@/lib/server/shares";
import { parseSharePatch } from "@/lib/shares";

/** Freeze, unfreeze, change the message, PIN, expiry or look of a card. */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/shares/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  const patch = parseSharePatch(await req.json().catch(() => null));
  if (!UUID.test(id) || !patch) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  try {
    const share = await updateShare(user.id, id, patch);
    if (!share) return NextResponse.json({ error: "This card is gone or turned off" }, { status: 404 });
    return NextResponse.json({ share });
  } catch (e) {
    return apiError(e);
  }
}

/** Turns the link off for good. ?forever=1 also removes the card from your list. */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/shares/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    const ok = await revokeShare(user.id, id, req.nextUrl.searchParams.has("forever"));
    return ok ? NextResponse.json({ ok }) : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (e) {
    return apiError(e);
  }
}
