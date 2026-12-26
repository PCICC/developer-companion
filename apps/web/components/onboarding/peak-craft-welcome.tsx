"use client";

import { useMemo, useState } from "react";
import { Card } from "@pcic/ui";

interface PeakCraftWelcomeProps {
  onStart: () => void;
  onSkipToForm?: () => void;
}

const PILLARS = [
  {
    id: "peak",
    label: "Peak",
    altitude: 78,
    summary: "Aim for the apex—knowing there is always another ridge beyond it.",
  },
  {
    id: "craft",
    label: "Craft",
    altitude: 92,
    summary: "Skill, ingenuity, and quiet strength turned into real software.",
  },
] as const;

export function PeakCraftWelcome({ onStart, onSkipToForm }: PeakCraftWelcomeProps) {
  const [altitude, setAltitude] = useState(62);
  const [horizonsUnlocked, setHorizonsUnlocked] = useState(0);
  const [activePillar, setActivePillar] = useState<(typeof PILLARS)[number]["id"]>("peak");

  const climberY = useMemo(() => {
    const clamped = Math.min(Math.max(altitude, 0), 100);
    return 152 - (clamped / 100) * 108;
  }, [altitude]);

  const climberX = useMemo(() => {
    const clamped = Math.min(Math.max(altitude, 0), 100);
    return 44 + (clamped / 100) * 156;
  }, [altitude]);

  function selectPillar(id: (typeof PILLARS)[number]["id"]) {
    setActivePillar(id);
    const match = PILLARS.find((p) => p.id === id);
    if (match) setAltitude(match.altitude);
  }

  function handleClimbBeyond() {
    setHorizonsUnlocked((prev) => prev + 1);
    setAltitude(100);
  }

  return (
    <Card className="overflow-hidden border border-border bg-card shadow-lg">
      <div className="h-1.5 w-full rounded-t-[inherit] bg-primary" />

      <div className="space-y-6 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
            Peak Craft Informatics Club
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            Horizon +{horizonsUnlocked}
          </span>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-border bg-background p-4">
          <svg
            viewBox="0 0 280 176"
            className="h-44 w-full"
            role="img"
            aria-label="Interactive mountain climb illustrating Peak and Craft"
          >
            <polygon
              points="140,14 238,156 42,156"
              className="fill-primary/10 transition-transform duration-500 motion-reduce:transition-none"
              style={{ transform: `translateY(${Math.max(-10, -horizonsUnlocked * 3)}px)` }}
            />
            <polygon points="56,156 102,86 154,156" className="fill-secondary" />
            <polygon points="134,156 196,68 248,156" className="fill-secondary/90" />
            <polygon
              points="32,162 140,38 248,162"
              className="fill-primary/20 stroke-primary/50"
              strokeWidth="1.5"
            />
            <polyline
              fill="none"
              points="44,152 104,116 146,126 200,44"
              className="stroke-primary/70"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <circle cx="200" cy="44" r="5" className="fill-primary" />
            <circle cx="200" cy="44" r="10" className="fill-primary/20 motion-safe:animate-ping" />
            <g
              className="transition-all duration-300 ease-out motion-reduce:transition-none"
              transform={`translate(${climberX}, ${climberY})`}
            >
              <circle r="7" className="fill-primary stroke-card" strokeWidth="2.5" />
              <circle cy="-1.5" r="2.2" className="fill-primary-foreground" />
            </g>
          </svg>

          <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <label htmlFor="climb-slider" className="font-medium text-foreground">
                Drag to test the ascent
              </label>
              <span>{altitude}% to current ridge</span>
            </div>
            <input
              id="climb-slider"
              type="range"
              min={0}
              max={100}
              value={altitude}
              onChange={(e) => setAltitude(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {PILLARS.map((pillar) => {
            const active = activePillar === pillar.id;
            return (
              <button
                key={pillar.id}
                type="button"
                onClick={() => selectPillar(pillar.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-secondary/60"
                }`}
              >
                <div className="text-sm font-semibold text-foreground">{pillar.label}</div>
                <p className="mt-1 text-xs leading-relaxed">{pillar.summary}</p>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Welcome to Peak Craft
          </h1>
          <p className="text-sm text-muted-foreground">
            There is no real ceiling—only the next craft to master. Let&apos;s set up your member
            profile so your squad knows how to build with you.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <button
            type="button"
            onClick={handleClimbBeyond}
            className="rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary/80"
          >
            Raise the horizon
          </button>

          <div className="flex items-center gap-2">
            {onSkipToForm && (
              <button
                type="button"
                onClick={onSkipToForm}
                className="rounded-xl px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
              >
                Skip
              </button>
            )}
            <button
              type="button"
              onClick={onStart}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              Begin onboarding
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}
