/**
 * Blog posts + "other stuff" (the stash).
 *
 * An entry with a `slug` has a body at content/posts/<slug>.mdx and is
 * served at /blog/<slug>. An entry with an `href` just links out.
 * Newest first is handled for you; order here doesn't matter.
 *
 * To publish a post:
 *   1. write content/posts/<slug>.mdx (plain markdown is fine)
 *   2. add { kind: "post", slug, title, date, summary, tags } below
 */

export type Kind = "post" | "note" | "writeup" | "talk" | "config" | "link";

type Base = {
  kind: Kind;
  title: string;
  /** "YYYY-MM-DD" or "YYYY-MM" */
  date: string;
  summary?: string;
  tags: string[];
};

export type Entry = Base & ({ slug: string; href?: never } | { href: string; slug?: never });
export type LocalEntry = Base & { slug: string };

const entries: Entry[] = [
  {
    kind: "post",
    slug: "webkit-storage-half-finished-migration",
    title: "A half-finished security migration in WebKit's storage layer",
    date: "2026-12-05",
    summary:
      "How a guessable identifier let one origin read another origin's private files, and how I confirmed it was real, then found Apple had already fixed it.",
    tags: ["security", "webkit", "research"],
  },
  {
    kind: "post",
    slug: "rust-is-memory-safe-your-secrets-arent",
    title: "Rust is memory safe. Your secrets aren't.",
    date: "2026-12-02",
    summary:
      "the memory-hardening story of commx: why a memory-safe language still leaks keys, and what it takes to make a process forget on purpose.",
    tags: ["rust", "security", "memory", "commx"],
  },
  {
    kind: "post",
    slug: "hello-world",
    title: "hello, world",
    date: "2026-11-25",
    summary: "first post. how this site is put together, and why it pretends to be a terminal.",
    tags: ["meta", "nextjs"],
  },

  // ── the stash: other stuff ───────────────────────────────
  {
    kind: "writeup",
    slug: "webkit-002-advisory",
    title: "WEBKIT-002: cross-origin storage access via forged identifiers",
    date: "2026-12-05",
    summary: "the vendor-style advisory behind the webkit post: every handler, line reference and commit.",
    tags: ["webkit", "advisory"],
  },
  {
    kind: "config",
    title: "source for this site",
    date: "2026-11",
    summary: "next.js, typescript, tailwind. the thing you're looking at.",
    href: "https://github.com/fstrx/fstr",
    tags: ["nextjs", "typescript"],
  },
  {
    kind: "config",
    title: "dwm",
    date: "2026-03",
    summary: "my build of the suckless window manager.",
    href: "https://github.com/fstrx/dwm",
    tags: ["c", "suckless"],
  },
  {
    kind: "config",
    title: "slstatus",
    date: "2026-03",
    summary: "status bar for the above.",
    href: "https://github.com/fstrx/slstatus",
    tags: ["c", "suckless"],
  },
  {
    kind: "config",
    title: "nvim-config",
    date: "2024-09",
    summary: "neovim setup. the editor this site is cosplaying as.",
    href: "https://github.com/fstrx/nvim-config",
    tags: ["lua", "neovim"],
  },
];

const newestFirst = (a: Entry, b: Entry) => b.date.localeCompare(a.date);

export const posts = entries.filter((e) => e.kind === "post").sort(newestFirst);
export const stash = entries.filter((e) => e.kind !== "post").sort(newestFirst);

/** everything with a page on this site */
export const local = entries.filter((e): e is LocalEntry => Boolean(e.slug)).sort(newestFirst);

export const findLocal = (slug: string) => local.find((e) => e.slug === slug);

export const entryHref = (e: Entry) => e.href ?? `/blog/${e.slug}`;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "2026-11-25" → "25 nov 2026", "2026-03" → "mar 2026" */
export function fmtDate(date: string) {
  const [y, m, d] = date.split("-");
  const mon = MONTHS[Number(m) - 1];
  return d ? `${Number(d)} ${mon} ${y}` : `${mon} ${y}`;
}
