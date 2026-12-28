export const LEADERBOARD_POINTS = {
  "PR opened": 2,
  "PR merged": 5,
  "Issue opened": 1,
  "Review submitted": 4,
  "Issue labeled": 2,
  "Issue assigned": 2,
  "Issue closed": 1,
} as const;

export type ActivityType = keyof typeof LEADERBOARD_POINTS;

export type GitHubActor = {
  login?: string | null;
  name?: string | null;
  avatar_url?: string | null;
  type?: string | null;
};

export type LabelTriageEvent = {
  id?: number | string | null;
  event?: string | null;
  actor?: GitHubActor | null;
  created_at?: string | null;
  label?: {
    name?: string | null;
  } | null;
};

export type NormalizedLabelTriageEvent = {
  id: string;
  actor: {
    login: string;
    name?: string | null;
    avatar_url?: string | null;
    type?: string | null;
  };
  createdAt: string;
  labelName: string;
};

export type RawActivity = {
  type: ActivityType;
  occured_at: string;
  title?: string | null;
  link?: string | null;
  points: number;
  event_id?: string;
};

export type DailyActivity = {
  date: string;
  count: number;
  points: number;
};

export type ContributorRecord = {
  username: string;
  name: string | null;
  avatar_url: string | null;
  role: string;
  total_points: number;
  activity_breakdown: Record<string, { count: number; points: number }>;
  daily_activity: DailyActivity[];
  raw_activities: RawActivity[];
};

export function sanitizeActivityTitle(title?: string | null): string | null {
  if (!title) return null;
  return title
    .replace(/\[|\]/g, "")
    .replace(/:/g, " - ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isBotActor(actor: GitHubActor | null | undefined): boolean {
  if (!actor?.login) return true;
  if (actor.type && actor.type !== "User") return true;
  return actor.login.endsWith("[bot]");
}

export function normalizeLabelTriageEvent(
  event: LabelTriageEvent,
  since: Date,
  now: Date
): NormalizedLabelTriageEvent | null {
  if (!event.actor?.login || isBotActor(event.actor)) return null;
  if (event.event !== "labeled") return null;
  if (!event.label?.name) return null;
  if (!event.created_at) return null;

  const createdAt = new Date(event.created_at);
  if (Number.isNaN(createdAt.getTime())) return null;
  if (createdAt < since || createdAt > now) return null;

  if (
    event.id === undefined ||
    event.id === null ||
    String(event.id).trim() === ""
  ) {
    return null;
  }

  return {
    id: String(event.id),
    actor: {
      login: event.actor.login,
      name: event.actor.name ?? null,
      avatar_url: event.actor.avatar_url ?? null,
      type: event.actor.type ?? null,
    },
    createdAt: event.created_at,
    labelName: event.label.name,
  };
}

export function ensureContributor(
  map: Map<string, ContributorRecord>,
  user: { login: string; name?: string | null; avatar_url?: string | null },
  resolveRole: (username: string) => string = () => "Contributor"
): ContributorRecord {
  const existing = map.get(user.login);
  if (existing) {
    return existing;
  }

  const created: ContributorRecord = {
    username: user.login,
    name: user.name ?? null,
    avatar_url: user.avatar_url ?? null,
    role: resolveRole(user.login),
    total_points: 0,
    activity_breakdown: {},
    daily_activity: [],
    raw_activities: [],
  };
  map.set(user.login, created);
  return created;
}

export function recordActivity(
  entry: ContributorRecord,
  type: ActivityType,
  date: string,
  points: number,
  meta?: { title?: string; link?: string; event_id?: string }
): void {
  const day = date.split("T")[0]!;

  entry.total_points += points;

  entry.activity_breakdown[type] ??= { count: 0, points: 0 };
  entry.activity_breakdown[type].count += 1;
  entry.activity_breakdown[type].points += points;

  const existing = entry.daily_activity.find((d) => d.date === day);
  if (existing) {
    existing.count += 1;
    existing.points += points;
  } else {
    entry.daily_activity.push({ date: day, count: 1, points });
  }

  entry.raw_activities.push({
    type,
    occured_at: date,
    title: sanitizeActivityTitle(meta?.title),
    link: meta?.link ?? null,
    points,
    event_id: meta?.event_id,
  });
}

export function recordLabelTriageEvents(
  users: Map<string, ContributorRecord>,
  events: LabelTriageEvent[],
  issueNumber: number | string,
  issueUrl: string,
  since: Date,
  now: Date,
  resolveRole?: (username: string) => string
): void {
  for (const event of events) {
    const normalized = normalizeLabelTriageEvent(event, since, now);
    if (!normalized) continue;

    const user = ensureContributor(users, normalized.actor, resolveRole);
    recordActivity(
      user,
      "Issue labeled",
      normalized.createdAt,
      LEADERBOARD_POINTS["Issue labeled"],
      {
        title: `Labeled issue #${issueNumber}: ${normalized.labelName}`,
        link: issueUrl,
        event_id: normalized.id,
      }
    );
  }
}

export function deduplicateAndRecalculateContributors(
  users: Map<string, ContributorRecord>
): void {
  for (const user of users.values()) {
    const seen = new Set<string>();
    user.raw_activities = user.raw_activities.filter((act) => {
      const key = act.event_id
        ? `event:${act.event_id}`
        : `${act.type}:${act.occured_at}:${act.link ?? act.title}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    user.total_points = 0;
    user.activity_breakdown = {};
    user.daily_activity = [];

    const dailyMap = new Map<string, { count: number; points: number }>();

    for (const act of user.raw_activities) {
      user.total_points += act.points;

      if (!user.activity_breakdown[act.type]) {
        user.activity_breakdown[act.type] = { count: 0, points: 0 };
      }
      const breakdown = user.activity_breakdown[act.type]!;
      breakdown.count += 1;
      breakdown.points += act.points;

      const day = act.occured_at.slice(0, 10);
      if (!dailyMap.has(day)) {
        dailyMap.set(day, { count: 0, points: 0 });
      }
      const daily = dailyMap.get(day)!;
      daily.count += 1;
      daily.points += act.points;
    }

    user.daily_activity = [...dailyMap.entries()]
      .map(([date, d]) => ({ date, count: d.count, points: d.points }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }
}

export function deriveContributorPeriod(
  entries: ContributorRecord[],
  cutoff: Date
) {
  return entries
    .map((entry) => {
      const acts = entry.raw_activities.filter(
        (a) => new Date(a.occured_at) >= cutoff
      );
      if (acts.length === 0) return null;

      const breakdown: Record<string, { count: number; points: number }> = {};
      const daily: Record<string, DailyActivity> = {};
      let total = 0;

      for (const a of acts) {
        const day = a.occured_at.split("T")[0]!;
        total += a.points;

        const bucket =
          breakdown[a.type] ?? (breakdown[a.type] = { count: 0, points: 0 });
        bucket.count += 1;
        bucket.points += a.points;

        const dailyBucket =
          daily[day] ?? (daily[day] = { date: day, count: 0, points: 0 });
        dailyBucket.count += 1;
        dailyBucket.points += a.points;
      }

      return {
        username: entry.username,
        name: entry.name,
        avatar_url: entry.avatar_url,
        role: entry.role,
        total_points: total,
        activity_breakdown: breakdown,
        daily_activity: Object.values(daily),
        activities: acts,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.total_points - a.total_points);
}
