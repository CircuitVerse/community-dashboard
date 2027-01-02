import { describe, it, expect } from "vitest";
import { getActivityCount, sortEntries } from "@/lib/leaderboard";
import {
  createReviewTracker,
  extractExistingReviews,
  REVIEW_POINTS,
  selectLatestReviewActivities,
} from "@/lib/reviewScoring";
import type { LeaderboardEntry } from "@/components/Leaderboard/LeaderboardCard";

describe("PR Review Scoring & Leaderboard Sorting", () => {
  it("accepts valid reviews and rejects bots, self-reviews, invalid states, and duplicates", () => {
    const shouldCountReview = createReviewTracker();

    const validReview = {
      reviewer: { login: "alice", type: "User" },
      prAuthor: "bob",
      repo: "app",
      prNumber: 1,
      state: "APPROVED",
    };

    expect(shouldCountReview(validReview)).toBe(true);

    // Same reviewer with different capitalization on the same PR
    expect(
      shouldCountReview({
        ...validReview,
        reviewer: { login: "ALICE", type: "User" },
      }),
    ).toBe(false);

    // Duplicate review by the same reviewer on the same PR
    expect(
      shouldCountReview({ ...validReview, state: "CHANGES_REQUESTED" }),
    ).toBe(false);

    // Same reviewer on a different PR
    expect(shouldCountReview({ ...validReview, prNumber: 2 })).toBe(true);

    // Bot review
    expect(
      shouldCountReview({
        ...validReview,
        reviewer: { login: "dependabot[bot]", type: "Bot" },
      }),
    ).toBe(false);

    // Self-review
    expect(
      shouldCountReview({
        ...validReview,
        reviewer: { login: "bob", type: "User" },
      }),
    ).toBe(false);

    // Self-review should also be rejected when username casing differs
    expect(
      shouldCountReview({
        ...validReview,
        reviewer: { login: "BOB", type: "User" },
      }),
    ).toBe(false);

    // Comment-only review using a fresh tracker
    const shouldCountComment = createReviewTracker();

    expect(shouldCountComment({ ...validReview, state: "COMMENTED" })).toBe(
      false,
    );

    // Changes requested review should qualify
    const shouldCountChangesRequested = createReviewTracker();

    expect(
      shouldCountChangesRequested({
        ...validReview,
        state: "CHANGES_REQUESTED",
      }),
    ).toBe(true);
  });
  it("allows different reviewers to earn credit for the same PR", () => {
    const shouldCountReview = createReviewTracker();

    const firstReview = {
      reviewer: { login: "alice", type: "User" },
      prAuthor: "bob",
      repo: "app",
      prNumber: 123,
      state: "APPROVED",
    };

    const secondReview = {
      ...firstReview,
      reviewer: { login: "charlie", type: "User" },
    };

    expect(shouldCountReview(firstReview)).toBe(true);
    expect(shouldCountReview(secondReview)).toBe(true);
  });
  it("keeps only the latest review for the same repository and PR", () => {
    const since = new Date("2026-01-01T00:00:00Z");
    const activities = [
      {
        type: "Review submitted",
        link: "https://github.com/CircuitVerse/app/pull/123",
        occured_at: "2026-02-01T10:00:00Z",
      },
      {
        type: "Review submitted",
        link: "https://github.com/CircuitVerse/app/pull/123",
        occured_at: "2026-03-01T10:00:00Z",
      },
    ];

    expect(selectLatestReviewActivities(activities, since)).toEqual([
      activities[1],
    ]);
  });

  it("keeps reviews for different PRs", () => {
    const since = new Date("2026-01-01T00:00:00Z");

    const activities = [
      {
        type: "Review submitted",
        link: "https://github.com/CircuitVerse/app/pull/123",
        occured_at: "2026-02-01T10:00:00Z",
      },
      {
        type: "Review submitted",
        link: "https://github.com/CircuitVerse/app/pull/456",
        occured_at: "2026-03-01T10:00:00Z",
      },
    ];

    expect(selectLatestReviewActivities(activities, since)).toEqual(activities);
  });

  it("keeps reviews from different repository owners separate", () => {
    const since = new Date("2026-01-01T00:00:00Z");

    const activities = [
      {
        type: "Review submitted",
        link: "https://github.com/CircuitVerse/app/pull/123",
        occured_at: "2026-02-01T10:00:00Z",
      },
      {
        type: "Review submitted",
        link: "https://github.com/OtherOrg/app/pull/123",
        occured_at: "2026-03-01T10:00:00Z",
      },
    ];

    expect(selectLatestReviewActivities(activities, since)).toEqual(activities);
  });

  it("ignores reviews outside the rolling window", () => {
    const since = new Date("2026-01-01T00:00:00Z");

    const activities = [
      {
        type: "Review submitted",
        link: "https://github.com/CircuitVerse/app/pull/123",
        occured_at: "2025-12-31T23:59:59Z",
      },
    ];

    expect(selectLatestReviewActivities(activities, since)).toEqual([]);
  });

  it("ignores malformed review links", () => {
    const since = new Date("2026-01-01T00:00:00Z");

    const activities = [
      {
        type: "Review submitted",
        link: "not-a-valid-pull-request-link",
        occured_at: "2026-02-01T10:00:00Z",
      },
    ];

    expect(selectLatestReviewActivities(activities, since)).toEqual([]);
  });
  it("ignores reviews with invalid timestamps", () => {
  const since = new Date("2026-01-01T00:00:00Z");

  const activities = [
    {
      type: "Review submitted",
      link: "https://github.com/CircuitVerse/app/pull/123",
      occured_at: "invalid-date",
    },
  ];

  expect(selectLatestReviewActivities(activities, since)).toEqual([]);
});

  it("does not count reviews already present in existing activities", () => {
    const shouldCountReview = createReviewTracker([
      {
        reviewer: "alice",
        repo: "app",
        prNumber: 1,
      },
    ]);

    expect(
      shouldCountReview({
        reviewer: { login: "Alice", type: "User" },
        prAuthor: "bob",
        repo: "APP",
        prNumber: 1,
        state: "APPROVED",
      }),
    ).toBe(false);

    expect(
      shouldCountReview({
        reviewer: { login: "alice", type: "User" },
        prAuthor: "bob",
        repo: "app",
        prNumber: 2,
        state: "APPROVED",
      }),
    ).toBe(true);
  });
  it("only extracts existing reviews within the rolling review window", () => {
    const since = new Date("2026-01-01T00:00:00Z");

    const existingReviews = extractExistingReviews(
      [
        {
          username: "Alice",
          raw_activities: [
            {
              type: "Review submitted",
              link: "https://github.com/CircuitVerse/app/pull/123",
              occured_at: "2026-01-15T10:00:00Z",
            },
            {
              type: "Review submitted",
              link: "https://github.com/CircuitVerse/app/pull/456",
              occured_at: "2025-12-15T10:00:00Z",
            },
          ],
        },
      ],
      since,
    );

    expect(existingReviews).toEqual([
      {
        reviewer: "Alice",
        repo: "app",
        prNumber: 123,
      },
    ]);

    const shouldCountReview = createReviewTracker(existingReviews);

    expect(
      shouldCountReview({
        reviewer: { login: "alice", type: "User" },
        prAuthor: "bob",
        repo: "app",
        prNumber: 123,
        state: "APPROVED",
      }),
    ).toBe(false);

    expect(
      shouldCountReview({
        reviewer: { login: "alice", type: "User" },
        prAuthor: "bob",
        repo: "app",
        prNumber: 456,
        state: "APPROVED",
      }),
    ).toBe(true);
  });
  it("assigns four points per qualifying review", () => {
    expect(REVIEW_POINTS).toBe(4);
  });

  it("reads Review submitted count via getActivityCount", () => {
    const entry: LeaderboardEntry = {
      username: "alice",
      name: "Alice",
      avatar_url: null,
      total_points: 12,
      activity_breakdown: {
        "Review submitted": { count: 3, points: 12 },
      },
    };

    expect(getActivityCount(entry, "Review submitted")).toBe(3);
    expect(getActivityCount(entry, "PR merged")).toBe(0);
  });

  it("sorts leaderboard entries by reviews count, then total_points, then username", () => {
    const entries: LeaderboardEntry[] = [
      {
        username: "bob",
        name: "Bob",
        avatar_url: null,
        total_points: 20,
        activity_breakdown: { "Review submitted": { count: 1, points: 4 } },
      },
      {
        username: "alice",
        name: "Alice",
        avatar_url: null,
        total_points: 12,
        activity_breakdown: { "Review submitted": { count: 3, points: 12 } },
      },
      {
        username: "charlie",
        name: "Charlie",
        avatar_url: null,
        total_points: 16,
        activity_breakdown: { "Review submitted": { count: 3, points: 12 } },
      },
      {
        username: "david",
        name: "David",
        avatar_url: null,
        total_points: 12,
        activity_breakdown: { "Review submitted": { count: 3, points: 12 } },
      },
    ];

    const sorted = sortEntries(entries, "reviews");
    expect(sorted.map((e) => e.username)).toEqual([
      "charlie",
      "alice",
      "david",
      "bob",
    ]);
  });
});
