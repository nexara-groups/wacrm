import type { Metadata } from "next";

interface GenerateMetadataProps {
  title: string;
  description: string;
  path: string;
  ogImage?: string;
  keywords?: string[];
}

/**
 * Standardized SEO metadata generator for Nexara modules.
 */
export function generateMetadata({
  title,
  description,
  path,
  ogImage,
  keywords,
}: GenerateMetadataProps): Metadata {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://wacrm.nexaragroups.com";
  const normalizedPath = path.replace(/^\//, "");
  const url = `${baseUrl}/${normalizedPath}`.replace(/\/$/, "") || baseUrl;
  const defaultImage = `${baseUrl}/brand/og-image.png`;

  return {
    title,
    description,
    keywords: keywords || ["Nexara", "Nexara WACRM", "WhatsApp CRM", "Nexara Groups"],
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "website",
      siteName: "Nexara WACRM",
      title,
      description,
      url,
      images: [
        {
          url: ogImage || defaultImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage || defaultImage],
    },
    robots: {
      index: false,
      follow: false,
    },
  };
}
