import React from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Spinner,
} from "reactstrap";

interface LocationShareModalProps {
  isOpen: boolean;
  isLoading: boolean;
  onClose: () => void;
  onShareCurrent: () => void;
  onShareLive: (durationMinutes: number) => void;
}

const LIVE_LOCATION_DURATIONS = [15, 60, 480];

const LocationShareModal = ({
  isOpen,
  isLoading,
  onClose,
  onShareCurrent,
  onShareLive,
}: LocationShareModalProps) => {
  const { t } = useTranslation();

  return (
    <Modal isOpen={isOpen} toggle={onClose} centered>
      <ModalHeader toggle={onClose}>{t("chat.shareLocation")}</ModalHeader>
      <ModalBody>
        <button
          type="button"
          className="location-share-option"
          disabled={isLoading}
          onClick={onShareCurrent}
        >
          <span className="location-share-option-icon">
            <i className="bx bx-current-location" aria-hidden="true" />
          </span>
          <span>
            <strong>{t("chat.sendCurrentLocation")}</strong>
            <small>{t("chat.sendCurrentLocationDescription")}</small>
          </span>
        </button>

        <div className="location-share-live-section">
          <div className="location-share-live-heading">
            <span className="location-share-option-icon is-live">
              <i className="bx bx-broadcast" aria-hidden="true" />
            </span>
            <span>
              <strong>{t("chat.shareLiveLocation")}</strong>
              <small>{t("chat.shareLiveLocationDescription")}</small>
            </span>
          </div>
          <div className="location-share-duration-list">
            {LIVE_LOCATION_DURATIONS.map(duration => (
              <Button
                key={duration}
                type="button"
                color="light"
                disabled={isLoading}
                onClick={() => onShareLive(duration)}
              >
                {t(
                  duration < 60
                    ? "chat.locationDurationMinutes"
                    : "chat.locationDurationHours",
                  {
                    count: duration < 60 ? duration : duration / 60,
                  },
                )}
              </Button>
            ))}
          </div>
        </div>

        {isLoading && (
          <div className="location-share-loading" role="status">
            <Spinner size="sm" /> {t("chat.gettingLocation")}
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" color="secondary" outline onClick={onClose}>
          {t("common.cancel")}
        </Button>
      </ModalFooter>
    </Modal>
  );
};

export default LocationShareModal;
