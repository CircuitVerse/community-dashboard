import type { Metadata } from "next";
import { getConfig } from "@/lib/config";
import { buildPageMetadata } from "@/lib/seo";

const config = getConfig();

export const metadata: Metadata = buildPageMetadata(config, {
  title: "Leaderboard",
  description: `Weekly, monthly, and yearly open-source contributor leaderboard for ${config.org.name}.`,
  path: "/leaderboard/month/",
});

export default function LeaderboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
