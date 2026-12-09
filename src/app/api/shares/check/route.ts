import { NextResponse, type NextRequest } from "next/server";
import { apiError } from "@/lib/server/guard";
import { getCurrentUser } from "@/lib/server/session";
import { findPublic } from "@/lib/server/shares";
import { toShareCheck } from "@/lib/shares";

const NO_STORE = { "cache-control": "no-store" };

/**
 * For the QR scanner: is a scanned share link live? Answers only what the link's own public
 * page shows before its PIN, so it reveals nothing a visitor could not already see.
 * Does not count as a view.
 */
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  try {
    const found = await findPublic(slug);
    if (!found) return NextResponse.json({ check: { state: "off" } }, { headers: NO_STORE });
    const user = await getCurrentUser().catch(() => null);
    return NextResponse.json({ check: toShareCheck(found.share, found.state, user?.id === found.row.user_id) }, { headers: NO_STORE });
  } catch (e) {
    return apiError(e);
  }
}
