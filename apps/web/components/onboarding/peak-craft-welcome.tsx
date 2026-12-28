"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@pcic/ui";

interface PeakCraftWelcomeProps {
  onStart: () => void;
  onSkipToForm?: () => void;
}

const INTRO_BEATS = [
  {
    id: "ridge",
    eyebrow: "Peak Craft Informatics Club",
    headline: "Aim for the peak",
    copy: "Every great engineer starts at base camp. There is no real ceiling—only the next ridge beyond it.",
    altitude: 28,
  },
  {
    id: "craft",
    eyebrow: "Turn skill into software",
    headline: "Master the craft",
    copy: "Build real projects, learn with your squad, and turn quiet consistency into shipping code.",
    altitude: 64,
  },
  {
    id: "climb",
    eyebrow: "Your ascent starts now",
    headline: "Climb together",
    copy: "Set up your Peak Craft profile in under a minute so your team knows how to build with you.",
    altitude: 96,
  },
] as const;

const BEAT_DURATION_MS = 3200;

export function PeakCraftWelcome({ onStart, onSkipToForm }: PeakCraftWelcomeProps) {
  const [beatIndex, setBeatIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  const currentBeat = INTRO_BEATS[beatIndex] ?? INTRO_BEATS[0];

  useEffect(() => {
    if (!isPlaying) return;
    if (beatIndex >= INTRO_BEATS.length - 1) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setBeatIndex((prev) => Math.min(prev + 1, INTRO_BEATS.length - 1));
    }, BEAT_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [beatIndex, isPlaying]);

  const climberPosition = useMemo(() => {
    const progress = Math.min(Math.max(currentBeat.altitude, 0), 100) / 100;
    const x = 48 + progress * 156;
    const y = 152 - progress * 108;
    return { x, y };
  }, [currentBeat.altitude]);

  function handleReplay() {
    setBeatIndex(0);
    setIsPlaying(true);
  }

  return (
    <Card className="overflow-hidden border border-[#081f4b]/20 bg-[#081f4b] text-white shadow-xl">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#22d3ee] via-[#38bdf8] to-[#facc15]" />

      <div className="space-y-4 p-5 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full border border-[#22d3ee]/30 bg-[#22d3ee]/10 px-3 py-1 text-xs font-medium text-[#67e8f9]">
            {currentBeat.eyebrow}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReplay}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              Replay
            </button>
            {onSkipToForm && (
              <button
                type="button"
                onClick={onSkipToForm}
                className="rounded-lg px-2 py-1 text-xs font-medium text-white/70 transition hover:text-white"
              >
                Skip
              </button>
            )}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#041330]/90 p-3">
          <svg
            viewBox="0 0 280 176"
            className="h-48 w-full"
            role="img"
            aria-label="Peak Craft mountain framing with animated climber"
          >
            <defs>
              <linearGradient id="pcic-sky-glow" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#0e3a7a" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#041330" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="pcic-peak-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
              <linearGradient id="pcic-glacier-cyan" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#081f4b" stopOpacity="0.9" />
              </linearGradient>
            </defs>

            <rect width="280" height="176" fill="url(#pcic-sky-glow)" />

            <circle cx="42" cy="30" r="1.2" fill="#67e8f9" opacity="0.7" />
            <circle cx="242" cy="28" r="1.5" fill="#fde047" opacity="0.8" />
            <circle cx="94" cy="22" r="1" fill="#ffffff" opacity="0.5" />
            <circle cx="182" cy="18" r="1.2" fill="#67e8f9" opacity="0.6" />

            <polygon points="10,166 78,74 148,166" fill="#0d2b63" />
            <polygon points="132,166 206,58 272,166" fill="#0b2555" />

            <polygon
              points="28,166 144,34 256,166"
              fill="#081f4b"
              stroke="#22d3ee"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />

            <polygon points="144,34 110,104 144,90 166,118 192,92" fill="url(#pcic-glacier-cyan)" />

            <polygon points="144,34 128,54 144,48 160,54" fill="url(#pcic-peak-gold)" />

            <polyline
              fill="none"
              points="48,152 104,116 148,122 204,44"
              stroke="#22d3ee"
              strokeOpacity="0.75"
              strokeWidth="2"
              strokeDasharray="4 4"
            />

            <circle cx="204" cy="44" r="5" fill="#facc15" />
            <circle
              cx="204"
              cy="44"
              r="11"
              fill="#facc15"
              opacity="0.25"
              className="motion-safe:animate-ping"
            />

            <g
              className="transition-all duration-700 ease-out motion-reduce:transition-none"
              transform={`translate(${climberPosition.x}, ${climberPosition.y})`}
            >
              <circle r="11" fill="#22d3ee" opacity="0.22" />
              <circle cy="-3" r="3.6" fill="#fde047" />
              <path
                d="M -4 5 L 0 0 L 4 5"
                fill="none"
                stroke="#22d3ee"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>

          <div className="mt-3 flex items-center justify-center gap-2">
            {INTRO_BEATS.map((beat, idx) => {
              const active = idx === beatIndex;
              return (
                <button
                  key={beat.id}
                  type="button"
                  aria-label={`Show intro beat ${idx + 1}: ${beat.headline}`}
                  onClick={() => {
                    setBeatIndex(idx);
                    setIsPlaying(false);
                  }}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    active ? "w-7 bg-[#facc15]" : "w-2 bg-white/25 hover:bg-white/40"
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {currentBeat.headline}
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-white/75">
            {currentBeat.copy}
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <p className="text-xs text-white/60">~60 seconds · Auto-saved</p>
          <button
            type="button"
            onClick={onStart}
            className="w-full rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#facc15] shrink-0 whitespace-nowrap px-5 py-2.5 text-sm font-bold !text-[#081f4b] shadow-md transition hover:opacity-95 sm:w-auto"
          >
            Start the climb
          </button>
        </div>
      </div>
    </Card>
  );
}
