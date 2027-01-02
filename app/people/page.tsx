import type { Metadata } from "next";
import { getConfig } from "@/lib/config";
import { buildPageMetadata } from "@/lib/seo";
import PeopleClient from "@/components/people/PeopleClient";

const config = getConfig();

export const metadata: Metadata = buildPageMetadata(config, {
  title: "People",
  description: `Meet the ${config.org.name} core team, alumni, and community contributors.`,
  path: "/people/",
});

export default function PeoplePage() {
  return <PeopleClient />;
}
