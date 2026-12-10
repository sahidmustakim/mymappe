import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser, UUID } from "@/lib/server/guard";
import { deleteReminder } from "@/lib/server/reminders";

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/reminders/[id]">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    await deleteReminder(user.id, id);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return apiError(e);
  }
}
