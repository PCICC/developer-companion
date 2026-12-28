import { notFound } from "next/navigation";
import { MentorDemoWorkspace } from "../../../features/mentor-demo/workspace";

export default function MentorDemoPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <MentorDemoWorkspace />;
}
