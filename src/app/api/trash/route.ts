import { NextResponse, type NextRequest } from "next/server";
import { deleteItems, emptyTrash, listTrash, restoreItems, type TrashRef } from "@/lib/server/folders";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ items: await listTrash(user.id) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}

/** { action: "restore" | "delete", items: [{ kind, id }] }. "delete" is permanent and frees Drive storage. */
export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const b = (await req.json().catch(() => null)) as { action?: unknown; items?: unknown } | null;
  const items = Array.isArray(b?.items)
    ? (b.items as Record<string, unknown>[])
        .filter((i) => i && (i.kind === "file" || i.kind === "folder") && typeof i.id === "string" && UUID.test(i.id))
        .slice(0, 500)
        .map((i) => ({ kind: i.kind, id: i.id }) as TrashRef)
    : [];
  if ((b?.action !== "restore" && b?.action !== "delete") || !items.length) return NextResponse.json({ error: "Nothing to do" }, { status: 400 });
  try {
    const done = b.action === "restore" ? await restoreItems(user.id, items) : await deleteItems(user.id, items);
    return NextResponse.json({ done });
  } catch (e) {
    return apiError(e);
  }
}

/** Empties the Trash for good. */
export async function DELETE(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ done: await emptyTrash(user.id) });
  } catch (e) {
    return apiError(e);
  }
}
