import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { env } from "./config";

/*
 * Tables are created on first use, so a fresh self-hosted copy needs no migration step.
 * Every statement is idempotent. Later versions add columns with "add column if not exists".
 */
const SCHEMA = [
  `create table if not exists users (
     id uuid primary key default gen_random_uuid(),
     email text not null unique,
     name text,
     picture text,
     refresh_token text,
     drive_root text,
     seeded boolean not null default false,
     created_at timestamptz not null default now()
   )`,
  `create table if not exists folders (
     id uuid primary key,
     user_id uuid not null references users(id) on delete cascade,
     name text not null,
     color text not null,
     starred boolean not null default false,
     important boolean not null default false,
     pinned boolean not null default false,
     drive_id text,
     created_at timestamptz not null default now(),
     deleted_at timestamptz
   )`,
  `create index if not exists folders_user_idx on folders (user_id)`,
  `create table if not exists files (
     id uuid primary key default gen_random_uuid(),
     user_id uuid not null references users(id) on delete cascade,
     folder_id uuid not null references folders(id) on delete cascade,
     drive_id text not null unique,
     name text not null,
     mime text,
     size bigint,
     created_at timestamptz not null default now()
   )`,
  `create index if not exists files_folder_idx on files (folder_id)`,
  // v0.3: folders inside folders, and files that can be deleted with Undo.
  `alter table folders add column if not exists parent_id uuid references folders(id) on delete cascade`,
  `create index if not exists folders_parent_idx on folders (parent_id)`,
  `alter table files add column if not exists deleted_at timestamptz`,
];

let client: NeonQueryFunction<false, false> | null = null;
let ready: Promise<void> | null = null;

export async function db(): Promise<NeonQueryFunction<false, false>> {
  client ??= neon(env("DATABASE_URL"));
  const sql = client;
  ready ??= (async () => {
    for (const statement of SCHEMA) await sql.query(statement);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return sql;
}
