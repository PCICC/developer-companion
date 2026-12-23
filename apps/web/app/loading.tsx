export default function Loading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto grid min-h-[40vh] w-full max-w-7xl content-start gap-6 px-5 py-8 md:px-8"
    >
      <p role="status" className="sr-only">
        Loading page
      </p>
      <div aria-hidden="true" className="h-4 w-32 animate-pulse rounded bg-secondary" />
      <div aria-hidden="true" className="h-10 w-2/3 max-w-xl animate-pulse rounded bg-secondary" />
      <div aria-hidden="true" className="h-40 rounded-2xl border border-border bg-card" />
      <div aria-hidden="true" className="h-56 rounded-2xl border border-border bg-card" />
    </main>
  );
}
