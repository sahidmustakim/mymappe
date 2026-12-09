import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser } from "@/lib/server/guard";
import { searchFiles } from "@/lib/server/notes";

/** Files by name or by the text Smart scan read from them. */
export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ files: [] });
  try {
    return NextResponse.json({ files: await searchFiles(user.id, q) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
