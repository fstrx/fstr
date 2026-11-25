import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { site } from "@/content/site";
import { entryHref, fmtDate, posts, stash, type Entry, type Kind } from "@/content/writing";
import { Badge, Chip, code, Shard } from "./cp";
import { Prompt } from "./term/prompt";

const KIND_TONE: Record<Kind, string> = {
  post: "text-accent",
  note: "text-yellow",
  writeup: "text-accent",
  talk: "text-blue",
  config: "text-green",
  link: "text-blue",
};

/** internal entries use client-side nav, external ones open a new tab */
function EntryLink({
  e,
  className,
  children,
  label,
}: {
  e: Entry;
  className?: string;
  children: React.ReactNode;
  label?: string;
}) {
  return e.href ? (
    <a href={e.href} target="_blank" rel="noopener noreferrer" aria-label={label} className={className}>
      {children}
    </a>
  ) : (
    <Link href={entryHref(e)} aria-label={label} className={className}>
      {children}
    </Link>
  );
}

/** one post as an incoming "transmission" */
function Transmission({ e, i }: { e: Entry; i: number }) {
  return (
    <li>
      <EntryLink e={e} label={`${e.title} — read`} className="group block outline-none">
        <Shard
          as="article"
          tone={i === 0 ? "accent" : "line"}
          className="group-hover:bg-accent/80 group-focus-visible:bg-accent"
          title={code("TX", posts.length - i)}
          badge={i === 0 ? <Badge tone="green">latest</Badge> : <Badge tone="muted">archived</Badge>}
          code={<time dateTime={e.date}>{fmtDate(e.date)}</time>}
        >
          <h3 className="font-serif text-[30px] leading-[1.05] tracking-[-0.01em] text-fg @md:text-[34px]">
            {e.title}
          </h3>
          {e.summary && <p className="mt-3 max-w-[60ch] text-[13px] leading-[1.75] text-muted">{e.summary}</p>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {e.tags.map((t) => (
                <Chip key={t}>#{t}</Chip>
              ))}
            </div>
            <span className="hud-label chamfer-sm inline-flex items-center gap-1.5 border border-green/50 px-2.5 py-1 text-green transition-colors group-hover:border-green group-hover:bg-green/10">
              decrypt · read
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={1.5} aria-hidden />
            </span>
          </div>
        </Shard>
      </EntryLink>
    </li>
  );
}

function Stash() {
  return (
    <Shard title="stash" code={`${stash.length} items`} badge={<Badge tone="yellow">misc</Badge>} bodyClassName="p-0">
      {stash.length === 0 ? (
        <p className="px-4 py-4 text-[13px] text-faint">empty. for now.</p>
      ) : (
        <ul>
          {stash.map((e, i) => (
            <li key={entryHref(e)} className="border-b border-line last:border-b-0">
              <EntryLink
                e={e}
                className="group aberrate relative grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 px-4 py-3 transition-colors hover:bg-accent/[0.06] @lg:grid-cols-[3.25rem_4.5rem_minmax(0,1fr)_auto]"
              >
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-[2px] bg-accent opacity-0 transition-opacity group-hover:opacity-100"
                />
                <span className="hud-label text-faint">{code("STH", i + 1)}</span>
                <span className={`hud-label hidden @lg:inline ${KIND_TONE[e.kind]}`}>{e.kind}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] text-fg">
                    <span className={`hud-label mr-2 @lg:hidden ${KIND_TONE[e.kind]}`}>{e.kind}</span>
                    {e.title}
                  </span>
                  {e.summary && <span className="block truncate text-[11.5px] text-faint">{e.summary}</span>}
                </span>
                <span className="flex items-center gap-2">
                  <time dateTime={e.date} className="hud-label hidden text-faint tabular-nums @md:inline">
                    {fmtDate(e.date)}
                  </time>
                  {e.href ? (
                    <ArrowUpRight
                      className="size-3.5 text-faint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                  ) : (
                    <ArrowRight
                      className="size-3.5 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                  )}
                </span>
              </EntryLink>
            </li>
          ))}
        </ul>
      )}
    </Shard>
  );
}

/** the readable version of blog.ts */
export function BlogIndex() {
  return (
    <div className="space-y-10">
      <section aria-labelledby="posts-title">
        <h2 id="posts-title" className="sr-only">
          posts
        </h2>
        <div className="flex items-baseline justify-between gap-4">
          <Prompt cmd="ls -t ~/blog" />
          <span className="hud-label shrink-0 text-faint tabular-nums">
            {posts.length} {posts.length === 1 ? "post" : "posts"}
          </span>
        </div>
        {posts.length === 0 ? (
          <Shard className="mt-6" title="transmissions" badge={<Badge tone="muted">idle</Badge>}>
            <p className="text-[13px] text-faint">no transmissions yet. check back.</p>
          </Shard>
        ) : (
          <ol className="mt-6 space-y-5">
            {posts.map((e, i) => (
              <Transmission key={entryHref(e)} e={e} i={i} />
            ))}
          </ol>
        )}
        {site.url && posts.length > 0 && (
          <p className="mt-5 text-[12px] text-faint">
            subscribe:{" "}
            <a href="/feed.xml" className="link">
              /feed.xml
            </a>
          </p>
        )}
      </section>

      <section aria-labelledby="stash-title">
        <h2 id="stash-title" className="sr-only">
          other stuff
        </h2>
        <Prompt cmd="ls ~/stash" className="mb-6" />
        <Stash />
        <p className="mt-4 text-[12px] text-faint">configs, notes, links: the stuff that isn&apos;t a whole post.</p>
      </section>
    </div>
  );
}
