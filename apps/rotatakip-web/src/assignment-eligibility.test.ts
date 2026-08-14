import { describe, expect, it } from "vitest";
import { canAssignPersonnelToCandidatePool } from "./assignment-eligibility";

describe("candidate-pool assignment eligibility", () => {
  it("allows personnel with an active job into a future candidate pool", () => {
    expect(canAssignPersonnelToCandidatePool("busy", 0)).toBe(true);
  });

  it("keeps unavailable personnel out of candidate pools", () => {
    expect(canAssignPersonnelToCandidatePool("offline", 0)).toBe(false);
  });

  it("requires every-member qualifications before assignment", () => {
    expect(canAssignPersonnelToCandidatePool("available", 1)).toBe(false);
    expect(canAssignPersonnelToCandidatePool("busy", 1)).toBe(false);
  });
});
