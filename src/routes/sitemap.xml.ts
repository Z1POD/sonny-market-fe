import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { API_BASE_URL } from "@/shared/api/client";

const BASE_URL = "";

interface SitemapEntry {
  path: string;
  changefreq?: "weekly" | "monthly";
  priority?: string;
}

export const Route = createFileRoute("/sitemap/xml")({
  server: {
    handlers: {
      GET: async () => {
        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "weekly", priority: "1.0" },
          { path: "/marketplace", changefreq: "weekly", priority: "0.9" },
          { path: "/login", changefreq: "monthly", priority: "0.5" },
        ];

        // Creator storefronts: every owner with a published piece (best effort — a failure just omits them).
        try {
          const res = await fetch(`${API_BASE_URL}/products/published/?page_size=100`);
          if (res.ok) {
            const body = (await res.json()) as { results?: { owner?: { id?: string | number } }[] };
            const ids = new Set((body.results ?? []).map((r) => r.owner?.id).filter((v) => v != null).map(String));
            for (const id of ids) entries.push({ path: `/store/${encodeURIComponent(id)}`, changefreq: "weekly", priority: "0.6" });
          }
        } catch {
          /* ignore */
        }

        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
