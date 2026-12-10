import "server-only";
/** Runs one question through Ask Mappe's team and reports each step as it happens. */
import { findPassages, termsOf } from "@/lib/ask/find";
import { profileAnswer } from "@/lib/ask/local";
import { mask } from "@/lib/ask/mask";
import type { AskEvent, AskSource, AskTurn } from "@/lib/ask/types";
import { itemTitle, niceDate, sectionOf, type ProfileItem } from "@/lib/profile";
import { AiError, dailyLimit, hasReader, plan, read, spend } from "./ai";
import { loadDocs } from "./notes";
import { listItems } from "./profile";

const todayIso = () => new Date().toISOString().slice(0, 10);

/** A Profile item as one line for the Reader: labels and dates, never the hidden number. */
function profileLine(i: ProfileItem) {
  const extra = ["country", "detail", "provider", "label", "school", "company", "role"].map((k) => i.fields[k]).filter(Boolean);
  return `${sectionOf(i.section)?.name ?? i.section}: ${itemTitle(i)}${extra.length ? ` (${extra.join(", ")})` : ""}${i.expires ? `, expires ${niceDate(i.expires)}` : ""}`;
}

export async function ask(userId: string, question: string, history: AskTurn[], emit: (e: AskEvent) => void) {
  const items = await listItems(userId);

  // Questions the Profile answers alone never reach an AI.
  const local = profileAnswer(question, items);
  if (local) {
    emit({ type: "step", who: "finder", state: "done", text: "Read your Profile, no AI needed" });
    emit({ type: "answer", ...local, sent: null, local: true });
    return;
  }

  if (hasReader()) {
    const s = await spend(userId);
    if (!s.ok) return emit({ type: "error", message: `Today's limit of ${dailyLimit()} questions is reached. It resets at midnight.` });
  }

  emit({ type: "step", who: "planner", state: "run", text: "Planning the search" });
  const planned = await plan(question);
  emit(
    planned
      ? { type: "step", who: "planner", state: "done", text: `Search for ${planned.slice(0, 5).join(", ")}` }
      : { type: "step", who: "planner", state: "skip", text: "Searching the words of your question" },
  );

  emit({ type: "step", who: "finder", state: "run", text: "Searching your files" });
  const docs = await loadDocs(userId);
  const passages = findPassages(docs, termsOf([question, ...(planned ?? [])].join(" ")));
  emit({ type: "step", who: "finder", state: "done", text: `Searched ${docs.length} ${docs.length === 1 ? "file" : "files"} and your Profile, ${passages.length} ${passages.length === 1 ? "matches" : "match"}` });

  const sources: AskSource[] = passages.map((p, k) => ({ n: k + 1, kind: "file", id: p.doc.id, title: p.doc.name, detail: p.doc.folder, folderId: p.doc.folderId }));
  const profile = items.filter((i) => i.section !== "phones").slice(0, 40);
  profile.forEach((i, k) => sources.push({ n: passages.length + k + 1, kind: "profile", id: i.id, title: itemTitle(i), detail: sectionOf(i.section)?.name ?? "", section: i.section }));

  if (!hasReader()) {
    const text = passages.length
      ? ["No AI is set up on this server, so here is what matches:", ...passages.map((p, k) => `- **${p.doc.name}** in ${p.doc.folder} [${k + 1}]`)].join("\n")
      : "No AI is set up on this server, and no file matched. Add GEMINI_API_KEY to the server's settings to get answers.";
    emit({ type: "answer", text, sources: sources.slice(0, passages.length), action: null, sent: null, local: true });
    return;
  }

  const context = [
    ...passages.map((p, k) => `[${k + 1}] File "${p.doc.name}" in folder ${p.doc.folder}:\n${mask(p.text)}`),
    ...profile.map((i, k) => `[${passages.length + k + 1}] Profile, ${mask(profileLine(i))}`),
  ].join("\n\n");

  emit({ type: "step", who: "reader", state: "run", text: `Reading ${passages.length} ${passages.length === 1 ? "passage" : "passages"}` });
  try {
    const r = await read(question, context, history, todayIso());
    emit({ type: "step", who: "reader", state: "done", text: `Read ${passages.length} ${passages.length === 1 ? "passage" : "passages"}, numbers masked` });
    const cited = sources.filter((s) => r.used.includes(s.n));
    const firstFile = cited.find((s) => s.kind === "file");
    emit({
      type: "answer",
      text: r.answer,
      sources: cited.length ? cited : sources.slice(0, passages.length),
      action: r.reminder ? { kind: "reminder", ...r.reminder, fileId: firstFile?.id ?? null } : null,
      sent: context,
      local: false,
    });
  } catch (e) {
    emit({ type: "error", message: e instanceof AiError ? e.message : "Something went wrong. Try again." });
  }
}
