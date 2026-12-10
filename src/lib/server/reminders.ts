import "server-only";
import { db } from "./db";
import type { Reminder } from "@/lib/ask/types";

const MAX_REMINDERS = 300;

const toReminder = (r: { id: string; title: string; on_date: string | Date; file_id: string | null }): Reminder => ({
  id: r.id,
  title: r.title,
  date: typeof r.on_date === "string" ? r.on_date.slice(0, 10) : r.on_date.toISOString().slice(0, 10),
  fileId: r.file_id,
});

export async function listReminders(userId: string): Promise<Reminder[]> {
  const sql = await db();
  const rows = (await sql`select id, title, to_char(on_date, 'YYYY-MM-DD') as on_date, file_id from reminders where user_id = ${userId} order by on_date limit ${MAX_REMINDERS}`) as Parameters<typeof toReminder>[0][];
  return rows.map(toReminder);
}

export async function addReminder(userId: string, title: string, date: string, fileId: string | null): Promise<Reminder | null> {
  const sql = await db();
  const [{ n }] = (await sql`select count(*)::int as n from reminders where user_id = ${userId}`) as { n: number }[];
  if (n >= MAX_REMINDERS) return null;
  // A file only counts when it is this user's.
  const owned = fileId ? ((await sql`select 1 from files where id = ${fileId} and user_id = ${userId}`) as unknown[]).length > 0 : false;
  const [r] = (await sql`
    insert into reminders (user_id, title, on_date, file_id) values (${userId}, ${title}, ${date}, ${owned ? fileId : null})
    returning id, title, to_char(on_date, 'YYYY-MM-DD') as on_date, file_id`) as Parameters<typeof toReminder>[0][];
  return toReminder(r);
}

export async function deleteReminder(userId: string, id: string) {
  const sql = await db();
  await sql`delete from reminders where id = ${id} and user_id = ${userId}`;
}
