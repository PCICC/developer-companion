import { requireMentorDomain } from "@/lib/mentor-access";
import { CreateTrackForm } from "./create-track-form";

export default async function NewMentorTrackPage() {
  const domain = await requireMentorDomain();
  return <CreateTrackForm domainId={domain.domainId} domainName={domain.domainName} />;
}
