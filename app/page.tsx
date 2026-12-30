import type { Metadata } from "next";
import {
  ActivityGroup,
  getMonthlyActivityBuckets,
  getPreviousMonthActivityCount,
  getRecentActivitiesGroupedByType,
  getReposOverview,
} from "@/lib/db";
import { getConfig } from "@/lib/config";
import { buildPageMetadata } from "@/lib/seo";
import HomeDashboard from "@/components/home-dashboard";

const config = getConfig();

export const metadata: Metadata = buildPageMetadata(config, {
  title: "Community Dashboard",
  description: config.org.description,
  path: "/",
});

export default async function Home() {
  const totalCount = (groups: ActivityGroup[]) =>
    groups.reduce((sum, g) => sum + g.activities.length, 0);

  const week = await getRecentActivitiesGroupedByType("week");
  const month = await getRecentActivitiesGroupedByType("month");
  const previousMonthCount = await getPreviousMonthActivityCount();
  const bucketData = await getMonthlyActivityBuckets();

  const reposOverview = await getReposOverview();

  const overviewData = {
    totalMonth: totalCount(month),
    week,
    month,
    previousMonthCount,
    bucketData,
    config,
    reposData: {
      reposOverview
    }
  };

  // 3. Pass data to the interactive dashboard
  return <HomeDashboard overviewData={overviewData} />;
}