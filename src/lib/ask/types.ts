/** Ask Mappe (v1.0): what the browser and the server say to each other. */

export type Who = "planner" | "finder" | "reader";

export type AskSource = {
  n: number;
  kind: "file" | "profile";
  /** The file id, or the Profile item id. */
  id: string;
  title: string;
  /** The folder, or the Profile section. */
  detail: string;
  /** Where to open it: the file's folder, or the Profile section's key. */
  folderId?: string;
  section?: string;
};

export type AskAction = { kind: "reminder"; title: string; date: string; fileId: string | null };

export type AskEvent =
  | { type: "step"; who: Who; state: "run" | "done" | "skip"; text: string }
  | {
      type: "answer";
      /** Plain text: paragraphs, "- " bullets, **bold** and [n] marks for sources. */
      text: string;
      sources: AskSource[];
      action: AskAction | null;
      /** Exactly what went to the Reader (masked), or null when nothing left this server. */
      sent: string | null;
      /** Answered without any AI. */
      local: boolean;
    }
  | { type: "error"; message: string };

export type AskTurn = { q: string; a: string };

export type AskStatus = { reader: boolean; planner: boolean; used: number; limit: number; demo?: boolean };

/** A letter or document, explained by the Reader. Dates and amounts are checked against the file's own text. */
export type Explanation = {
  summary: string;
  language: string | null;
  dates: { label: string; date: string; checked: boolean }[];
  amount: { text: string; checked: boolean } | null;
  steps: string[];
  reminder: { title: string; date: string } | null;
  sent: string;
};

export type Reminder = { id: string; title: string; date: string; fileId: string | null };

export const MAX_QUESTION = 500;
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
