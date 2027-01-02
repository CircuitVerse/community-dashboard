export interface GitHubReview {
  user: {
    login: string;
    avatar_url?: string;
    type?: string;
  };
  state: string;
  submitted_at: string;
}

interface FetchPRReviewsOptions {
  org: string;
  token: string;
  apiUrl: string;
  smartSleep: (res: Response, defaultMs?: number) => Promise<void>;
}

export async function fetchPRReviews(
  repo: string,
  prNumber: number,
  options: FetchPRReviewsOptions
): Promise<GitHubReview[]> {
  const reviews: GitHubReview[] = [];
  let page = 1;

  while (true) {
    const res = await fetch(
      `${options.apiUrl}/repos/${options.org}/${repo}/pulls/${prNumber}/reviews?per_page=100&page=${page}`,
      {
        headers: {
          Authorization: `Bearer ${options.token}`,
          Accept: "application/vnd.github+json"
        }
      }
    );

    if (!res.ok) {
      throw new Error(
        `Failed to fetch reviews for ${repo}#${prNumber}, page ${page}: ${res.status}`
      );
    }

    await options.smartSleep(res, 500);

    const data: GitHubReview[] = await res.json();
    reviews.push(...data);

    if (data.length < 100) break;

    page++;
  }

  return reviews;
}
