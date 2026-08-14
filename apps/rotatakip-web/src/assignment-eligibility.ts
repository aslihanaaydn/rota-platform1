export const canAssignPersonnelToCandidatePool = (
  availabilityStatus: string,
  missingQualificationCount: number,
) =>
  ["available", "busy"].includes(availabilityStatus) &&
  missingQualificationCount === 0;
