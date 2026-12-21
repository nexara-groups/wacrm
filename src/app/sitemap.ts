import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://wacrm.nexaragroups.com";
  return [
    { url: `${base}/login`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/dashboard`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/settings/whatsapp`, changeFrequency: "weekly", priority: 0.5 },
  ];
}
