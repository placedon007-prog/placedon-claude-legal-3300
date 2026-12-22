import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  if (!origin || process.env.SITE_PUBLICATION_READY !== "true") return [];
  const pages = [
    "product", "solutions", "security", "integrations", "knowledge",
    "company", "corporate-intelligence", "technology", "briefing-room",
    "guides", "research-note", "blog-email", "blog-meeting", "press",
  ];
  return ["/", "/faq", "/pricing", ...pages.map(page => "/dashboard/" + page + ".html")]
    .map(path => ({ url: new URL(path, origin).href }));
}
