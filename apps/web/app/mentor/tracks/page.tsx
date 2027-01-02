import { MentorAccessError } from "../../../components/mentor-access-error";
import { requireMentorAccess } from "../../../lib/auth/require-mentor";
import MentorTracksWorkspace from "./workspace";

export default async function MentorTracksPage() {
  const session = await requireMentorAccess("/mentor/tracks");
  if (!session) return <MentorAccessError />;
  return <MentorTracksWorkspace />;
}
