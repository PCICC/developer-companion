export default function WorkLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-muted" />
        <div className="h-9 w-64 rounded bg-muted" />
        <div className="h-4 w-80 max-w-full rounded bg-muted" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4 rounded-[14px] border border-border bg-card p-6">
          <div className="h-5 w-40 rounded bg-muted" />
          <div className="h-20 w-full rounded-[10px] bg-muted/70" />
          <div className="h-20 w-full rounded-[10px] bg-muted/70" />
          <div className="h-20 w-full rounded-[10px] bg-muted/70" />
        </div>
        <div className="space-y-4 rounded-[14px] border border-border bg-card p-6">
          <div className="h-5 w-36 rounded bg-muted" />
          <div className="h-28 w-full rounded-[10px] bg-muted/70" />
          <div className="h-10 w-32 rounded-[10px] bg-muted/70" />
        </div>
      </div>
    </div>
  );
}
