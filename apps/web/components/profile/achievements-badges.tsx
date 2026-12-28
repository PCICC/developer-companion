"use client";

import { useState } from "react";

export interface AchievementBadge {
  id: string;
  code: string;
  title: string;
  detail: string;
  unlocked: boolean;
  tierCount?: number;
}

interface AchievementsBadgesProps {
  badges: AchievementBadge[];
  title?: string;
}

function BadgeGlyph({ id }: { id: string }) {
  switch (id) {
    case "hello-world":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M12 3l2.4 4.9L20 8.7l-4 3.9.9 5.4L12 15.4 7.1 18l.9-5.4-4-3.9 5.6-.8L12 3z" />
        </svg>
      );
    case "track-picked":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <circle cx="12" cy="12" r="8" />
          <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
        </svg>
      );
    case "first-step":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M9 12l2 2 4-4" />
          <rect x="4" y="4" width="16" height="16" rx="4" />
        </svg>
      );
    case "first-submit":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      );
    case "top-rank":
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z" />
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M12 3l7 4v5c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V7l7-4z" />
          <path d="M9.5 12.5l1.7 1.7 3.5-3.7" />
        </svg>
      );
  }
}

export function AchievementsBadges({ badges, title = "Achievements" }: AchievementsBadgesProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const activeBadge = badges.find((b) => b.id === selectedId) ?? null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="font-mono text-base font-semibold tracking-tight">{title}</h2>
        <span className="font-mono text-xs text-muted-foreground">
          {unlockedCount} of {badges.length} unlocked
        </span>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        {badges.map((badge) => {
          const isSelected = selectedId === badge.id;
          return (
            <button
              key={badge.id}
              type="button"
              onClick={() => setSelectedId((prev) => (prev === badge.id ? null : badge.id))}
              title={`${badge.title} — ${badge.detail}`}
              aria-pressed={isSelected}
              className={`group relative flex w-20 flex-col items-center gap-1.5 rounded-xl p-1.5 text-center transition focus:outline-none focus:ring-2 focus:ring-[#22d3ee]/60 ${
                isSelected ? "bg-[#081f4b]/10 ring-1 ring-[#22d3ee]/50" : "hover:bg-secondary/60"
              }`}
            >
              <div className="relative">
                <div
                  className={`grid size-16 place-items-center rounded-full border transition ${
                    badge.unlocked
                      ? "border-[#22d3ee]/50 bg-[radial-gradient(circle_at_30%_25%,#164e8a,#081f4b_75%)] text-[#22d3ee] shadow-[0_8px_20px_-8px_rgba(8,31,75,0.85)] group-hover:scale-105 group-hover:border-[#22d3ee]"
                      : "border-border bg-muted/80 text-muted-foreground/50 grayscale"
                  }`}
                >
                  <BadgeGlyph id={badge.id} />
                </div>

                {badge.unlocked && badge.tierCount && badge.tierCount > 1 && (
                  <span className="absolute -bottom-1 -right-1 rounded-full border border-[#22d3ee]/40 bg-[#081f4b] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#22d3ee]">
                    x{badge.tierCount}
                  </span>
                )}
              </div>

              <span
                className={`line-clamp-2 text-[11px] font-medium leading-tight ${
                  badge.unlocked ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {badge.title}
              </span>
            </button>
          );
        })}
      </div>

      {activeBadge && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#22d3ee]/30 bg-[#081f4b] px-4 py-3 text-white">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#22d3ee]">
                {activeBadge.code}
              </span>
              <span className="text-sm font-semibold">{activeBadge.title}</span>
            </div>
            <p className="text-xs text-slate-200/85">{activeBadge.detail}</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold ${
              activeBadge.unlocked ? "bg-[#22d3ee]/15 text-[#22d3ee]" : "bg-white/10 text-slate-300"
            }`}
          >
            {activeBadge.unlocked ? "Unlocked" : "Locked"}
          </span>
        </div>
      )}
    </section>
  );
}
