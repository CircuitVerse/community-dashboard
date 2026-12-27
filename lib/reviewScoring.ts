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

export function isEligibleReview(review: ReviewInput): boolean {
  const user = review.reviewer;

  if (!user?.login) return false;
  if (user.type && user.type !== "User") return false;
  if (user.login.endsWith("[bot]")) return false;
  if (user.login === review.prAuthor) return false;

  return ["APPROVED", "CHANGES_REQUESTED"].includes(review.state);
}

export function createReviewTracker() {
  const seen = new Set<string>();

  return (review: ReviewInput): boolean => {
    if (!isEligibleReview(review)) return false;

    const login = review.reviewer!.login!;
const key = `${login.toLowerCase()}:${review.repo.toLowerCase()}:${review.prNumber}`;

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  };
}