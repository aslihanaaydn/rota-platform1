import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  buildLocationMapUrl,
  buildLocationPreviewLayout,
  isLiveLocationActive,
  SharedLocationMessage,
} from "../utils/locationMessages";

interface LocationMessageCardProps {
  location: SharedLocationMessage;
}

const LocationMessageCard = ({ location }: LocationMessageCardProps) => {
  const { t, i18n } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  const [previewUnavailable, setPreviewUnavailable] = useState(false);
  const preview = useMemo(
    () => buildLocationPreviewLayout(location),
    [location.latitude, location.longitude],
  );

  useEffect(() => {
    setPreviewUnavailable(false);
  }, [location.latitude, location.longitude]);

  useEffect(() => {
    if (location.mode !== "live") {
      return;
    }

    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, [location.mode]);

  const isActive = isLiveLocationActive(location, now);
  const updatedAt = new Date(location.updatedAt);
  const hasUsefulTimestamp = updatedAt.getTime() > 0;
  const mapUrl = buildLocationMapUrl(location);

  return (
    <span className="location-message-card">
      <a
        className="location-message-main"
        href={mapUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("chat.openLocationInMaps")}
      >
        <span className="location-message-map" aria-hidden="true">
          <span className="location-message-map-road location-message-map-road-one" />
          <span className="location-message-map-road location-message-map-road-two" />
          {!previewUnavailable && (
            <span
              className="location-message-tile-layer"
              style={{
                left: `calc(50% - ${preview.focusX}px)`,
                top: `calc(50% - ${preview.focusY}px)`,
              }}
            >
              {preview.tiles.map(tile => (
                <img
                  key={tile.key}
                  className="location-message-tile"
                  src={tile.url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  style={{
                    left: `${tile.column * 256}px`,
                    top: `${tile.row * 256}px`,
                  }}
                  onError={() => setPreviewUnavailable(true)}
                />
              ))}
            </span>
          )}
          <span className="location-message-map-shade" />
          <span className="location-message-pin">
            <i className="bx bxs-map" />
          </span>
        </span>
        <span className="location-message-copy">
          <span className="location-message-title-row">
            <strong>
              {t(
                location.mode === "live"
                  ? "chat.liveLocation"
                  : "chat.sharedLocation",
              )}
            </strong>
            {location.mode === "live" && (
              <span
                className={`location-message-status ${isActive ? "is-active" : ""}`}
              >
                {t(
                  isActive
                    ? "chat.liveLocationActive"
                    : "chat.liveLocationEnded",
                )}
              </span>
            )}
          </span>
          <span className="location-message-meta">
            {hasUsefulTimestamp
              ? t("chat.locationUpdatedAt", {
                  time: updatedAt.toLocaleTimeString(i18n.resolvedLanguage, {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })
              : t("chat.openLocationInMaps")}
            {location.accuracy !== null && (
              <>
                {" | "}
                {t("chat.locationAccuracy", {
                  meters: Math.round(location.accuracy),
                })}
              </>
            )}
          </span>
          <span className="location-message-action">
            <i className="bx bx-map-alt" aria-hidden="true" />
            {t("chat.openInMaps")}
          </span>
        </span>
      </a>
      <a
        className="location-message-attribution"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
      >
        &copy; OpenStreetMap
      </a>
    </span>
  );
};

export default LocationMessageCard;
