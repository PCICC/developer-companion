import { requireMentorDomain } from "@/lib/mentor-access";
import { MyTracks } from "./my-tracks";

export default async function MentorTracksPage() {
  const domain = await requireMentorDomain();
  return <MyTracks domainName={domain.domainName} />;
}
