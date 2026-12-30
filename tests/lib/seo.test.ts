import { describe, it, expect } from "vitest";
import { buildPageMetadata } from "@/lib/seo";
import type { Config } from "@/types/config";

const config: Config = {
  org: {
    name: "CircuitVerse",
    description: "Open-source digital circuit simulator",
    url: "https://cv-community-dashboard.netlify.app",
    logo_url: "https://example.com/logo.png",
  },
  meta: {
    title: "Leaderboard - CircuitVerse",
    description: "Default description",
    image_url: "https://example.com/image.png",
    site_url: "https://cv-community-dashboard.netlify.app",
    favicon_url: "https://example.com/favicon.ico",
  },
  leaderboard: {
    data_source: "https://github.com/CircuitVerse/leaderboard-data",
    roles: {},
  },
};

describe("buildPageMetadata", () => {
  it("builds per-page title, description, canonical, and social metadata", () => {
    const metadata = buildPageMetadata(config, {
      title: "People",
      description: "Meet the contributors",
      path: "/people/",
    });

    expect(metadata.title).toEqual({ absolute: "People | CircuitVerse" });
    expect(metadata.description).toBe("Meet the contributors");
    expect(metadata.alternates).toEqual({ canonical: "/people/" });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      siteName: "CircuitVerse",
      title: "People | CircuitVerse",
      description: "Meet the contributors",
      url: "https://cv-community-dashboard.netlify.app/people/",
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "People | CircuitVerse",
      description: "Meet the contributors",
    });
  });

  it("resolves the page URL when site_url has a trailing slash", () => {
    const metadata = buildPageMetadata(
      {
        ...config,
        meta: { ...config.meta, site_url: "https://example.org/" },
      },
      {
        title: "Analytics",
        description: "Metrics",
        path: "/analytics/",
      }
    );

    expect(metadata.openGraph?.url).toBe("https://example.org/analytics/");
  });

  it("resolves the home page URL without a path prefix", () => {
    const metadata = buildPageMetadata(config, {
      title: "Community Dashboard",
      description: "Overview",
      path: "/",
    });

    expect(metadata.openGraph?.url).toBe(
      "https://cv-community-dashboard.netlify.app/"
    );
  });

  it("throws when site_url is malformed", () => {
    expect(() =>
      buildPageMetadata(
        {
          ...config,
          meta: { ...config.meta, site_url: "not-a-valid-url" },
        },
        {
          title: "People",
          description: "Meet the contributors",
          path: "/people/",
        }
      )
    ).toThrow();
  });
});
