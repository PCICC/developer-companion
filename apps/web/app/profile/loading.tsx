export default function RouteLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="space-y-2">
        <div className="h-3 w-24 rounded bg-muted" />
        <div className="h-9 w-56 rounded bg-muted" />
        <div className="h-4 w-72 max-w-full rounded bg-muted" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-44 rounded-[14px] border border-border bg-card p-6" />
        <div className="h-44 rounded-[14px] border border-border bg-card p-6" />
      </div>
    </div>
  );
}
