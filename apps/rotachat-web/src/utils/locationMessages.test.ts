import { describe, expect, it } from "vitest";

import {
  buildLocationMapUrl,
  buildLocationPreviewLayout,
  createLocationMessage,
  isLiveLocationActive,
  parseLiveLocationSession,
  parseLocationMessage,
} from "./locationMessages";

const location = {
  mode: "live" as const,
  latitude: 41.0082,
  longitude: 28.9784,
  accuracy: 12,
  startedAt: "2026-08-13T10:00:00.000Z",
  updatedAt: "2026-08-13T10:01:00.000Z",
  expiresAt: "2026-08-13T11:00:00.000Z",
  stoppedAt: null,
};

describe("location messages", () => {
  it("round-trips a structured live location message", () => {
    expect(parseLocationMessage(createLocationMessage(location))).toEqual(
      location,
    );
  });

  it("reads legacy Google Maps location messages", () => {
    expect(
      parseLocationMessage(
        "Konum: https://www.google.com/maps?q=41.008200,28.978400",
      ),
    ).toMatchObject({
      mode: "static",
      latitude: 41.0082,
      longitude: 28.9784,
    });
  });

  it("rejects malformed and out-of-range coordinates", () => {
    expect(parseLocationMessage("[[ROTA_LOCATION_V1]]not-json")).toBeNull();
    expect(
      parseLocationMessage(
        createLocationMessage({ ...location, latitude: 120 }),
      ),
    ).toBeNull();
  });

  it("builds an encoded Google Maps URL", () => {
    expect(buildLocationMapUrl(location)).toBe(
      "https://www.google.com/maps/search/?api=1&query=41.008200%2C28.978400",
    );
  });

  it("builds a centered OpenStreetMap preview around the coordinate", () => {
    const preview = buildLocationPreviewLayout(location);

    expect(preview.tiles).toHaveLength(9);
    expect(preview.tiles[0].url).toMatch(
      /^https:\/\/tile\.openstreetmap\.org\/15\/\d+\/\d+\.png$/,
    );
    expect(preview.focusX).toBeGreaterThanOrEqual(256);
    expect(preview.focusX).toBeLessThan(512);
    expect(preview.focusY).toBeGreaterThanOrEqual(256);
    expect(preview.focusY).toBeLessThan(512);
  });

  it("marks live sharing active only before expiry and before stop", () => {
    expect(
      isLiveLocationActive(location, Date.parse("2026-08-13T10:30:00.000Z")),
    ).toBe(true);
    expect(
      isLiveLocationActive(location, Date.parse("2026-08-13T11:01:00.000Z")),
    ).toBe(false);
    expect(
      isLiveLocationActive(
        { ...location, stoppedAt: "2026-08-13T10:15:00.000Z" },
        Date.parse("2026-08-13T10:30:00.000Z"),
      ),
    ).toBe(false);
  });

  it("restores a valid persisted live session", () => {
    expect(
      parseLiveLocationSession(
        JSON.stringify({
          ...location,
          conversationId: "conversation-1",
          messageId: "message-1",
        }),
      ),
    ).toMatchObject({
      conversationId: "conversation-1",
      messageId: "message-1",
      latitude: 41.0082,
    });
  });
});
