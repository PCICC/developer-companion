import { MentorAccessError } from "../../../../../components/mentor-access-error";
import { requireMentorAccess } from "../../../../../lib/auth/require-mentor";
import MentorRubricWorkspace from "./workspace";

export default async function MentorRubricPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const session = await requireMentorAccess(
    `/mentor/projects/${encodeURIComponent(projectId)}/rubric`,
  );
  if (!session) return <MentorAccessError />;
  return <MentorRubricWorkspace />;
}
