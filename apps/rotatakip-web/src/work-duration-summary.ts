export type AssignmentTiming = {
  claimedAt?: string;
  enRouteAt?: string;
  onSiteAt?: string;
  completionReportedAt?: string;
  billableSeconds?: number;
};

export function getTravelSeconds(assignment: AssignmentTiming): number | null {
  if (!assignment.enRouteAt || !assignment.onSiteAt) return null;

  return Math.max(
    0,
    Math.floor(
      (new Date(assignment.onSiteAt).getTime() -
        new Date(assignment.enRouteAt).getTime()) /
        1000,
    ),
  );
}

export function getTotalFieldSeconds(
  assignments: AssignmentTiming[],
): number {
  return assignments.reduce(
    (total, assignment) => total + (assignment.billableSeconds ?? 0),
    0,
  );
}

export function formatDuration(
  totalSeconds: number | null,
  language: "tr" | "en" = "tr",
): string {
  if (totalSeconds === null) return "-";

  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  const units =
    language === "tr"
      ? { hour: "sa", minute: "dk", second: "sn" }
      : { hour: "h", minute: "m", second: "s" };

  if (hours > 0) return `${hours} ${units.hour} ${minutes} ${units.minute}`;
  if (minutes > 0)
    return `${minutes} ${units.minute} ${remainingSeconds} ${units.second}`;
  return `${remainingSeconds} ${units.second}`;
}
