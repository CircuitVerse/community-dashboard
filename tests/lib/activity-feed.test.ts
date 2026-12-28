import { describe, expect, it } from "vitest";
import {
  ActivityFeedFilters,
  FeedActivity,
  getActivityFeedPage,
  getDateRangeError,
} from "@/lib/activity-feed";

const emptyFilters: ActivityFeedFilters = {
  contributor: "",
  repository: "",
  type: "",
  startDate: "",
  endDate: "",
};

function makeActivity(
  id: string,
  overrides: Partial<FeedActivity> = {},
): FeedActivity {
  return {
    id,
    contributor: "alice",
    contributorName: "Alice",
    avatarUrl: null,
    type: "PR opened",
    occurredAt: "2026-06-15T12:00:00.000Z",
    title: id,
    link: null,
    repository: "community-dashboard",
    points: 2,
    ...overrides,
  };
}

describe("getActivityFeedPage", () => {
  it("filters by contributor, repository, type, and inclusive date range", () => {
    const activities = [
      makeActivity("before", { occurredAt: "2026-06-09T23:59:59.000Z" }),
      makeActivity("start", {
        occurredAt: "2026-06-10T00:00:00.000Z",
        type: "PR merged",
      }),
      makeActivity("inside", {
        occurredAt: "2026-06-15T12:00:00.000Z",
        contributor: "bob",
        repository: "cv-frontend-vue",
      }),
      makeActivity("end", { occurredAt: "2026-06-20T23:59:59.000Z" }),
      makeActivity("after", { occurredAt: "2026-06-21T00:00:00.000Z" }),
    ];

    const result = getActivityFeedPage(
      activities,
      {
        ...emptyFilters,
        contributor: "alice",
        repository: "community-dashboard",
        type: "PR opened",
        startDate: "2026-06-10",
        endDate: "2026-06-20",
      },
      1,
    );

    expect(result.activities.map((activity) => activity.id)).toEqual(["end"]);
    expect(result.totalActivities).toBe(1);
  });

  it("sorts newest first and clamps requested pages to the available range", () => {
    const activities = [
      makeActivity("old", { occurredAt: "2026-06-13T12:00:00.000Z" }),
      makeActivity("new", { occurredAt: "2026-06-15T12:00:00.000Z" }),
      makeActivity("middle", { occurredAt: "2026-06-14T12:00:00.000Z" }),
    ];

    const lastPage = getActivityFeedPage(activities, emptyFilters, 99, 2);
    const firstPage = getActivityFeedPage(activities, emptyFilters, 0, 2);

    expect(lastPage.page).toBe(2);
    expect(lastPage.activities.map((activity) => activity.id)).toEqual(["old"]);
    expect(firstPage.page).toBe(1);
    expect(firstPage.activities.map((activity) => activity.id)).toEqual([
      "new",
      "middle",
    ]);
  });

  it("returns no results and a validation message for invalid date ranges", () => {
    const filters = {
      ...emptyFilters,
      startDate: "2026-06-21",
      endDate: "2026-06-20",
    };

    expect(getDateRangeError(filters)).toBe(
      "The start date must be on or before the end date.",
    );
    expect(
      getActivityFeedPage([makeActivity("activity")], filters, 1).activities,
    ).toEqual([]);
  });
});
