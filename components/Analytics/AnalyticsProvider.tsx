"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface AnalyticsContextValue {
  data: unknown;
  isLoading: boolean;
  error: string | null;
}

const AnalyticsContext = createContext<AnalyticsContextValue | null>(null);

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<unknown>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const response = await fetch("/api/analytics/");
        if (!response.ok) {
          throw new Error("Failed to fetch analytics data");
        }
        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setIsLoading(false);
      }
    }

    fetchData();
  }, []);

  return (
    <AnalyticsContext.Provider value={{ data, isLoading, error }}>
      {children}
    </AnalyticsContext.Provider>
  );
}

export function useAnalytics<T>() {
  const context = useContext(AnalyticsContext);
  if (!context) {
    throw new Error("useAnalytics must be used within an AnalyticsProvider");
  }
  return {
    data: context.data as T | null,
    isLoading: context.isLoading,
    error: context.error,
  };
}