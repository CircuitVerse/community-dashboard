import { describe, expect, it } from "vitest";
import {
  LEADERBOARD_POINTS,
  deduplicateAndRecalculateContributors,
  deriveContributorPeriod,
  ensureContributor,
  isBotActor,
  normalizeLabelTriageEvent,
  recordActivity,
  recordLabelTriageEvents,
  type ContributorRecord,
  type LabelTriageEvent,
} from "@/lib/label-triage";

const since = new Date("2026-01-01T00:00:00Z");
const now = new Date("2026-12-31T23:59:59Z");

function labeledEvent(overrides: Partial<LabelTriageEvent> = {}): LabelTriageEvent {
  return {
    id: 123,
    event: "labeled",
    actor: { login: "human-contributor", type: "User" },
    created_at: "2026-06-15T12:00:00Z",
    label: { name: "bug" },
    ...overrides,
  };
}

describe("label triage event parsing", () => {
  it("normalizes a valid human label addition", () => {
    expect(normalizeLabelTriageEvent(labeledEvent(), since, now)).toEqual({
      id: "123",
      actor: {
        login: "human-contributor",
        name: null,
        avatar_url: null,
        type: "User",
      },
      createdAt: "2026-06-15T12:00:00Z",
      labelName: "bug",
    });
  });

  it("excludes label removals and unsupported actions", () => {
    expect(
      normalizeLabelTriageEvent(labeledEvent({ event: "unlabeled" }), since, now)
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(labeledEvent({ event: "closed" }), since, now)
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(labeledEvent({ event: "assigned" }), since, now)
    ).toBeNull();
  });

  it("does not count events outside the reporting period", () => {
    expect(
      normalizeLabelTriageEvent(
        labeledEvent({ created_at: "2025-12-31T23:59:59Z" }),
        since,
        now
      )
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(
        labeledEvent({ created_at: "2027-01-01T00:00:00Z" }),
        since,
        now
      )
    ).toBeNull();
  });

  it("ignores malformed or incomplete events", () => {
    expect(
      normalizeLabelTriageEvent(labeledEvent({ actor: null }), since, now)
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(labeledEvent({ actor: { login: "" } }), since, now)
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(labeledEvent({ label: undefined }), since, now)
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(labeledEvent({ label: { name: "" } }), since, now)
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(labeledEvent({ created_at: "invalid" }), since, now)
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(labeledEvent({ id: "" }), since, now)
    ).toBeNull();
    expect(
      normalizeLabelTriageEvent(labeledEvent({ id: null }), since, now)
    ).toBeNull();
  });
});

describe("bot exclusion", () => {
  it("identifies bots and non-User accounts", () => {
    expect(isBotActor({ login: "dependabot[bot]", type: "Bot" })).toBe(true);
    expect(isBotActor({ login: "github-actions[bot]", type: "Bot" })).toBe(true);
    expect(isBotActor({ login: "custom[bot]", type: "User" })).toBe(true);
    expect(isBotActor({ login: "org-account", type: "Organization" })).toBe(true);
    expect(isBotActor(null)).toBe(true);
    expect(isBotActor({ login: "human-contributor", type: "User" })).toBe(false);
  });

  it("excludes bot label events from normalization and scoring", () => {
    const users = new Map<string, ContributorRecord>();
    recordLabelTriageEvents(
      users,
      [
        labeledEvent({
          id: 1,
          actor: { login: "dependabot[bot]", type: "Bot" },
        }),
        labeledEvent({
          id: 2,
          actor: { login: "github-actions[bot]", type: "Bot" },
        }),
      ],
      42,
      "https://github.com/CircuitVerse/community-dashboard/issues/42",
      since,
      now
    );

    expect(users.size).toBe(0);
  });
});

