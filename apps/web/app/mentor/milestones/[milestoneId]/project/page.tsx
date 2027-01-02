import { MentorAccessError } from "../../../../../components/mentor-access-error";
import { requireMentorAccess } from "../../../../../lib/auth/require-mentor";
import ProjectBriefEditorWorkspace from "./workspace";

export default async function ProjectBriefEditorPage({
  params,
}: {
  params: Promise<{ milestoneId: string }>;
}) {
  const { milestoneId } = await params;
  const session = await requireMentorAccess(
    `/mentor/milestones/${encodeURIComponent(milestoneId)}/project`,
  );
  if (!session) return <MentorAccessError />;
  return <ProjectBriefEditorWorkspace />;
}
