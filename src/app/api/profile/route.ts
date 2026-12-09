import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser } from "@/lib/server/guard";
import { getProfile, saveProfile } from "@/lib/server/shares";
import { parseProfile } from "@/lib/shares";

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ profile: await getProfile(user.id) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}

/** Saves the public profile card: name, a line about you and up to 12 links. */
export async function PUT(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const p = parseProfile(await req.json().catch(() => null));
  if (!p) return NextResponse.json({ error: "Check the profile details" }, { status: 400 });
  try {
    return NextResponse.json({ profile: await saveProfile(user.id, p) });
  } catch (e) {
    return apiError(e);
  }
}
