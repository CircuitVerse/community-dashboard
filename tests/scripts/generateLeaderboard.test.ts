import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchIssueTriagingActivities,
  generateYear,
  processIssueTriagingEvents,
  type Contributor,
} from "@/scripts/generateLeaderboard";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "x-ratelimit-remaining": "1000",
    },
  });
}

function makeLabeledEvent(id: number, createdAt: string, label = "bug", login = "triager") {
  return {
    id,
    event: "labeled",
    actor: { login, type: "User", avatar_url: `https://github.com/${login}.png` },
    created_at: createdAt,
    label: { name: label },
  };
}

describe("generateLeaderboard paginated issue-event scan", () => {
  const originalToken = process.env.GITHUB_TOKEN;
  let tmpDir: string;

  beforeEach(() => {
    process.env.GITHUB_TOKEN = "test-token";
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "leaderboard-test-"));
    vi.spyOn(process, "cwd").mockReturnValue(tmpDir);
    const realSetTimeout = globalThis.setTimeout;
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((
      cb: (...args: unknown[]) => void,
      ms?: number,
      ...args: unknown[]
    ) => {
      if (ms === 2500 || ms === 1000 || ms === 500 || ms === 400 || ms === 300 || ms === 200) {
        queueMicrotask(() => cb(...args));
        return 0 as unknown as NodeJS.Timeout;
      }
      return realSetTimeout(cb, ms, ...args);
    }) as typeof setTimeout);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalToken === undefined) {
      delete process.env.GITHUB_TOKEN;
    } else {
      process.env.GITHUB_TOKEN = originalToken;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("propagates failure when page 1 succeeds and page 2 fails in processIssueTriagingEvents", async () => {
    const page1Events = Array.from({ length: 100 }, (_, i) =>
      makeLabeledEvent(1000 + i, "2026-06-10T10:00:00Z")
    );

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      const parsed = new URL(url);
      if (parsed.pathname.endsWith("/issues/42/events") && parsed.searchParams.get("page") === "1") {
        return jsonResponse(page1Events);
      }
      if (parsed.pathname.endsWith("/issues/42/events") && parsed.searchParams.get("page") === "2") {
        return jsonResponse({ message: "Internal Server Error" }, 500);
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    const users = new Map<string, Contributor>();
    const since = new Date("2026-06-01T00:00:00Z");
    const now = new Date("2026-06-20T00:00:00Z");

    await expect(
      processIssueTriagingEvents(
        users,
        {
          user: { login: "author", type: "User" },
          title: "Test issue",
          html_url: "https://github.com/CircuitVerse/community-dashboard/issues/42",
          created_at: "2026-06-02T00:00:00Z",
        },
        since,
        now
      )
    ).rejects.toThrow("GitHub API 500");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(users.size).toBe(0);
  });

  it("propagates paginated issue-event failure out of fetchIssueTriagingActivities", async () => {
    const page1Events = Array.from({ length: 100 }, (_, i) =>
      makeLabeledEvent(2000 + i, "2026-06-10T10:00:00Z")
    );

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      const parsed = new URL(url);
      if (parsed.pathname.endsWith("/search/issues")) {
        return jsonResponse({
          items: [
            {
              user: { login: "author", type: "User" },
              title: "Issue with many events",
              html_url: "https://github.com/CircuitVerse/community-dashboard/issues/99",
              created_at: "2026-06-02T00:00:00Z",
            },
          ],
        });
      }
      if (parsed.pathname.endsWith("/issues/99/events") && parsed.searchParams.get("page") === "1") {
        return jsonResponse(page1Events);
      }
      if (parsed.pathname.endsWith("/issues/99/events") && parsed.searchParams.get("page") === "2") {
        return jsonResponse({ message: "Bad Gateway" }, 502);
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    const users = new Map<string, Contributor>();
    await expect(
      fetchIssueTriagingActivities(
        users,
        new Date("2026-06-01T00:00:00Z"),
        new Date("2026-06-20T00:00:00Z")
      )
    ).rejects.toThrow("GitHub API 502");
  });

  it("does not advance lastFetchedAt on failed paginated scan and retries missed events on next run without duplicates", async () => {
    const leaderboardDir = path.join(tmpDir, "public", "leaderboard");
    fs.mkdirSync(leaderboardDir, { recursive: true });

    const previousCheckpoint = Date.now() - 24 * 60 * 60 * 1000;
    const existingYearData = {
      period: "year",
      updatedAt: previousCheckpoint,
      lastFetchedAt: previousCheckpoint,
      startDate: "2025-06-01",
      endDate: "2026-06-01",
      hiddenRoles: [],
      topByActivity: {},
      entries: [
        {
          username: "triager",
          name: null,
          avatar_url: null,
          role: "Contributor",
          total_points: 2,
          activity_breakdown: {
            "Issue labeled": { count: 1, points: 2 },
          },
          daily_activity: [{ date: "2026-06-01", count: 1, points: 2 }],
          raw_activities: [
            {
              type: "Issue labeled",
              occured_at: "2026-06-01T10:00:00Z",
              title: "Labeled issue #42 - existing",
              link: "https://github.com/CircuitVerse/community-dashboard/issues/42",
              points: 2,
              event_id: "100",
            },
          ],
        },
      ],
    };

    const yearJsonPath = path.join(leaderboardDir, "year.json");
    fs.writeFileSync(yearJsonPath, JSON.stringify(existingYearData, null, 2));

    const eventTimestamp = new Date(previousCheckpoint + 60 * 1000).toISOString();
    const page1Events = [
      // Previously recorded event returned again on retry window
      makeLabeledEvent(100, "2026-06-01T10:00:00Z", "existing", "triager"),
      ...Array.from({ length: 99 }, (_, i) =>
        makeLabeledEvent(3000 + i, eventTimestamp, "triage", "triager")
      ),
    ];
    const page2Events = [
      makeLabeledEvent(9001, eventTimestamp, "priority", "triager"),
      {
        id: 9002,
        event: "assigned",
        actor: { login: "triager", type: "User" },
        assignee: { login: "assignee-user" },
        created_at: eventTimestamp,
      },
      {
        id: 9003,
        event: "closed",
        actor: { login: "triager", type: "User" },
        created_at: eventTimestamp,
      },
    ];

    let failPage2 = true;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      const parsed = new URL(url);
      if (parsed.pathname.endsWith("/search/issues")) {
        if (url.includes("updated:")) {
          return jsonResponse({
            items: [
              {
                user: { login: "issue-author", type: "User" },
                title: "Issue 42",
                html_url: "https://github.com/CircuitVerse/community-dashboard/issues/42",
                created_at: "2026-06-01T09:00:00Z",
              },
            ],
          });
        }
        return jsonResponse({ items: [] });
      }
      if (parsed.pathname.endsWith("/orgs/CircuitVerse/repos")) {
        return jsonResponse([]);
      }
      if (parsed.pathname.endsWith("/issues/42/events") && parsed.searchParams.get("page") === "1") {
        return jsonResponse(page1Events);
      }
      if (parsed.pathname.endsWith("/issues/42/events") && parsed.searchParams.get("page") === "2") {
        if (failPage2) {
          return jsonResponse({ message: "Service Unavailable" }, 503);
        }
        return jsonResponse(page2Events);
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    // Run 1: page 2 fails -> generateYear rejects and checkpoint must NOT advance
    await expect(generateYear()).rejects.toThrow("GitHub API 503");

    const afterFailure = JSON.parse(fs.readFileSync(yearJsonPath, "utf-8"));
    expect(afterFailure.lastFetchedAt).toBe(previousCheckpoint);
    expect(afterFailure.entries[0].raw_activities).toHaveLength(1);

    // Run 2: page 2 succeeds -> retries from previousCheckpoint, captures missed events, deduplicates event_id "100"
    failPage2 = false;
    await generateYear();

    const afterRecovery = JSON.parse(fs.readFileSync(yearJsonPath, "utf-8"));
    expect(afterRecovery.lastFetchedAt).toBeGreaterThan(previousCheckpoint);

    const triager = afterRecovery.entries.find(
      (e: { username: string }) => e.username === "triager"
    );
    expect(triager).toBeDefined();
    // 1 existing (event_id 100, deduplicated) + 99 from page 1 + 3 from page 2 = 103
    expect(triager.raw_activities).toHaveLength(103);
    expect(
      triager.raw_activities.filter((a: { event_id?: string }) => a.event_id === "100")
    ).toHaveLength(1);
    expect(
      triager.raw_activities.some((a: { event_id?: string }) => a.event_id === "9001")
    ).toBe(true);
    expect(
      triager.raw_activities.some((a: { type: string }) => a.type === "Issue assigned")
    ).toBe(true);
    expect(
      triager.raw_activities.some((a: { type: string }) => a.type === "Issue closed")
    ).toBe(true);
  });
});
