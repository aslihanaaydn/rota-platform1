const LOCATION_MESSAGE_PREFIX = "[[ROTA_LOCATION_V1]]";

export type SharedLocationMode = "static" | "live";

export interface SharedLocationMessage {
  mode: SharedLocationMode;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  startedAt: string;
  updatedAt: string;
  expiresAt: string | null;
  stoppedAt: string | null;
}

export interface LiveLocationSession extends SharedLocationMessage {
  conversationId: string;
  messageId: string;
}

export interface LocationPreviewTile {
  key: string;
  url: string;
  column: number;
  row: number;
}

export interface LocationPreviewLayout {
  tiles: LocationPreviewTile[];
  focusX: number;
  focusY: number;
}

const MAP_TILE_SIZE = 256;
const MAP_PREVIEW_ZOOM = 15;
const MAX_MERCATOR_LATITUDE = 85.05112878;

const LEGACY_LOCATION_PATTERN =
  /^(?:Location|Konum):\s*https?:\/\/(?:www\.)?google\.com\/maps\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\s*$/i;

const isValidCoordinate = (latitude: number, longitude: number) =>
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  longitude >= -180 &&
  longitude <= 180;

const toIsoDate = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const normalizeLocation = (value: any): SharedLocationMessage | null => {
  const latitude = Number(value?.latitude);
  const longitude = Number(value?.longitude);
  const mode = value?.mode === "live" ? "live" : "static";
  const startedAt = toIsoDate(value?.startedAt);
  const updatedAt = toIsoDate(value?.updatedAt);

  if (!isValidCoordinate(latitude, longitude) || !startedAt || !updatedAt) {
    return null;
  }

  const accuracy = Number(value?.accuracy);

  return {
    mode,
    latitude,
    longitude,
    accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null,
    startedAt,
    updatedAt,
    expiresAt: mode === "live" ? toIsoDate(value?.expiresAt) : null,
    stoppedAt: mode === "live" ? toIsoDate(value?.stoppedAt) : null,
  };
};

export const createLocationMessage = (location: SharedLocationMessage) =>
  `${LOCATION_MESSAGE_PREFIX}${JSON.stringify(location)}`;

export const parseLocationMessage = (
  content?: string | null,
): SharedLocationMessage | null => {
  const text = content?.trim();

  if (!text) {
    return null;
  }

  if (text.startsWith(LOCATION_MESSAGE_PREFIX)) {
    try {
      return normalizeLocation(
        JSON.parse(text.slice(LOCATION_MESSAGE_PREFIX.length)),
      );
    } catch {
      return null;
    }
  }

  const legacyMatch = text.match(LEGACY_LOCATION_PATTERN);
  if (!legacyMatch) {
    return null;
  }

  const latitude = Number(legacyMatch[1]);
  const longitude = Number(legacyMatch[2]);
  if (!isValidCoordinate(latitude, longitude)) {
    return null;
  }

  const timestamp = new Date(0).toISOString();
  return {
    mode: "static",
    latitude,
    longitude,
    accuracy: null,
    startedAt: timestamp,
    updatedAt: timestamp,
    expiresAt: null,
    stoppedAt: null,
  };
};

export const buildLocationMapUrl = (
  location: Pick<SharedLocationMessage, "latitude" | "longitude">,
) => {
  const query = `${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
};

export const buildLocationPreviewLayout = (
  location: Pick<SharedLocationMessage, "latitude" | "longitude">,
): LocationPreviewLayout => {
  const tileCount = 2 ** MAP_PREVIEW_ZOOM;
  const latitude = Math.max(
    -MAX_MERCATOR_LATITUDE,
    Math.min(MAX_MERCATOR_LATITUDE, location.latitude),
  );
  const latitudeRadians = (latitude * Math.PI) / 180;
  const worldX = ((location.longitude + 180) / 360) * tileCount;
  const worldY =
    ((1 - Math.asinh(Math.tan(latitudeRadians)) / Math.PI) / 2) * tileCount;
  const centerTileX = Math.floor(worldX);
  const centerTileY = Math.floor(worldY);
  const tiles: LocationPreviewTile[] = [];

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const rawX = centerTileX + column - 1;
      const x = ((rawX % tileCount) + tileCount) % tileCount;
      const y = Math.max(0, Math.min(tileCount - 1, centerTileY + row - 1));

      tiles.push({
        key: `${row}-${column}-${MAP_PREVIEW_ZOOM}-${x}-${y}`,
        url: `https://tile.openstreetmap.org/${MAP_PREVIEW_ZOOM}/${x}/${y}.png`,
        column,
        row,
      });
    }
  }

  return {
    tiles,
    focusX: MAP_TILE_SIZE * (1 + (worldX - centerTileX)),
    focusY: MAP_TILE_SIZE * (1 + (worldY - centerTileY)),
  };
};

export const isLiveLocationActive = (
  location: SharedLocationMessage,
  now = Date.now(),
) =>
  location.mode === "live" &&
  !location.stoppedAt &&
  Boolean(location.expiresAt) &&
  new Date(location.expiresAt!).getTime() > now;

export const serializeLiveLocationSession = (session: LiveLocationSession) =>
  JSON.stringify(session);

export const parseLiveLocationSession = (
  value?: string | null,
): LiveLocationSession | null => {
  if (!value) {
    return null;
  }

  try {
    const raw = JSON.parse(value);
    const location = normalizeLocation(raw);
    if (
      !location ||
      location.mode !== "live" ||
      typeof raw.conversationId !== "string" ||
      !raw.conversationId ||
      typeof raw.messageId !== "string" ||
      !raw.messageId
    ) {
      return null;
    }

    return {
      ...location,
      conversationId: raw.conversationId,
      messageId: raw.messageId,
    };
  } catch {
    return null;
  }
};
