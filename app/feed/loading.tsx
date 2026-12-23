export default function ActivityFeedLoading() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <div className="space-y-3">
        <div className="h-9 w-64 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-5 max-w-2xl rounded bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-48 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-96 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}
