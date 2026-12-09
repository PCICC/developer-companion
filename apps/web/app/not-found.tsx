export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[40vh] max-w-xl content-center gap-4 px-5 py-12 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">404</p>
      <h1 className="font-heading text-3xl font-semibold">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        The page may have moved or the address may be incorrect.
      </p>
      <a
        href="/"
        className="mx-auto flex min-h-11 items-center rounded-xl bg-solid px-5 text-sm font-semibold text-solid-foreground hover:opacity-90"
      >
        Go home
      </a>
    </main>
  );
}
