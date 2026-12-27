import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchPRReviews } from "../../lib/reviewFetching";

describe("fetchPRReviews", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const options = {
    org: "CircuitVerse",
    token: "test-token",
    apiUrl: "https://api.github.com",
    smartSleep: vi.fn().mockResolvedValue(undefined)
  };

  it("fetches reviews from a single page", async () => {
    const reviews = [
      {
        user: { login: "reviewer1" },
        state: "APPROVED",
        submitted_at: "2026-01-01T10:00:00Z"
      }
    ];

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => reviews
    });

    vi.stubGlobal("fetch", mockFetch);

    const result = await fetchPRReviews("community-dashboard", 123, options);

    expect(result).toEqual(reviews);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0]![0]).toContain("page=1");
  });

  it("fetches reviews from multiple pages", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      user: { login: `reviewer${index}` },
      state: "APPROVED",
      submitted_at: "2026-01-01T10:00:00Z"
    }));

    const secondPage = [
      {
        user: { login: "reviewer101" },
        state: "CHANGES_REQUESTED",
        submitted_at: "2026-01-02T10:00:00Z"
      }
    ];

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => firstPage
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => secondPage
      });

    vi.stubGlobal("fetch", mockFetch);

    const result = await fetchPRReviews("community-dashboard", 123, options);

    expect(result).toHaveLength(101);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[1]![0]).toContain("page=2");
  });

  it("throws an error if a later page fails", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      user: { login: `reviewer${index}` },
      state: "APPROVED",
      submitted_at: "2026-01-01T10:00:00Z"
    }));

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => firstPage
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500
      });

    vi.stubGlobal("fetch", mockFetch);

    await expect(
      fetchPRReviews("community-dashboard", 123, options)
    ).rejects.toThrow("page 2: 500");

    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
