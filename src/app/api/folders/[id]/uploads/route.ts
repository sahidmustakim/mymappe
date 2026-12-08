import { NextResponse, type NextRequest } from "next/server";
import { cleanFileName, isAllowedType, MAX_UPLOAD_BYTES } from "@/lib/uploads";
import { driveFolderId } from "@/lib/server/folders";
import { startUpload } from "@/lib/server/google";
import { UUID, apiError, requireUser } from "@/lib/server/guard";

/** Step 1 of an upload: returns a one-time Google address the browser sends the file to. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/folders/[id]/uploads">) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const b = (await req.json().catch(() => null)) as { name?: unknown; mime?: unknown; size?: unknown } | null;
  const name = cleanFileName(b?.name);
  const mime = typeof b?.mime === "string" ? b.mime : "";
  const size = Number(b?.size);
  if (!name || !isAllowedType(mime) || !Number.isFinite(size) || size <= 0) {
    return NextResponse.json({ error: "Only PDFs and images can be uploaded" }, { status: 400 });
  }
  if (size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "Files can be up to 100 MB" }, { status: 413 });

  try {
    const parent = await driveFolderId(user.id, id);
    if (!parent) return NextResponse.json({ error: "Folder not found" }, { status: 404 });
    const url = await startUpload(user.id, { name, mime, size, parent }, req.nextUrl.origin);
    return NextResponse.json({ url });
  } catch (e) {
    return apiError(e);
  }
}
