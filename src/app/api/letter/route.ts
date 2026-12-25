import { NextResponse, type NextRequest } from "next/server";
import { apiError, requireUser } from "@/lib/server/guard";
import { dailyLimit, hasPlanner, sortLetter, spend } from "@/lib/server/ai";
import { mask } from "@/lib/ask/mask";
import { enoughText, MAX_LETTER_FOLDERS, MAX_LETTER_TEXT } from "@/lib/smart/letter";

export const maxDuration = 30;

/**
 * Sort a letter: suggests a folder for the text of one letter. The text is used for this one answer only:
 * it is never saved, and never written to a log. Any error here makes the browser sort on the device instead.
 */
export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const body = (await req.json().catch(() => null)) as { text?: unknown; folders?: unknown } | null;
  // Masked in the browser already; masked again here, so no other caller can skip it.
  const text = typeof body?.text === "string" ? mask(body.text.slice(0, MAX_LETTER_TEXT * 2)).slice(0, MAX_LETTER_TEXT) : "";
  const folders = body?.folders;
  if (!enoughText(text) || !Array.isArray(folders) || folders.length > MAX_LETTER_FOLDERS || !folders.every((f): f is string => typeof f === "string" && f.length > 0 && f.length <= 100))
    return NextResponse.json({ error: "Check the letter" }, { status: 400 });
  if (!hasPlanner()) return NextResponse.json({ error: "No AI is set up for sorting" }, { status: 503 });
  try {
    if (!(await spend(user.id)).ok) return NextResponse.json({ error: `Today's limit of ${dailyLimit()} is reached` }, { status: 429 });
    const guess = await sortLetter(text, folders);
    if (!guess) return NextResponse.json({ error: "The AI could not sort this letter" }, { status: 502 });
    return NextResponse.json({ guess }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
