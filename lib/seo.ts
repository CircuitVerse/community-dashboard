import type { Metadata } from "next";
import type { Config } from "@/types/config";

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
}

function toAbsoluteUrl(siteUrl: string, path: string): string {
  const baseUrl = siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`;
  return new URL(path.replace(/^\//, ""), baseUrl).toString();
}

export function buildPageMetadata(
  config: Config,
  { title, description, path }: PageMetadataOptions
): Metadata {
  const fullTitle = `${title} | ${config.org.name}`;
  const url = toAbsoluteUrl(config.meta.site_url, path);

  return {
    title: { absolute: fullTitle },
    description,
    alternates: {
      canonical: path,
    },
    openGraph: {
      type: "website",
      siteName: config.org.name,
      title: fullTitle,
      description,
      url,
      images: [{ url: config.meta.image_url }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [config.meta.image_url],
    },
  };
}
