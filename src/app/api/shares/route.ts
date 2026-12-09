import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser } from "@/lib/server/guard";
import { createShare, listShares } from "@/lib/server/shares";
import { parseShareInput } from "@/lib/shares";

/** Your share cards, newest first. */
export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ shares: await listShares(user.id) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}

/** Makes a new link for a file, a folder or the profile card. */
export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const input = parseShareInput(await req.json().catch(() => null));
  if (!input) return NextResponse.json({ error: "Check the card details" }, { status: 400 });
  try {
    const share = await createShare(user.id, input);
    if (!share) return NextResponse.json({ error: "That item is gone or in the Trash" }, { status: 404 });
    return NextResponse.json({ share });
  } catch (e) {
    return apiError(e);
  }
}
