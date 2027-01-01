import { redirect } from "next/navigation";
import { MentorAccessError } from "../../components/mentor-access-error";
import { requireMentorAccess } from "../../lib/auth/require-mentor";

export const dynamic = "force-dynamic";

export default async function MentorDashboardPage() {
  const session = await requireMentorAccess("/mentor");
  if (!session) return <MentorAccessError />;

  redirect("/mentor/demo");
}
