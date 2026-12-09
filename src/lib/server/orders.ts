import "server-only";
import { db } from "./db";
import type { Orders } from "@/lib/order";

export async function listOrders(userId: string): Promise<Orders> {
  const sql = await db();
  const rows = (await sql`select key, ids from list_orders where user_id = ${userId}`) as { key: string; ids: string[] }[];
  return Object.fromEntries(rows.map((r) => [r.key, Array.isArray(r.ids) ? r.ids : []]));
}

export async function saveOrder(userId: string, key: string, ids: string[]) {
  const sql = await db();
  const count = (await sql`select count(*)::int as n from list_orders where user_id = ${userId}`) as { n: number }[];
  if (count[0].n >= 500) await sql`delete from list_orders where user_id = ${userId} and key in (select key from list_orders where user_id = ${userId} order by updated_at limit 50)`;
  await sql`
    insert into list_orders (user_id, key, ids) values (${userId}, ${key}, ${JSON.stringify(ids)}::jsonb)
    on conflict (user_id, key) do update set ids = excluded.ids, updated_at = now()`;
}
