import { describe, expect, it } from "vitest";
import { shouldShowMessageNotification } from "./conversationNotifications";

describe("conversation notifications", () => {
  it("shows notifications for conversations that are not muted", () => {
    expect(
      shouldShowMessageNotification({
        content: "Routine update",
        isMuted: false,
        username: "emir",
      }),
    ).toBe(true);
  });

  it("suppresses unmentioned messages in muted conversations", () => {
    expect(
      shouldShowMessageNotification({
        content: "Routine update",
        isMuted: true,
        username: "emir",
      }),
    ).toBe(false);
  });

  it("allows case-insensitive mentions in muted conversations", () => {
    expect(
      shouldShowMessageNotification({
        content: "Please check this, @EMIR",
        isMuted: true,
        username: "emir",
      }),
    ).toBe(true);
  });
});
