export interface ReviewInput {
  reviewer: {
    login?: string;
    type?: string;
  } | null;
  prAuthor: string;
  repo: string;
  prNumber: number;
  state: string;
}

export const REVIEW_POINTS = 4;

export function extractExistingReviews(
  users: Iterable<{
    username: string;
    raw_activities: Array<{
      type: string;
      link?: string | null;
      occured_at: string;
    }>;
  }>,
  since: Date
) {
  return [...users].flatMap(user =>
    user.raw_activities
      .filter(
        activity =>
          activity.type === "Review submitted" &&
          new Date(activity.occured_at) >= since
      )
      .flatMap(activity => {
        const match = activity.link?.match(
          /^https:\/\/github\.com\/[^/]+\/([^/]+)\/pull\/(\d+)\/?$/
        );

        if (!match || !match[1] || !match[2]) return [];

        return [{
          reviewer: user.username,
          repo: match[1],
          prNumber: Number(match[2]),
        }];
      })
  );
}

export function isEligibleReview(review: ReviewInput): boolean {
  const user = review.reviewer;

  if (!user?.login) return false;
  if (user.type && user.type !== "User") return false;
  if (user.login.endsWith("[bot]")) return false;
  if (user.login === review.prAuthor) return false;

  return ["APPROVED", "CHANGES_REQUESTED"].includes(review.state);
}

export function createReviewTracker(
  initialReviews: Iterable<{
    reviewer: string;
    repo: string;
    prNumber: number;
  }> = []
) {
  const seen = new Set<string>();

  for (const review of initialReviews) {
    seen.add(
      `${review.reviewer.toLowerCase()}:${review.repo.toLowerCase()}:${review.prNumber}`
    );
  }

  return (review: ReviewInput): boolean => {
    if (!isEligibleReview(review)) return false;

    const login = review.reviewer!.login!;
    const key = `${login.toLowerCase()}:${review.repo.toLowerCase()}:${review.prNumber}`;

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  };
}