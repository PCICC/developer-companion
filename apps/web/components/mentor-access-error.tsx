import Link from "next/link";
import { Card, CardContent } from "@pcic/ui";

export function MentorAccessError() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <Card>
        <CardContent className="p-6">
          <h1 className="font-heading text-xl font-semibold text-foreground">
            Mentor access could not be verified
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Please check your connection and try again.
          </p>
          <Link
            href="/login?next=%2Fmentor"
            className="mt-5 inline-flex text-sm font-semibold text-primary"
          >
            Return to sign in
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
