import { NextResponse, type NextRequest } from "next/server";
import { quota } from "@/lib/server/google";
import { apiError, requireUser } from "@/lib/server/guard";

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json(await quota(user.id), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
