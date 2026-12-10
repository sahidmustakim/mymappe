import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser } from "@/lib/server/guard";
import { dailyLimit, hasPlanner, hasReader, usedToday } from "@/lib/server/ai";

/** Which AI helpers this server has keys for (never the keys), and today's count. */
export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ reader: hasReader(), planner: hasPlanner(), used: await usedToday(user.id), limit: dailyLimit() }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
