import Link from "next/link";
import type { ReactNode } from "react";
import FolderIcon from "@/components/folders/FolderIcon";

/** Shared frame for the plain text pages (privacy, terms). */
export default function DocPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="doc wrap">
      <Link className="logo" href="/">
        <FolderIcon />
        Mappe
      </Link>
      <article className="glass">
        <h1>{title}</h1>
        <p className="mono">Last updated {updated}</p>
        {children}
      </article>
      <nav className="docnav">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <a href="https://github.com/sahidmustakim/mymappe">Source code</a>
      </nav>
    </main>
  );
}
