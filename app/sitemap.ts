import type { MetadataRoute } from "next";
import { getConfig } from "@/lib/config";

const ROUTES = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/leaderboard/week/", changeFrequency: "daily", priority: 0.7 },
  { path: "/leaderboard/month/", changeFrequency: "daily", priority: 0.8 },
  { path: "/leaderboard/year/", changeFrequency: "daily", priority: 0.7 },
  { path: "/people/", changeFrequency: "daily", priority: 0.8 },
  { path: "/releases/", changeFrequency: "weekly", priority: 0.6 },
  { path: "/analytics/", changeFrequency: "daily", priority: 0.7 },
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const config = getConfig();
  const baseUrl = config.meta.site_url.replace(/\/$/, "");

  return ROUTES.map((route) => ({
    url: `${baseUrl}${route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
