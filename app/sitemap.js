import { SITE_URL } from "@/lib/site";

export default function sitemap() {
  return [
    {
      url: SITE_URL,
      lastModified: "2026-09-10",
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: "2026-09-10",
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];
}
