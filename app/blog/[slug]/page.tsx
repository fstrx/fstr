import { readFileSync } from "node:fs";
import path from "node:path";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Chip, code, Shard } from "@/components/cp";
import { Materialize } from "@/components/materialize";
import { PostKeys } from "@/components/post-keys";
import { SiteHeader } from "@/components/site-header";
import { site } from "@/content/site";
import { findLocal, fmtDate, local, posts, stash, type LocalEntry } from "@/content/writing";

// prerender every post. cache components needs at least one param; the
// placeholder (and any unknown slug) hits notFound() below.
export function generateStaticParams() {
  return local.length ? local.map((e) => ({ slug: e.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const e = findLocal(slug);
  if (!e) return {};
  return {
    title: e.title,
    description: e.summary,
    alternates: site.url ? { canonical: `/blog/${e.slug}` } : undefined,
    openGraph: {
      type: "article",
      title: e.title,
      description: e.summary,
      publishedTime: e.date,
      authors: [site.name],
      tags: e.tags,
    },
    twitter: { card: "summary_large_image", title: e.title, description: e.summary, creator: "@fstrxrr" },
  };
}

/** words in the raw mdx, for a read-time estimate */
function readMinutes(slug: string) {
  const raw = readFileSync(path.join(process.cwd(), "content/posts", `${slug}.mdx`), "utf8");
  const words = raw
    .replace(/^---[\s\S]*?\n---/, "") // frontmatter
    .replace(/```[\s\S]*?```/g, "")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

function Neighbour({ e, dir }: { e?: LocalEntry; dir: "prev" | "next" }) {
  if (!e) return <div aria-hidden className="hidden sm:block" />;
  const Icon = dir === "prev" ? ArrowLeft : ArrowRight;
  return (
    <Link href={`/blog/${e.slug}`} className={`group block min-w-0 outline-none ${dir === "next" ? "sm:text-right" : ""}`}>
      <Shard className="group-hover:bg-accent/80 group-focus-visible:bg-accent" bodyClassName="px-4 py-3">
        <span className={`hud-label flex items-center gap-1.5 text-faint ${dir === "next" ? "sm:justify-end" : ""}`}>
          {dir === "prev" && <Icon className="size-3" strokeWidth={1.5} aria-hidden />}
          {dir === "prev" ? "older" : "newer"}
          {dir === "next" && <Icon className="size-3" strokeWidth={1.5} aria-hidden />}
        </span>
        <span className="mt-1 block truncate text-[13px] text-fg">{e.title}</span>
      </Shard>
    </Link>
  );
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const e = findLocal(slug);
  if (!e) notFound();

  const { default: Body } = await import(`@/content/posts/${slug}.mdx`);
  // older/newer stay within the same shelf: posts link to posts, stash pages to stash pages
  const shelf = local.filter((x) => (x.kind === "post") === (e.kind === "post"));
  const i = shelf.indexOf(e);
  const minutes = readMinutes(slug);
  const file = `~/blog/${slug}.mdx`;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader hud={false} />

      <div className="relative flex h-8 shrink-0 items-center justify-between gap-3 border-b border-line pr-3 pl-4 text-[11px] whitespace-nowrap">
        <span aria-hidden className="absolute top-1/2 left-0 h-3.5 w-[3px] -translate-y-1/2 bg-accent" />
        <span className="flex min-w-0 items-center gap-1.5 overflow-hidden text-faint">
          <span className="text-accent">›</span>
          <span className="truncate text-muted">less {file}</span>
        </span>
        <span className="hud-label text-faint">
          {/* same numbering as the blog window: TX-nn for posts, STH-nn for the stash */}
          {e.kind} ·{" "}
          {e.kind === "post"
            ? code("TX", posts.length - posts.indexOf(e))
            : code("STH", stash.indexOf(e) + 1)}
        </span>
      </div>

      <main id="main" className="@container flex-1">
        <Materialize as="article" className="mx-auto w-full max-w-[720px] px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
          <Link
            href="/#blog"
            className="hud-label group inline-flex items-center gap-1.5 text-muted transition-colors hover:text-accent"
          >
            <ArrowLeft className="size-3 transition-transform group-hover:-translate-x-0.5" strokeWidth={1.5} aria-hidden />
            cd ~/blog
          </Link>

          <header className="mt-8">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Badge tone="green">decrypted</Badge>
              <time dateTime={e.date} className="hud-label text-faint tabular-nums">
                {fmtDate(e.date)}
              </time>
              <span className="hud-label text-faint">
                <span className="text-accent">{"//"}</span> {minutes} min read
              </span>
            </p>
            <h1
              data-text={e.title}
              className="glitch mt-5 font-serif text-[44px] leading-[1] tracking-[-0.01em] text-fg @md:text-[60px]"
            >
              {e.title}
              {/* the accent full stop, unless the title already ends in punctuation */}
              {!/[.!?]$/.test(e.title) && <span className="text-accent">.</span>}
            </h1>
            {e.summary && <p className="mt-5 max-w-[58ch] text-[14px] leading-[1.75] text-muted">{e.summary}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              {e.tags.map((t) => (
                <Chip key={t}>#{t}</Chip>
              ))}
            </div>
          </header>

          <div aria-hidden className="hatch-faint mt-10 h-2" />

          <div className="mt-8">
            <Body />
          </div>

          <footer className="mt-16">
            <p className="hud-label flex items-center gap-3 text-faint">
              <span aria-hidden className="h-px flex-1 bg-line-strong" />
              end of transmission
              <span aria-hidden className="h-px flex-1 bg-line-strong" />
            </p>
            <p className="mt-6 text-[12.5px] text-muted">
              thoughts, corrections, or a bug in my reasoning?{" "}
              <a href={`mailto:${site.email}`} className="link">
                {site.email}
              </a>
            </p>
            {(shelf[i + 1] || shelf[i - 1]) && (
              <nav aria-label="more posts" className="mt-8 grid gap-4 sm:grid-cols-2">
                <Neighbour e={shelf[i + 1]} dir="prev" />
                <Neighbour e={shelf[i - 1]} dir="next" />
              </nav>
            )}
          </footer>
        </Materialize>
      </main>

      <div className="flex h-7 shrink-0 items-stretch border-t border-line bg-raised text-[11px]">
        <span className="hud-label slant-r flex items-center bg-accent pr-5 pl-3 text-bg">{site.alias}</span>
        <span className="flex min-w-0 flex-1 items-center truncate px-3 text-muted">{file}</span>
        <span className="hud-label hidden items-center px-3 text-faint sm:flex">q · back to ~/blog</span>
      </div>
      <PostKeys />
    </div>
  );
}
