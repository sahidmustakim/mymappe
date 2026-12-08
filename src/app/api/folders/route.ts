import { NextResponse, type NextRequest } from "next/server";
import { isHexColor } from "@/lib/folders";
import { cleanName, ensureFolder, listFolders } from "@/lib/server/folders";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ folders: await listFolders(user.id) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}

/** Finds or creates a folder by name inside a parent. Folder uploads use this to rebuild the structure without duplicates. */
export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const b = (await req.json().catch(() => null)) as { name?: unknown; color?: unknown; parentId?: unknown } | null;
  const name = cleanName(b?.name);
  const parentId = b?.parentId == null ? null : typeof b.parentId === "string" && UUID.test(b.parentId) ? b.parentId : undefined;
  if (!name || !isHexColor(b?.color) || parentId === undefined) return NextResponse.json({ error: "Bad folder" }, { status: 400 });
  try {
    const folder = await ensureFolder(user.id, parentId, name, String(b!.color));
    if (!folder) return NextResponse.json({ error: "Folders can be nested up to 12 levels" }, { status: 400 });
    return NextResponse.json({ folder });
  } catch (e) {
    return apiError(e);
  }
}
