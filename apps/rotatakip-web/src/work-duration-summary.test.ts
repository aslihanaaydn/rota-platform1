import { describe, expect, it } from "vitest";
import {
  formatDuration,
  getTotalFieldSeconds,
  getTravelSeconds,
} from "./work-duration-summary";

describe("work duration summary", () => {
  it("calculates travel separately from field time", () => {
    const assignment = {
      enRouteAt: "2026-08-11T08:00:00.000Z",
      onSiteAt: "2026-08-11T08:35:00.000Z",
      billableSeconds: 5400,
    };

    expect(getTravelSeconds(assignment)).toBe(2100);
    expect(getTotalFieldSeconds([assignment])).toBe(5400);
  });

  it("formats durations without rounding stored seconds", () => {
    expect(formatDuration(0)).toBe("0 sn");
    expect(formatDuration(65)).toBe("1 dk 5 sn");
    expect(formatDuration(7265)).toBe("2 sa 1 dk");
    expect(formatDuration(7265, "en")).toBe("2 h 1 m");
    expect(formatDuration(null)).toBe("-");
  });
});
