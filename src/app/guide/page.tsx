import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { Marked, type Tokens } from "marked";
import FolderIcon from "@/components/folders/FolderIcon";
import HowItWorks from "@/components/guide/HowItWorks";

export const metadata: Metadata = { title: "Setup guide" };
// It uses no request data, so Next draws it once at build time from docs/SETUP.md:
// the guide on the site and on GitHub never differ.

const REPO = "https://github.com/sahidmustakim/mymappe/blob/main/";

/** GitHub's heading anchors, so the guide's own contents links (#6-connect-google-sign-in) keep working. */
function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s/g, "-");
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

const marked = new Marked({
  gfm: true,
  renderer: {
    heading(this: { parser: { parseInline: (t: Tokens.Heading["tokens"]) => string } }, { tokens, depth, text }: Tokens.Heading) {
      return `<h${depth} id="${slug(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
    },
    // The "tick these off" checklist: real tick boxes, each wrapped in its label so it has a name.
    checkbox() {
      return "";
    },
    listitem(this: { parser: { parse: (t: Tokens.ListItem["tokens"], loose?: boolean) => string } }, item: Tokens.ListItem) {
      const inner = this.parser.parse(item.tokens, !!item.loose);
      if (!item.task) return `<li>${inner}</li>\n`;
      return `<li class="task"><label><input type="checkbox"${item.checked ? " checked" : ""}> <span>${inner}</span></label></li>\n`;
    },
    link(this: { parser: { parseInline: (t: Tokens.Link["tokens"]) => string } }, { href, tokens }: Tokens.Link) {
      const inner = this.parser.parseInline(tokens);
      if (href.startsWith("#")) return `<a href="${escapeAttr(href)}">${inner}</a>`;
      // Links to other files in the repository (CHANGELOG, SECURITY, TESTING) open them on GitHub.
      const url = /^https?:/.test(href) ? href : REPO + path.posix.normalize(path.posix.join("docs", href));
      return `<a href="${escapeAttr(url)}" target="_blank" rel="noreferrer">${inner}<span class="sr-only"> (opens in a new tab)</span></a>`;
    },
  },
});

export default function Guide() {
  const md = fs.readFileSync(path.join(process.cwd(), "docs", "SETUP.md"), "utf8");
  // Short one-word cells (S-1, F-12, yes) stay on one line instead of breaking at the hyphen.
  const html = marked.parse(md, { async: false }).replace(/<td>([^<\s]{1,6})<\/td>/g, '<td class="nw">$1</td>');
  // The text diagram in "How it works" is drawn properly on the site: find it and put the animated one there.
  const at = html.indexOf("<pre><code>", html.indexOf('id="1-how-it-works-in-one-minute"'));
  const end = at < 0 ? -1 : html.indexOf("</pre>", at) + "</pre>".length;
  const found = at >= 0 && html.slice(at, end).includes("Mappe website");
  const before = found ? html.slice(0, at) : html;
  const after = found ? html.slice(end) : "";
  return (
    <main className="doc guide wrap">
      <Link className="logo" href="/">
        <FolderIcon />
        Mappe
      </Link>
      {/* The guide is Mappe's own file, read at build time; it holds no visitor input. */}
      <article className="glass">
        <div dangerouslySetInnerHTML={{ __html: before }} />
        {/* The drawn, animated version of the text diagram in "How it works, in one minute". */}
        {after && <HowItWorks />}
        {after && <div dangerouslySetInnerHTML={{ __html: after }} />}
      </article>
      <nav className="docnav">
        <Link href="/">Home</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </nav>
    </main>
  );
}
