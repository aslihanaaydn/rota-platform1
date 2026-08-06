import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge, Button, Spinner } from "reactstrap";

import { Alert } from "../../../components/StableReactstrap";
import {
  claimWorkOrder,
  getAvailableVehicles,
  getOperationsContext,
  getPendingWorkOrders,
  RotaOperationsContext,
  RotaVehicle,
  RotaWorkOrder,
} from "../../../api/operations";

const Jobs = () => {
  const { t, i18n } = useTranslation();
  const [workOrders, setWorkOrders] = useState<RotaWorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<RotaVehicle[]>([]);
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState<string | null>(
    null,
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [operationsContext, setOperationsContext] =
    useState<RotaOperationsContext | null>(null);
  const canClaim = operationsContext?.canClaim === true;

  const loadOperations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextWorkOrders, nextVehicles, nextContext] = await Promise.all([
        getPendingWorkOrders(),
        getAvailableVehicles(),
        getOperationsContext(),
      ]);
      setWorkOrders(nextWorkOrders);
      setVehicles(nextVehicles);
      setOperationsContext(nextContext);
      setSelectedWorkOrderId(current =>
        current && nextWorkOrders.some(item => item.id === current)
          ? current
          : nextWorkOrders[0]?.id || null,
      );
    } catch (loadError) {
      setError(String(loadError || t("jobs.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadOperations();
  }, [loadOperations]);

  const selectedWorkOrder = useMemo(
    () => workOrders.find(item => item.id === selectedWorkOrderId) || null,
    [selectedWorkOrderId, workOrders],
  );

  const matchingVehicles = useMemo(() => {
    if (!selectedWorkOrder) {
      return vehicles;
    }

    return vehicles.filter(
      vehicle =>
        vehicle.region === selectedWorkOrder.region &&
        (!vehicle.province || vehicle.province === selectedWorkOrder.province),
    );
  }, [selectedWorkOrder, vehicles]);

  useEffect(() => {
    setSelectedVehicleId(current =>
      current && matchingVehicles.some(vehicle => vehicle.id === current)
        ? current
        : null,
    );
  }, [matchingVehicles]);

  const onClaim = async () => {
    if (!selectedWorkOrder || !canClaim) {
      return;
    }
    if (selectedWorkOrder.vehicleRequired && !selectedVehicleId) {
      setError(t("jobs.vehicleRequiredError"));
      return;
    }

    setClaiming(true);
    setError(null);
    setNotice(null);
    try {
      await claimWorkOrder(
        selectedWorkOrder.id,
        selectedVehicleId || undefined,
      );
      setNotice(t("jobs.claimed", { code: selectedWorkOrder.code }));
      setSelectedVehicleId(null);
      await loadOperations();
    } catch (claimError) {
      setError(String(claimError || t("jobs.claimFailed")));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <main className="operations-workspace" aria-labelledby="jobs-heading">
      <header className="operations-header">
        <div>
          <span className="operations-eyebrow">Rota Platform</span>
          <h1 id="jobs-heading">{t("jobs.title")}</h1>
          <p>{t("jobs.description")}</p>
        </div>
        <Button
          color="primary"
          outline
          className="operations-refresh"
          onClick={() => void loadOperations()}
          disabled={loading || claiming}
          title={t("jobs.refresh")}
        >
          <i className="bx bx-refresh" aria-hidden="true" />
          <span>{t("jobs.refresh")}</span>
        </Button>
      </header>

      {error && <Alert color="danger">{error}</Alert>}
      {notice && <Alert color="success">{notice}</Alert>}

      {loading ? (
        <div className="operations-loading">
          <Spinner size="sm" />
          <span>{t("common.loading")}</span>
        </div>
      ) : (
        <div className="operations-grid">
          <section className="operations-column" aria-labelledby="pending-jobs">
            <div className="operations-column-heading">
              <div>
                <h2 id="pending-jobs">{t("jobs.pending")}</h2>
                <p>{t("jobs.pendingHint")}</p>
              </div>
              <Badge color="primary" pill>
                {workOrders.length}
              </Badge>
            </div>

            <div className="operations-list">
              {workOrders.length === 0 ? (
                <div className="operations-empty">
                  <i className="bx bx-check-circle" aria-hidden="true" />
                  <strong>{t("jobs.noPending")}</strong>
                  <span>{t("jobs.noPendingHint")}</span>
                </div>
              ) : (
                workOrders.map(workOrder => (
                  <button
                    type="button"
                    key={workOrder.id}
                    className={`work-order-row ${
                      selectedWorkOrderId === workOrder.id ? "active" : ""
                    }`}
                    onClick={() => setSelectedWorkOrderId(workOrder.id)}
                  >
                    <span className="work-order-row-topline">
                      <strong>{workOrder.code}</strong>
                      {workOrder.vehicleRequired && (
                        <Badge color="warning">
                          {t("jobs.vehicleRequired")}
                        </Badge>
                      )}
                    </span>
                    <span className="work-order-title">{workOrder.title}</span>
                    <span className="work-order-location">
                      <i className="bx bx-map" aria-hidden="true" />
                      {workOrder.province}, {workOrder.region}
                    </span>
                    <time dateTime={workOrder.createdAt}>
                      {new Date(workOrder.createdAt).toLocaleString(
                        i18n.resolvedLanguage,
                      )}
                    </time>
                  </button>
                ))
              )}
            </div>
          </section>

          <section
            className="operations-column"
            aria-labelledby="available-vehicles"
          >
            <div className="operations-column-heading">
              <div>
                <h2 id="available-vehicles">{t("jobs.availableVehicles")}</h2>
                <p>
                  {selectedWorkOrder
                    ? t("jobs.vehicleScope", {
                        province: selectedWorkOrder.province,
                      })
                    : t("jobs.selectWorkFirst")}
                </p>
              </div>
              <Badge color="success" pill>
                {matchingVehicles.length}
              </Badge>
            </div>

            <div className="operations-list vehicle-list">
              {matchingVehicles.length === 0 ? (
                <div className="operations-empty">
                  <i className="bx bx-car" aria-hidden="true" />
                  <strong>{t("jobs.noVehicles")}</strong>
                  <span>{t("jobs.noVehiclesHint")}</span>
                </div>
              ) : (
                matchingVehicles.map(vehicle => (
                  <label
                    key={vehicle.id}
                    className={`vehicle-row ${
                      selectedVehicleId === vehicle.id ? "active" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="work-order-vehicle"
                      checked={selectedVehicleId === vehicle.id}
                      onChange={() => setSelectedVehicleId(vehicle.id)}
                      disabled={!selectedWorkOrder || !canClaim}
                    />
                    <span className="vehicle-icon" aria-hidden="true">
                      <i className="bx bx-car" />
                    </span>
                    <span className="vehicle-copy">
                      <strong>{vehicle.plate}</strong>
                      <span>{vehicle.model}</span>
                      <small>
                        {vehicle.province || vehicle.region} ·{" "}
                        {vehicle.status === "assigned"
                          ? t("jobs.assignedToYou")
                          : t("jobs.available")}
                      </small>
                    </span>
                  </label>
                ))
              )}
            </div>

            <div className="operations-actionbar">
              {selectedWorkOrder && (
                <div>
                  <strong>{selectedWorkOrder.code}</strong>
                  <span>
                    {selectedVehicleId
                      ? t("jobs.vehicleSelected", {
                          plate:
                            matchingVehicles.find(
                              vehicle => vehicle.id === selectedVehicleId,
                            )?.plate ?? "",
                        })
                      : selectedWorkOrder.vehicleRequired
                        ? t("jobs.mustSelectVehicle")
                        : t("jobs.vehicleOptional")}
                  </span>
                </div>
              )}
              <Button
                color="primary"
                onClick={() => void onClaim()}
                disabled={
                  !selectedWorkOrder ||
                  !canClaim ||
                  claiming ||
                  (selectedWorkOrder.vehicleRequired && !selectedVehicleId)
                }
              >
                {claiming ? (
                  <Spinner size="sm" />
                ) : (
                  <i className="bx bx-check" aria-hidden="true" />
                )}
                <span>
                  {canClaim ? t("jobs.accept") : t("jobs.adminViewOnly")}
                </span>
              </Button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
};

export default Jobs;
