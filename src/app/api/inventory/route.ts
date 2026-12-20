import { NextResponse, type NextRequest } from "next/server";
import { inventory } from "@/lib/server/folders";
import { apiError, requireUser } from "@/lib/server/guard";

/** Every folder and file outside the Trash, with sizes: for Stats and folder downloads. */
export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json(await inventory(user.id), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
