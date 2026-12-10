import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser, UUID } from "@/lib/server/guard";
import { addReminder, listReminders } from "@/lib/server/reminders";
import { ISO_DATE } from "@/lib/ask/types";

/** Reminders you accepted from Ask Mappe. They show on Home from their date. */
export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ reminders: await listReminders(user.id) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}

export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const b = (await req.json().catch(() => null)) as { title?: unknown; date?: unknown; fileId?: unknown } | null;
  const title = typeof b?.title === "string" ? b.title.trim().slice(0, 120) : "";
  const date = typeof b?.date === "string" && ISO_DATE.test(b.date) && Number.isFinite(Date.parse(b.date)) ? b.date : null;
  const fileId = typeof b?.fileId === "string" && UUID.test(b.fileId) ? b.fileId : null;
  if (!title || !date) return NextResponse.json({ error: "Check the reminder" }, { status: 400 });
  try {
    const r = await addReminder(user.id, title, date, fileId);
    if (!r) return NextResponse.json({ error: "You have too many reminders" }, { status: 409 });
    return NextResponse.json({ reminder: r }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
