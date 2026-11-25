import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { local } from "@/content/writing";

export default function sitemap(): MetadataRoute.Sitemap {
  // sitemaps need absolute urls; empty until NEXT_PUBLIC_SITE_URL is set
  if (!site.url) return [];
  return [
    { url: site.url, lastModified: site.updated, changeFrequency: "monthly", priority: 1 },
    ...local.map((e) => ({
      url: new URL(`/blog/${e.slug}`, site.url).toString(),
      lastModified: e.date,
      changeFrequency: "yearly" as const,
      priority: 0.7,
    })),
  ];
}
