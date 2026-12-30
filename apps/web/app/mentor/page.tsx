import Link from "next/link";
import { Card, CardContent, PageHeader } from "@pcic/ui";
import { MentorAccessError } from "../../components/mentor-access-error";
import { requireMentorAccess } from "../../lib/auth/require-mentor";

export default async function MentorDashboardPage() {
  const session = await requireMentorAccess("/mentor");
  if (!session) return <MentorAccessError />;

  const mentorName =
    session.user.user_metadata?.full_name ??
    session.user.user_metadata?.name ??
    session.user.email?.split("@")[0] ??
    "Mentor";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link href="/mentor" className="inline-flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-hero font-heading text-lg font-bold text-white">
              P
            </span>
            <span>
              <span className="block font-heading text-base font-bold text-foreground">PCIC</span>
              <span className="block font-mono text-[0.6rem] uppercase tracking-wider text-muted-foreground">
                Developer Companion
              </span>
            </span>
          </Link>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-secondary"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <PageHeader
          eyebrow="Mentor workspace"
          title="Mentor Dashboard"
          description={`Welcome back, ${mentorName}. Here is your mentoring overview.`}
        />

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Assigned projects",
              description: "Your assigned projects will appear here.",
            },
            {
              title: "Milestones",
              description: "Track upcoming and completed milestones here.",
            },
            {
              title: "Student progress",
              description: "Review progress updates from your students here.",
            },
          ].map((section) => (
            <Card key={section.title}>
              <CardContent className="p-5">
                <h2 className="font-heading text-lg font-semibold text-foreground">
                  {section.title}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">{section.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
