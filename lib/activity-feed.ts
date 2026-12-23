import fs from "fs";
import path from "path";

export type FeedActivity = {
  id: string;
  contributor: string;
  contributorName: string | null;
  avatarUrl: string | null;
  type: string;
  occurredAt: string;
  title: string | null;
  link: string | null;
  repository: string | null;
  points: number;
};

export type ActivityFeedFilters = {
  contributor: string;
  repository: string;
  type: string;
  startDate: string;
  endDate: string;
};

type RawActivity = {
  type: string;
  occured_at: string;
  title?: string | null;
  link?: string | null;
  points: number;
};

type YearEntry = {
  username: string;
  name: string | null;
  avatar_url: string | null;
  raw_activities: RawActivity[];
};

type YearData = {
  entries: YearEntry[];
};

export type ActivityFeedData = {
  activities: FeedActivity[];
  contributors: string[];
  repositories: string[];
  types: string[];
};

export type ActivityFeedPage = {
  activities: FeedActivity[];
  page: number;
  pageCount: number;
  totalActivities: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isRawActivity(value: unknown): value is RawActivity {
  if (!isRecord(value)) return false;

  return (
    typeof value.type === "string" &&
    typeof value.occured_at === "string" &&
    Number.isFinite(Date.parse(value.occured_at)) &&
    (value.title === undefined || isNullableString(value.title)) &&
    (value.link === undefined || isNullableString(value.link)) &&
    typeof value.points === "number"
  );
}

function isYearEntry(value: unknown): value is YearEntry {
  if (!isRecord(value) || !Array.isArray(value.raw_activities)) return false;

  return (
    typeof value.username === "string" &&
    isNullableString(value.name) &&
    isNullableString(value.avatar_url) &&
    value.raw_activities.every(isRawActivity)
  );
}

function isYearData(value: unknown): value is YearData {
  return (
    isRecord(value) &&
    Array.isArray(value.entries) &&
    value.entries.every(isYearEntry)
  );
}

function getRepositoryName(link: string | null | undefined): string | null {
  const match = link?.match(/^https?:\/\/github\.com\/[^/]+\/([^/?#]+)/i);
  return match?.[1] ?? null;
}

export function getActivityFeedData(): ActivityFeedData {
  const filePath = path.join(process.cwd(), "public", "leaderboard", "year.json");
  const parsedData: unknown = JSON.parse(fs.readFileSync(filePath, "utf-8"));

  if (!isYearData(parsedData)) {
    throw new Error(`Invalid activity feed data in ${filePath}`);
  }

  const activities = parsedData.entries.flatMap((entry, entryIndex) =>
    entry.raw_activities.map((activity, activityIndex) => ({
      id: `${entry.username}-${entryIndex}-${activityIndex}`,
      contributor: entry.username,
      contributorName: entry.name,
      avatarUrl: entry.avatar_url,
      type: activity.type,
      occurredAt: activity.occured_at,
      title: activity.title ?? null,
      link: activity.link ?? null,
      repository: getRepositoryName(activity.link),
      points: activity.points,
    })),
  );

  return {
    activities,
    contributors: [...new Set(activities.map((activity) => activity.contributor))].sort(
      (a, b) => a.localeCompare(b),
    ),
    repositories: [
      ...new Set(
        activities.flatMap((activity) =>
          activity.repository ? [activity.repository] : [],
        ),
      ),
    ].sort((a, b) => a.localeCompare(b)),
    types: [...new Set(activities.map((activity) => activity.type))].sort(
      (a, b) => a.localeCompare(b),
    ),
  };
}

function parseDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return null;
  return new Date(timestamp).toISOString().slice(0, 10) === value ? timestamp : null;
}

export function getDateRangeError(filters: ActivityFeedFilters): string | null {
  const start = filters.startDate ? parseDate(filters.startDate) : null;
  const end = filters.endDate ? parseDate(filters.endDate) : null;

  if (filters.startDate && start === null) return "Enter a valid start date.";
  if (filters.endDate && end === null) return "Enter a valid end date.";
  if (start !== null && end !== null && start > end) {
    return "The start date must be on or before the end date.";
  }

  return null;
}

export function getActivityFeedPage(
  activities: FeedActivity[],
  filters: ActivityFeedFilters,
  requestedPage: number,
  pageSize = 20,
): ActivityFeedPage {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new RangeError("Activity feed page size must be a positive integer.");
  }

  const dateRangeError = getDateRangeError(filters);
  const start = filters.startDate ? parseDate(filters.startDate) : null;
  const end = filters.endDate ? parseDate(filters.endDate) : null;
  const endExclusive = end === null ? null : end + 24 * 60 * 60 * 1000;

  const filteredActivities = (dateRangeError
    ? []
    : activities.filter((activity) => {
        const timestamp = Date.parse(activity.occurredAt);
        return (
          (!filters.contributor || activity.contributor === filters.contributor) &&
          (!filters.repository || activity.repository === filters.repository) &&
          (!filters.type || activity.type === filters.type) &&
          (start === null || timestamp >= start) &&
          (endExclusive === null || timestamp < endExclusive)
        );
      })
  ).sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));

  const pageCount = Math.max(1, Math.ceil(filteredActivities.length / pageSize));
  const page = Number.isFinite(requestedPage)
    ? Math.min(Math.max(1, Math.floor(requestedPage)), pageCount)
    : 1;
  const startIndex = (page - 1) * pageSize;

  return {
    activities: filteredActivities.slice(startIndex, startIndex + pageSize),
    page,
    pageCount,
    totalActivities: filteredActivities.length,
  };
}
