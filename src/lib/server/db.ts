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
  // v0.5: share cards and the profile card.
  `create table if not exists shares (
     id uuid primary key default gen_random_uuid(),
     user_id uuid not null references users(id) on delete cascade,
     slug text not null unique,
     kind text not null check (kind in ('file', 'folder', 'profile')),
     target_id uuid,
     title text not null,
     note text,
     color text not null,
     owner_name text,
     allow_download boolean not null default false,
     pin_hash text,
     pin_fails int not null default 0,
     pin_locked_until timestamptz,
     expires_at timestamptz,
     frozen boolean not null default false,
     freeze_message text,
     revoked_at timestamptz,
     views int not null default 0,
     created_at timestamptz not null default now()
   )`,
  `create index if not exists shares_user_idx on shares (user_id)`,
  `create table if not exists profiles (
     user_id uuid primary key references users(id) on delete cascade,
     name text not null default '',
     headline text not null default '',
     links jsonb not null default '[]',
     color text not null default '#3D7BFA',
     updated_at timestamptz not null default now()
   )`,
  // v0.6: the private profile. Each item is one AES-GCM sealed JSON value; only the section is plain.
  `alter table profiles add column if not exists email text not null default ''`,
  `alter table profiles add column if not exists show jsonb not null default '{}'`,
  `create table if not exists profile_items (
     id uuid primary key default gen_random_uuid(),
     user_id uuid not null references users(id) on delete cascade,
     section text not null,
     data text not null,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now()
   )`,
  `create index if not exists profile_items_user_idx on profile_items (user_id)`,
  // v0.7: Smart scan. The text read from a file and its other details, sealed as one value.
  `create table if not exists file_notes (
     file_id uuid primary key references files(id) on delete cascade,
     user_id uuid not null references users(id) on delete cascade,
     data text not null,
     updated_at timestamptz not null default now()
   )`,
  `create index if not exists file_notes_user_idx on file_notes (user_id)`,
  // v0.9: your own order of folders, files and lists. Only ids, keyed by list.
  `create table if not exists list_orders (
     user_id uuid not null references users(id) on delete cascade,
     key text not null,
     ids jsonb not null,
     updated_at timestamptz not null default now(),
     primary key (user_id, key)
   )`,
  // v1.0: Ask Mappe. Questions asked per day (for the free limits), and reminders you accepted.
  `create table if not exists ai_usage (
     user_id uuid not null references users(id) on delete cascade,
     day date not null,
     count int not null default 0,
     primary key (user_id, day)
   )`,
  `create table if not exists reminders (
     id uuid primary key default gen_random_uuid(),
     user_id uuid not null references users(id) on delete cascade,
     title text not null,
     on_date date not null,
     file_id uuid,
     created_at timestamptz not null default now()
   )`,
  `create index if not exists reminders_user_idx on reminders (user_id, on_date)`,
  // v1.2: card designs. Existing cards keep the bank-card look ("documents").
  `alter table shares add column if not exists design text not null default 'documents'`,
  `alter table shares add column if not exists details jsonb not null default '{}'`,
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
