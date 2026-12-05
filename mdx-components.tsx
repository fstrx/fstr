import type { MDXComponents } from "mdx/types";
import { isValidElement } from "react";
import { highlight } from "@/lib/highlight";

/**
 * How markdown in content/posts/*.mdx renders: terminal-flavoured prose.
 * Required by @next/mdx in the app router.
 */

const TS_LIKE = new Set(["ts", "tsx", "js", "jsx", "typescript", "javascript", "json", "toml"]);
const RUST = new Set(["rust", "rs"]);
const CPP = new Set(["cpp", "c++", "cc", "c", "h", "hpp", "objc", "objective-c"]);

function CodeBlock({ lang, source }: { lang: string; source: string }) {
  const lines = RUST.has(lang)
    ? highlight(source, "rust")
    : CPP.has(lang)
      ? highlight(source, "cpp")
      : TS_LIKE.has(lang)
      ? highlight(source, "ts")
      : source.split("\n").map((l) => (l ? [{ type: "plain" as const, value: l }] : []));
  return (
    <figure className="chamfer my-7 bg-line-strong p-px">
      <div className="chamfer bg-surface">
        <figcaption className="flex items-center gap-2 border-b border-line px-4 py-1.5">
          <span aria-hidden className="h-2.5 w-[3px] bg-accent" />
          <span className="hud-label text-faint">{lang || "text"}</span>
          <span aria-hidden className="hatch-faint h-2 flex-1" />
          <span className="hud-label text-faint">{lines.length} ln</span>
        </figcaption>
        <pre className="scroll-quiet overflow-x-auto py-3 text-[12.5px] leading-[1.7]">
          <code>
            {lines.map((tokens, i) => (
              <span key={i} className="flex">
                <span aria-hidden className="w-10 shrink-0 pr-3 text-right text-faint select-none">
                  {i + 1}
                </span>
                <span className="pr-4 whitespace-pre">
                  {tokens.map((t, j) => (
                    <span key={j} className={`tok-${t.type}`}>
                      {t.value}
                    </span>
                  ))}
                  {tokens.length === 0 && "​"}
                </span>
              </span>
            ))}
          </code>
        </pre>
      </div>
    </figure>
  );
}

const components: MDXComponents = {
  h2: ({ children }) => (
    <h2 className="mt-12 mb-4 flex items-baseline gap-2 text-[16px] font-medium text-fg">
      <span aria-hidden className="neon-text text-accent">
        ##
      </span>
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-8 mb-3 flex items-baseline gap-2 text-[14px] font-medium text-fg">
      <span aria-hidden className="text-accent/70">
        ###
      </span>
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="my-4 text-[14px] leading-[1.85] text-muted">{children}</p>,
  a: ({ href = "", children }) => {
    const external = /^https?:/.test(href);
    return (
      <a href={href} className="link" {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  },
  strong: ({ children }) => <strong className="font-medium text-fg">{children}</strong>,
  em: ({ children }) => <em className="text-fg italic">{children}</em>,
  ul: ({ children }) => <ul className="my-4 space-y-1.5 text-[14px] leading-[1.75] text-muted">{children}</ul>,
  ol: ({ children }) => (
    <ol className="my-4 list-decimal space-y-1.5 pl-6 text-[14px] leading-[1.75] text-muted marker:text-accent">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="relative pl-5 [ol>&]:pl-1">
      <span aria-hidden className="absolute left-0 text-accent [ol>li>&]:hidden">
        ›
      </span>
      {children}
    </li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-6 border-l-2 border-accent/70 bg-accent/[0.04] px-4 py-1 [&_p]:text-fg/90">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="scroll-quiet my-7 overflow-x-auto border border-line-strong">
      {/* every column but the last stays on one line (hashes, dates, ids) and the wrapper scrolls
          sideways when the table is wider than the post, instead of cells crushing into slivers.
          an all-empty header row is hidden. */}
      <table className="w-full border-collapse text-left text-[13px] [&_code]:whitespace-nowrap [&_code]:[overflow-wrap:normal] [&_thead:not(:has(th:not(:empty)))]:hidden [&_td:last-child]:min-w-[14rem] [&_td:not(:last-child)]:whitespace-nowrap [&_th]:whitespace-nowrap">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-raised">{children}</thead>,
  th: ({ children }) => <th className="hud-label border-b border-line-strong px-4 py-2 text-faint">{children}</th>,
  td: ({ children }) => <td className="border-b border-line px-4 py-2.5 align-top text-muted">{children}</td>,
  hr: () => (
    <hr aria-hidden className="my-10 h-2 border-0 bg-[repeating-linear-gradient(90deg,var(--line-strong)_0_6px,transparent_6px_10px)]" />
  ),
  code: ({ children }) => (
    // long identifiers / hashes wrap instead of pushing the page sideways on phones
    <code className="border border-line bg-raised px-1 py-px text-[0.92em] text-yellow [overflow-wrap:anywhere]">
      {children}
    </code>
  ),
  pre: ({ children }) => {
    if (!isValidElement<{ className?: string; children?: unknown }>(children)) return <pre>{children}</pre>;
    const lang = (children.props.className ?? "").replace(/^language-/, "");
    const source = String(children.props.children ?? "").replace(/\n$/, "");
    return <CodeBlock lang={lang} source={source} />;
  },
};

export function useMDXComponents(): MDXComponents {
  return components;
}
