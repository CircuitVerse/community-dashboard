import type { Metadata } from "next";
import { getReleases } from "@/lib/releases";
import { getConfig } from "@/lib/config";
import { buildPageMetadata } from "@/lib/seo";
import ReleasesClient from "@/components/Releases/ReleasesClient";

const config = getConfig();

export const metadata: Metadata = buildPageMetadata(config, {
  title: "Releases",
  description: `Celebrating contributors across ${config.org.name} releases.`,
  path: "/releases/",
});

export default async function ReleasesPage() {
  const releases = await getReleases();

  return (
    // MERGED: Added 'w-full' from main, kept 'pb-32' and 'space-y-6' from your fix
    <div className="mx-auto w-full max-w-5xl px-4 pt-10 pb-32 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[#50B78B]">
          Releases
        </h1>
        <p className="text-sm text-zinc-500 mt-1">
          Celebrating contributors across CircuitVerse releases
        </p>
      </div>

      <ReleasesClient releases={releases} />
    </div>
  );
}