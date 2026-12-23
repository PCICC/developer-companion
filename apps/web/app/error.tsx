"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto grid min-h-[40vh] max-w-xl content-center gap-4 px-5 py-12 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">
        Something went wrong
      </p>
      <h1 className="font-heading text-3xl font-semibold">This page could not load</h1>
      <p className="text-sm text-muted-foreground">
        Please try again. If the problem continues, return to the home page and retry from there.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="min-h-11 rounded-xl bg-solid px-5 text-sm font-semibold text-solid-foreground hover:opacity-90"
        >
          Try again
        </button>
        <a
          href="/"
          className="flex min-h-11 items-center rounded-xl border border-border px-5 text-sm font-semibold hover:bg-secondary"
        >
          Go home
        </a>
      </div>
    </main>
  );
}
