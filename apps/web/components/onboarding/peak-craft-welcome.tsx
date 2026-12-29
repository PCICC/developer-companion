"use client";

import { Card } from "@pcic/ui";

interface PeakCraftWelcomeProps {
  onStart: () => void;
  onSkipToForm?: () => void;
}

export function PeakCraftWelcome({ onStart, onSkipToForm }: PeakCraftWelcomeProps) {
  return (
    <Card className="overflow-hidden rounded-none border-0 bg-background shadow-none">
      <div className="h-1 w-full bg-primary" />
      <div className="space-y-6 p-6 sm:p-8">
        <p className="text-sm font-semibold text-primary">Peak Craft Informatics Club</p>
        <div className="space-y-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">
            Welcome to Peak Craft
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Set up your learning domain, experience level, and developer profile. Your progress is
            saved as you go.
          </p>
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          {onSkipToForm ? (
            <button
              type="button"
              onClick={onSkipToForm}
              className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Skip introduction
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onStart}
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Start onboarding
          </button>
        </div>
      </div>
    </Card>
  );
}
