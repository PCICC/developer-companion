import { cn } from "../../lib/utils";

interface TrailChartProps {
  milestones: string[];
  completedCount: number;
  doneInCurrent: number;
  totalInCurrent: number;
  showStart: boolean;
  className?: string;
}

const PEAK_OFFSETS = [28, 14, 0, -14] as const;

function TrailChart({
  milestones,
  completedCount,
  doneInCurrent,
  totalInCurrent,
  showStart,
  className,
}: TrailChartProps) {
  const count = Math.max(milestones.length, 1);
  const completed = Math.max(0, Math.min(completedCount, count));
  const currentTotal = Math.max(totalInCurrent, 0);
  const currentDone = currentTotal === 0 ? 0 : Math.max(0, Math.min(doneInCurrent, currentTotal));

  const activeIndex = completed < count ? completed : count - 1;

  const getState = (index: number): "complete" | "current" | "upcoming" => {
    if (index < completed) return "complete";
    if (index === activeIndex && completed < count) return "current";
    return "upcoming";
  };

  return (
    <div
      role="img"
      aria-label="Learning milestone trail"
      className={cn("w-full overflow-x-auto py-1", className)}
    >
      <div className="min-w-[540px] px-3 pt-6 pb-1">
        <div className="relative flex items-end justify-between gap-2">
          {/* Connecting zig-zag SVG behind nodes */}
          <svg
            viewBox="0 0 640 120"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-4 h-20 w-[calc(100%-5rem)]"
          >
            {milestones.slice(0, -1).map((_, idx) => {
              const stepW = 640 / Math.max(milestones.length - 1, 1);
              const x1 = idx * stepW;
              const x2 = (idx + 1) * stepW;
              const midX = (x1 + x2) / 2;

              const y1 = 56 - (PEAK_OFFSETS[idx % PEAK_OFFSETS.length] ?? 0);
              const y2 = 56 - (PEAK_OFFSETS[(idx + 1) % PEAK_OFFSETS.length] ?? 0);
              const valleyY = 96;

              const segmentDone = idx < completed;
              const segmentActive = idx === completed && completed < count;
              const strokeColor =
                segmentDone || segmentActive ? "#f97316" : "rgba(148, 163, 184, 0.35)";

              return (
                <g key={idx}>
                  <polyline
                    points={`${x1},${y1} ${midX},${valleyY} ${x2},${y2}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}
          </svg>

          {milestones.map((milestone, index) => {
            const state = getState(index);
            const label = milestone.length > 18 ? `${milestone.slice(0, 17)}…` : milestone;
            const offset = PEAK_OFFSETS[index % PEAK_OFFSETS.length] ?? 0;
            const showYouHere =
              (state === "current" && currentDone > 0) ||
              (index === 0 && completed === 0 && currentDone === 0 && showStart);

            return (
              <div
                key={`${milestone}-${index}`}
                style={{ marginBottom: `${Math.max(0, offset)}px` }}
                className="relative z-10 flex flex-1 flex-col items-center text-center"
              >
                {/* YOU marker above active step */}
                <div className="mb-1.5 h-5 flex items-center justify-center">
                  {state === "current" && (
                    <span className="inline-flex items-center rounded-full bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white shadow-xs dark:bg-white dark:text-slate-950">
                      {showYouHere ? "YOU" : "ACTIVE"}
                    </span>
                  )}
                </div>

                {/* Milestone Node */}
                <div className="relative flex items-center justify-center">
                  {state === "current" && (
                    <span
                      aria-hidden="true"
                      className="absolute size-11 rounded-full bg-orange-500/20"
                    />
                  )}

                  <div
                    className={cn(
                      "relative flex size-8 items-center justify-center rounded-full border-2 font-mono text-xs font-bold",
                      state === "complete" && "border-orange-500 bg-orange-500 text-white",
                      state === "current" && "border-orange-500 bg-orange-500 text-white shadow-sm",
                      state === "upcoming" &&
                        "border-dashed border-slate-400/70 bg-card text-muted-foreground",
                    )}
                  >
                    {state === "complete" ? (
                      <svg viewBox="0 0 16 16" fill="none" className="size-4" aria-hidden="true">
                        <path
                          d="M3.5 8.5L6.5 11.5L12.5 4.5"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <span>{index + 1}</span>
                    )}
                  </div>
                </div>

                {/* Title & status */}
                <p
                  className={cn(
                    "mt-2.5 text-xs font-semibold leading-tight",
                    state === "upcoming" ? "text-muted-foreground" : "text-foreground",
                  )}
                >
                  {label}
                </p>
                <span className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                  M{index + 1} ·{" "}
                  {state === "complete"
                    ? "Complete"
                    : state === "current"
                      ? "In progress"
                      : "Upcoming"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export { TrailChart };
