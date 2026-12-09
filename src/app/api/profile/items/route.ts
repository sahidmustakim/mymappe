import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser } from "@/lib/server/guard";
import { listItems, saveItem } from "@/lib/server/profile";
import { parseItemInput } from "@/lib/profile";

const noStore = { "cache-control": "no-store" };

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ items: await listItems(user.id) }, { headers: noStore });
  } catch (e) {
    return apiError(e);
  }
}

export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const input = parseItemInput(await req.json().catch(() => null));
  if (!input) return NextResponse.json({ error: "Check the details" }, { status: 400 });
  try {
    return NextResponse.json({ item: await saveItem(user.id, input) }, { status: 201, headers: noStore });
  } catch (e) {
    if (e instanceof Error && e.message === "too many") return NextResponse.json({ error: "Your profile is full" }, { status: 400 });
    return apiError(e);
  }
}
