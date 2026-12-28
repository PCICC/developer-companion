"use client";

import { useMemo, useState } from "react";

export interface AchievementBadge {
  id: string;
  code: string;
  title: string;
  detail: string;
  unlocked: boolean;
  tierCount?: number;
  earnedOrder?: number;
}

interface AchievementsBadgesProps {
  badges: AchievementBadge[];
  title?: string;
  variant?: "section" | "panel";
  defaultExpanded?: boolean;
  recentLimit?: number;
}

function BadgeGlyph({ id }: { id: string }) {
  switch (id) {
    case "hello-world":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
        >
          <path d="M12 3l2.6 5.2 5.7.8-4.1 4 1 5.7L12 16.2 6.7 18.9l1-5.7-4.1-4 5.7-.8L12 3z" />
        </svg>
      );
    case "track-picked":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
        >
          <circle cx="12" cy="12" r="8" />
          <path d="M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2z" />
        </svg>
      );
    case "first-step":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
        >
          <path d="M8.5 12.5l2.3 2.3 4.8-5.1" />
          <rect x="4" y="4" width="16" height="16" rx="5" />
        </svg>
      );
    case "first-submit":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
        >
          <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
        </svg>
      );
    case "top-rank":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
        >
          <path d="M8.5 20.5h7M12 16.5v4M6.5 4.5h11v5a5.5 5.5 0 01-11 0v-5z" />
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
        >
          <path d="M12 3l7 3.8v5.4c0 4.6-3 7.9-7 9.3-4-1.4-7-4.7-7-9.3V6.8L12 3z" />
          <path d="M9.2 12.4l1.9 1.9 3.9-4.1" />
        </svg>
      );
  }
}

export function AchievementsBadges({
  badges,
  title = "Achievements",
  variant = "section",
  defaultExpanded = false,
  recentLimit = 3,
}: AchievementsBadgesProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const earnedBadges = useMemo(() => {
    const unlocked = badges.filter((b) => b.unlocked);
    return [...unlocked].sort((a, b) => (b.earnedOrder ?? 0) - (a.earnedOrder ?? 0));
  }, [badges]);

  const visibleBadges = expanded ? earnedBadges : earnedBadges.slice(0, recentLimit);
  const activeBadge = earnedBadges.find((b) => b.id === selectedId) ?? null;
  const isPanel = variant === "panel";

  return (
    <section className={isPanel ? "flex h-fit flex-col gap-3 py-1" : "space-y-3"}>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="group flex items-center gap-2 rounded-md text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee]/60"
        >
          <span
            aria-hidden="true"
            className={`grid size-5 place-items-center rounded-full bg-[#081f4b]/8 text-[10px] text-[#081f4b] transition-transform duration-200 group-hover:bg-[#22d3ee]/20 ${
              expanded ? "rotate-90" : ""
            }`}
          >
            ▸
          </span>
          <span className="font-mono text-sm font-semibold tracking-tight group-hover:text-[#081f4b]">
            {title}
          </span>
          <span className="rounded-full bg-[#081f4b]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#081f4b]">
            {earnedBadges.length}
          </span>
        </button>

        {!expanded && earnedBadges.length > recentLimit && (
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Recent
          </span>
        )}
      </div>

      {visibleBadges.length > 0 ? (
        <div className="flex flex-wrap items-center pl-1">
          {visibleBadges.map((badge, index) => {
            const isSelected = selectedId === badge.id;
            return (
              <button
                key={badge.id}
                type="button"
                onClick={() => setSelectedId((prev) => (prev === badge.id ? null : badge.id))}
                title={`${badge.title} — ${badge.detail}`}
                aria-pressed={isSelected}
                className={`group relative rounded-full ring-2 ring-card transition duration-200 focus:outline-none focus-visible:z-30 focus-visible:ring-2 focus-visible:ring-[#22d3ee] ${
                  index > 0 ? "-ml-3" : ""
                } ${isSelected ? "z-20 -translate-y-0.5" : "z-10 hover:z-20 hover:-translate-y-0.5"}`}
              >
                <div
                  className={`rounded-full p-[2px] transition ${
                    isSelected
                      ? "bg-gradient-to-br from-[#22d3ee] via-[#38bdf8] to-[#081f4b] shadow-[0_0_0_2px_rgba(34,211,238,0.25)]"
                      : "bg-gradient-to-br from-[#22d3ee]/75 via-[#081f4b]/45 to-[#081f4b] group-hover:from-[#22d3ee] group-hover:to-[#081f4b]"
                  }`}
                >
                  <div className="relative grid size-12 place-items-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_30%_20%,#1b4f8c_0%,#081f4b_72%)] text-[#22d3ee]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-1.5 top-0.5 h-4 rounded-full bg-gradient-to-b from-white/25 to-transparent"
                    />
                    <BadgeGlyph id={badge.id} />
                  </div>
                </div>

                {badge.tierCount && badge.tierCount > 1 && (
                  <span className="absolute -bottom-1 -right-1 rounded-full bg-[#081f4b] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#22d3ee] ring-2 ring-card">
                    x{badge.tierCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No badges earned yet.</p>
      )}

      {activeBadge && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-[#081f4b] via-[#0c2d66] to-[#081f4b] px-3.5 py-2.5 text-white shadow-[0_10px_24px_-12px_rgba(8,31,75,0.75)] ring-1 ring-[#22d3ee]/30">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#22d3ee]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#22d3ee]">
                {activeBadge.code}
              </span>
              <span className="truncate text-xs font-semibold">{activeBadge.title}</span>
            </div>
            <p className="truncate text-[11px] text-slate-200/85">{activeBadge.detail}</p>
          </div>
          <span className="shrink-0 rounded-full bg-[#22d3ee]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#22d3ee]">
            Earned
          </span>
        </div>
      )}
    </section>
  );
}
