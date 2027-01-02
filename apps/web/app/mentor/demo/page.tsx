import { MentorAccessError } from "../../../components/mentor-access-error";
import { MentorDemoWorkspace } from "../../../features/mentor-demo/workspace";
import { requireMentorAccess } from "../../../lib/auth/require-mentor";

export const dynamic = "force-dynamic";

export default async function MentorDemoPage() {
  const session = await requireMentorAccess("/mentor/demo");
  if (!session) return <MentorAccessError />;

  return <MentorDemoWorkspace />;
}
