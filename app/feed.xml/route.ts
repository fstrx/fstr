import { site } from "@/content/site";
import { local } from "@/content/writing";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** RSS 2.0 for posts. Needs absolute urls, so it 404s until NEXT_PUBLIC_SITE_URL is set. */
export function GET() {
  if (!site.url) return new Response("feed disabled: NEXT_PUBLIC_SITE_URL is not set\n", { status: 404 });

  const abs = (p: string) => new URL(p, site.url).toString();
  const items = local.map((e) => {
    const url = abs(`/blog/${e.slug}`);
    return [
      `    <item>`,
      `      <title>${esc(e.title)}</title>`,
      `      <link>${url}</link>`,
      `      <guid isPermaLink="true">${url}</guid>`,
      `      <pubDate>${new Date(`${e.date.length === 7 ? `${e.date}-01` : e.date}T00:00:00+05:30`).toUTCString()}</pubDate>`,
      ...(e.summary ? [`      <description>${esc(e.summary)}</description>`] : []),
      ...e.tags.map((t) => `      <category>${esc(t)}</category>`),
      `    </item>`,
    ].join("\n");
  });

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">`,
    `  <channel>`,
    `    <title>${esc(`${site.name.toLowerCase()} — ${site.alias}`)}</title>`,
    `    <link>${abs("/")}</link>`,
    `    <description>${esc(site.description)}</description>`,
    `    <language>en</language>`,
    `    <atom:link href="${abs("/feed.xml")}" rel="self" type="application/rss+xml"/>`,
    ...items,
    `  </channel>`,
    `</rss>`,
  ].join("\n");

  return new Response(xml + "\n", { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}