describe("attribution, deduplication, and scoring", () => {
  it("attributes multiple label events across contributors accurately", () => {
    const users = new Map<string, ContributorRecord>();
    const issueUrl = "https://github.com/CircuitVerse/community-dashboard/issues/280";

    recordLabelTriageEvents(
      users,
      [
        labeledEvent({
          id: 101,
          actor: { login: "contributor-a", type: "User" },
          label: { name: "enhancement" },
        }),
        labeledEvent({
          id: 102,
          actor: { login: "contributor-b", type: "User" },
          label: { name: "good first issue" },
        }),
        labeledEvent({
          id: 103,
          event: "unlabeled",
          actor: { login: "contributor-a", type: "User" },
          label: { name: "enhancement" },
        }),
      ],
      280,
      issueUrl,
      since,
      now
    );

    deduplicateAndRecalculateContributors(users);

    expect(users.get("contributor-a")?.total_points).toBe(
      LEADERBOARD_POINTS["Issue labeled"]
    );
    expect(users.get("contributor-a")?.activity_breakdown["Issue labeled"]).toEqual({
      count: 1,
      points: LEADERBOARD_POINTS["Issue labeled"],
    });
    expect(users.get("contributor-b")?.total_points).toBe(
      LEADERBOARD_POINTS["Issue labeled"]
    );
  });

  it("deduplicates repeated event IDs while preserving distinct events for the same label", () => {
    const users = new Map<string, ContributorRecord>();
    const issueUrl = "https://github.com/CircuitVerse/community-dashboard/issues/55";
    const duplicate = labeledEvent({
      id: 5001,
      actor: { login: "contributor-a", type: "User" },
      created_at: "2026-06-15T12:00:00Z",
      label: { name: "bug" },
    });
    const separateSameLabelEvent = labeledEvent({
      id: 5002,
      actor: { login: "contributor-a", type: "User" },
      created_at: "2026-06-15T12:00:00Z",
      label: { name: "bug" },
    });

    recordLabelTriageEvents(
      users,
      [duplicate, duplicate, separateSameLabelEvent],
      55,
      issueUrl,
      since,
      now
    );

    deduplicateAndRecalculateContributors(users);

    const contributor = users.get("contributor-a");
    expect(contributor?.raw_activities).toHaveLength(2);
    expect(contributor?.activity_breakdown["Issue labeled"]).toEqual({
      count: 2,
      points: 2 * LEADERBOARD_POINTS["Issue labeled"],
    });
    expect(contributor?.total_points).toBe(
      2 * LEADERBOARD_POINTS["Issue labeled"]
    );
  });

  it("preserves existing activity scoring and derives period totals correctly", () => {
    const users = new Map<string, ContributorRecord>();

    const activeTriager = ensureContributor(users, { login: "triager" });
    recordActivity(
      activeTriager,
      "PR opened",
      "2026-06-01T10:00:00Z",
      LEADERBOARD_POINTS["PR opened"],
      { title: "PR 1", link: "https://github.com/CircuitVerse/community-dashboard/pull/1" }
    );
    recordActivity(
      activeTriager,
      "PR opened",
      "2026-06-20T10:00:00Z",
      LEADERBOARD_POINTS["PR opened"],
      { title: "PR 2", link: "https://github.com/CircuitVerse/community-dashboard/pull/2" }
    );
    recordActivity(
      activeTriager,
      "PR merged",
      "2026-06-22T10:00:00Z",
      LEADERBOARD_POINTS["PR merged"],
      { title: "PR 2", link: "https://github.com/CircuitVerse/community-dashboard/pull/2" }
    );

    recordLabelTriageEvents(
      users,
      [
        labeledEvent({
          id: 701,
          actor: { login: "triager", type: "User" },
          created_at: "2026-06-02T10:00:00Z",
          label: { name: "bug" },
        }),
        labeledEvent({
          id: 702,
          actor: { login: "triager", type: "User" },
          created_at: "2026-06-25T10:00:00Z",
          label: { name: "enhancement" },
        }),
        labeledEvent({
          id: 703,
          actor: { login: "triager", type: "User" },
          created_at: "2026-06-26T10:00:00Z",
          label: { name: "help wanted" },
        }),
        labeledEvent({
          id: 704,
          actor: { login: "dependabot[bot]", type: "Bot" },
          created_at: "2026-06-26T10:00:00Z",
          label: { name: "dependencies" },
        }),
      ],
      99,
      "https://github.com/CircuitVerse/community-dashboard/issues/99",
      since,
      now
    );

    const nonTriager = ensureContributor(users, { login: "coder" });
    recordActivity(
      nonTriager,
      "Issue opened",
      "2026-06-25T09:00:00Z",
      LEADERBOARD_POINTS["Issue opened"],
      { title: "Issue 10", link: "https://github.com/CircuitVerse/community-dashboard/issues/10" }
    );
    recordActivity(
      nonTriager,
      "Review submitted",
      "2026-06-26T09:00:00Z",
      LEADERBOARD_POINTS["Review submitted"],
      { title: "Review PR 2", link: "https://github.com/CircuitVerse/community-dashboard/pull/2" }
    );

    deduplicateAndRecalculateContributors(users);

    // 2 * PR opened (4) + 1 * PR merged (5) + 3 * Issue labeled (6) = 15
    expect(users.get("triager")?.total_points).toBe(15);
    // 1 * Issue opened (1) + 1 * Review submitted (4) = 5
    expect(users.get("coder")?.total_points).toBe(5);
    expect(users.has("dependabot[bot]")).toBe(false);

    // Period starting 2026-06-19 excludes PR 1 (June 1) and label 701 (June 2):
    // triager: PR 2 opened (2) + PR 2 merged (5) + labels 702 & 703 (4) = 11
    // coder: Issue opened (1) + Review submitted (4) = 5
    const periodEntries = deriveContributorPeriod(
      [...users.values()],
      new Date("2026-06-19T00:00:00Z")
    );
    expect(periodEntries.map((e) => [e.username, e.total_points])).toEqual([
      ["triager", 11],
      ["coder", 5],
    ]);
    expect(periodEntries[0]?.activity_breakdown["Issue labeled"]).toEqual({
      count: 2,
      points: 4,
    });
  });
});
