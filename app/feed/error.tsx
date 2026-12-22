"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ActivityFeedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Failed to load the activity feed:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Activity feed unavailable</h1>
      <p className="mt-2 text-muted-foreground">
        We couldn&apos;t load activity right now. Please try again.
      </p>
      <Button onClick={reset} className="mt-6">
        Try again
      </Button>
    </div>
  );
}
