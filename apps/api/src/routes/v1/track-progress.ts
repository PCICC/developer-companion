export type TrackMilestoneStatus =
  "locked" | "available" | "in_progress" | "submitted" | "complete";

export interface ProgressMilestoneInput {
  id: string;
  title: string;
  position: number;
  progressStatus?: TrackMilestoneStatus | null;
  attemptStatus?: "in_progress" | "submitted" | "changes_requested" | "approved" | null;
  submissionStatus?:
    "submitted" | "in_review" | "changes_requested" | "approved" | "rejected" | null;
}

export function calculateTrackProgress(milestones: ProgressMilestoneInput[]) {
  const ordered = [...milestones].sort((a, b) => a.position - b.position);
  let previousIncomplete: ProgressMilestoneInput | undefined;
  const result = ordered.map((milestone) => {
    const blockers = previousIncomplete
      ? [`Complete “${previousIncomplete.title}” before starting this milestone.`]
      : [];
    let status: TrackMilestoneStatus;

    if (blockers.length) {
      status = "locked";
    } else if (
      milestone.progressStatus === "complete" ||
      milestone.attemptStatus === "approved" ||
      milestone.submissionStatus === "approved"
    ) {
      status = "complete";
    } else if (
      milestone.progressStatus === "submitted" ||
      milestone.attemptStatus === "submitted" ||
      milestone.submissionStatus === "submitted" ||
      milestone.submissionStatus === "in_review"
    ) {
      status = "submitted";
    } else if (
      milestone.progressStatus === "in_progress" ||
      milestone.attemptStatus === "in_progress" ||
      milestone.attemptStatus === "changes_requested" ||
      milestone.submissionStatus === "changes_requested" ||
      milestone.submissionStatus === "rejected"
    ) {
      status = "in_progress";
    } else {
      status = "available";
    }

    if (status !== "complete" && !previousIncomplete) previousIncomplete = milestone;
    return {
      id: milestone.id,
      title: milestone.title,
      position: milestone.position,
      status,
      blockers,
    };
  });
  const completedCount = result.filter((milestone) => milestone.status === "complete").length;
  const totalCount = result.length;
  return {
    milestones: result,
    completedCount,
    totalCount,
    progressPercent: totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100),
  };
}
