import Link from "next/link";
import { ArrowLeft, ArrowRight, ExternalLink, Filter } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import RelativeTime from "@/components/RelativeTime";
import {
  getActivityFeedData,
  getActivityFeedPage,
  getDateRangeError,
} from "@/lib/activity-feed";
import type { ActivityFeedFilters } from "@/lib/activity-feed";

type SearchParams = Record<string, string | string[] | undefined>;

function getSearchParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function getPageNumber(value: string | string[] | undefined): number {
  const parsed = Number.parseInt(getSearchParam(value), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function buildPageHref(filters: ActivityFeedFilters, page: number): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }

  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/feed/?${query}` : "/feed/";
}

export default async function ActivityFeedPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const filters: ActivityFeedFilters = {
    contributor: getSearchParam(params.contributor),
    repository: getSearchParam(params.repository),
    type: getSearchParam(params.type),
    startDate: getSearchParam(params.startDate),
    endDate: getSearchParam(params.endDate),
  };
  const feed = getActivityFeedData();
  const result = getActivityFeedPage(
    feed.activities,
    filters,
    getPageNumber(params.page),
  );
  const dateError = getDateRangeError(filters);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Community Activity
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
          Browse generated contributions across CircuitVerse repositories.
        </p>
      </header>

      <form
        action="/feed/"
        method="get"
        className="space-y-5 rounded-2xl border border-zinc-200 bg-white/70 p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 sm:p-6"
      >
        <div className="flex items-center gap-2 font-semibold">
          <Filter className="h-4 w-4 text-[#50B78B]" />
          Filter activity
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Contributor</span>
            <select
              name="contributor"
              defaultValue={filters.contributor}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All contributors</option>
              {feed.contributors.map((contributor) => (
                <option key={contributor} value={contributor}>
                  {contributor}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Repository</span>
            <select
              name="repository"
              defaultValue={filters.repository}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All repositories</option>
              {feed.repositories.map((repository) => (
                <option key={repository} value={repository}>
                  {repository}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Activity type</span>
            <select
              name="type"
              defaultValue={filters.type}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All activity types</option>
              {feed.types.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">From</span>
            <input
              type="date"
              name="startDate"
              defaultValue={filters.startDate}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium">To</span>
            <input
              type="date"
              name="endDate"
              defaultValue={filters.endDate}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit">Apply filters</Button>
          <Button asChild variant="outline">
            <Link href="/feed/">Clear filters</Link>
          </Button>
          {dateError && (
            <p role="alert" className="text-sm text-destructive">
              {dateError}
            </p>
          )}
        </div>
      </form>

      <section aria-live="polite" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Activity</h2>
          <p className="text-sm text-muted-foreground">
            {result.totalActivities.toLocaleString()}{" "}
            {result.totalActivities === 1 ? "activity" : "activities"}
          </p>
        </div>

        {result.activities.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
            <p className="font-medium">No activities match these filters.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try changing your filters or clearing them to see all activity.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {result.activities.map((activity) => (
                <li
                  key={activity.id}
                  className="flex items-center gap-3 p-4 transition-colors hover:bg-zinc-50 dark:hover:bg-white/5 sm:gap-4"
                >
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage src={activity.avatarUrl ?? undefined} />
                    <AvatarFallback>
                      {activity.contributor.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{activity.type}</Badge>
                      {activity.repository && (
                        <Badge variant="secondary">{activity.repository}</Badge>
                      )}
                      {activity.points > 0 && (
                        <span className="text-xs text-muted-foreground">
                          +{activity.points} pts
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm font-medium">
                      {activity.title ?? "Untitled activity"}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Link
                        href={`https://github.com/${activity.contributor}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#50B78B] hover:underline"
                      >
                        {activity.contributorName ?? activity.contributor}
                      </Link>
                      <span aria-hidden="true">·</span>
                      <RelativeTime date={new Date(activity.occurredAt)} />
                    </div>
                  </div>
                  {activity.link && (
                    <Link
                      href={activity.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${activity.title ?? "activity"} on GitHub`}
                      className="shrink-0 rounded-md p-2 text-muted-foreground hover:text-[#50B78B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#50B78B]"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.pageCount > 1 && (
          <nav
            aria-label="Activity feed pagination"
            className="flex items-center justify-between gap-4"
          >
            {result.page > 1 ? (
              <Button asChild variant="outline">
                <Link href={buildPageHref(filters, result.page - 1)}>
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </Link>
              </Button>
            ) : (
              <Button disabled variant="outline">
                <ArrowLeft className="h-4 w-4" />
                Previous
              </Button>
            )}
            <span className="text-sm text-muted-foreground">
              Page {result.page} of {result.pageCount}
            </span>
            {result.page < result.pageCount ? (
              <Button asChild variant="outline">
                <Link href={buildPageHref(filters, result.page + 1)}>
                  Next
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button disabled variant="outline">
                Next
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
