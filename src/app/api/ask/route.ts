import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/server/guard";
import { ask } from "@/lib/server/ask";
import { parseHistory } from "@/lib/ask/check";
import { MAX_QUESTION, type AskEvent } from "@/lib/ask/types";

export const maxDuration = 60;

/** Ask Mappe: answers one question, streaming each step of the team as a line of JSON. */
export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const body = (await req.json().catch(() => null)) as { question?: unknown; history?: unknown } | null;
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (question.length < 2 || question.length > MAX_QUESTION) return NextResponse.json({ error: "Ask a question of up to 500 characters" }, { status: 400 });
  const history = parseHistory(body?.history);
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const emit = (e: AskEvent) => ctrl.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try {
        await ask(user.id, question, history, emit);
      } catch (e) {
        console.error("ask error", e instanceof Error ? e.message : e);
        emit({ type: "error", message: "Something went wrong. Try again." });
      }
      ctrl.close();
    },
  });
  return new NextResponse(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
