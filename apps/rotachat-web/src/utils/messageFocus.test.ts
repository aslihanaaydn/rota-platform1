import { getMessageFocusBefore } from "./messageFocus";

describe("message focus pagination", () => {
  it("includes the target message in the before-based page", () => {
    expect(getMessageFocusBefore("2026-08-01T12:00:00.000Z")).toBe(
      "2026-08-01T12:00:00.001Z",
    );
  });

  it("ignores an invalid bookmark timestamp", () => {
    expect(getMessageFocusBefore("invalid")).toBeUndefined();
  });
});
