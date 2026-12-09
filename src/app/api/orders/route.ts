import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser } from "@/lib/server/guard";
import { listOrders, saveOrder } from "@/lib/server/orders";
import { isOrderKey, parseOrderIds } from "@/lib/order";

const noStore = { "cache-control": "no-store" };

/** Your own order of folders, files and lists. Only ids are kept, no names. */
export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ orders: await listOrders(user.id) }, { headers: noStore });
  } catch (e) {
    return apiError(e);
  }
}

export async function PUT(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const body = (await req.json().catch(() => null)) as { key?: unknown; ids?: unknown } | null;
  const ids = parseOrderIds(body?.ids);
  if (!body || !isOrderKey(body.key) || !ids) return NextResponse.json({ error: "Check the order" }, { status: 400 });
  try {
    await saveOrder(user.id, body.key, ids);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return apiError(e);
  }
}
