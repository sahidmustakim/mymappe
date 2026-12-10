import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser, UUID } from "@/lib/server/guard";
import { AiError, dailyLimit, explainText, spend, validDate } from "@/lib/server/ai";
import { getNote } from "@/lib/server/notes";
import { fileRow } from "@/lib/server/folders";
import { mask } from "@/lib/ask/mask";
import { dateChecked, quoted } from "@/lib/ask/check";
import type { Explanation } from "@/lib/ask/types";

export const maxDuration = 60;

/** Explained: one read file in plain words, with its dates and amount checked against its own text. */
export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const body = (await req.json().catch(() => null)) as { fileId?: unknown } | null;
  const fileId = typeof body?.fileId === "string" && UUID.test(body.fileId) ? body.fileId : null;
  if (!fileId) return NextResponse.json({ error: "Check the file" }, { status: 400 });
  try {
    const [file, note] = await Promise.all([fileRow(user.id, fileId), getNote(user.id, fileId)]);
    if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!note?.text.trim()) return NextResponse.json({ error: "This file has not been read yet. Read it with Smart scan first." }, { status: 409 });
    const s = await spend(user.id);
    if (!s.ok) return NextResponse.json({ error: `Today's limit of ${dailyLimit()} questions is reached.` }, { status: 429 });
    const sent = mask(note.text.slice(0, 12_000));
    const today = new Date().toISOString().slice(0, 10);
    const out = await explainText(file.name, sent, today);
    const dates = (Array.isArray(out.dates) ? out.dates : [])
      .filter((d): d is { label: string; date: string; quote: string } => !!d && typeof d.label === "string" && typeof d.date === "string" && typeof d.quote === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date))
      .slice(0, 4)
      .map((d) => ({ label: d.label.slice(0, 40), date: d.date, checked: dateChecked(note.text, d.quote, d.date) }));
    const amount = out.amount && typeof out.amount.quote === "string" ? { text: out.amount.quote.slice(0, 60), checked: quoted(note.text, out.amount.quote) } : null;
    const r = out.reminder;
    const result: Explanation = {
      summary: String(out.summary).slice(0, 1200),
      language: typeof out.language === "string" ? out.language.slice(0, 30) : null,
      dates,
      amount,
      steps: (Array.isArray(out.steps) ? out.steps : []).filter((x): x is string => typeof x === "string").slice(0, 4).map((x) => x.slice(0, 240)),
      reminder: r && typeof r.title === "string" && typeof r.date === "string" && validDate(r.date, today) ? { title: r.title.slice(0, 120), date: r.date } : null,
      sent,
    };
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof AiError) return NextResponse.json({ error: e.message }, { status: 502 });
    return apiError(e);
  }
}
