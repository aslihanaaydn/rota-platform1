import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Spinner,
} from "reactstrap";

import { Alert } from "../../../components/StableReactstrap";
import {
  claimWorkOrder,
  getAvailableVehicles,
  getCurrentWorkOrder,
  getOperationsContext,
  getPendingWorkOrders,
  releaseVehicle,
  RotaOperationsContext,
  RotaPersonnelWorkOrderStatus,
  RotaVehicle,
  RotaWorkOrder,
  updateWorkOrderStatus,
  uploadCompletionFile,
  uploadCustomerApprovalFile,
  withdrawFromWorkOrder,
} from "../../../api/operations";

const COMPLETION_FILE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
]);
const MAX_COMPLETION_FILE_BYTES = 10 * 1024 * 1024;
const CUSTOMER_APPROVAL_FILE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const STATUS_ACTIONS: Partial<
  Record<
    string,
    Array<{
      status: RotaPersonnelWorkOrderStatus;
      icon: string;
      color: string;
    }>
  >
> = {
  accepted: [
    { status: "en_route", icon: "bx-navigation", color: "primary" },
    { status: "paused", icon: "bx-pause-circle", color: "warning" },
  ],
  en_route: [
    { status: "on_site", icon: "bx-map-pin", color: "primary" },
    { status: "paused", icon: "bx-pause-circle", color: "warning" },
  ],
  on_site: [
    {
      status: "completed_pending_approval",
      icon: "bx-check-circle",
      color: "success",
    },
    { status: "paused", icon: "bx-pause-circle", color: "warning" },
  ],
};

const WORKFLOW_STEPS = [
  { status: "accepted", icon: "bx-check" },
  { status: "en_route", icon: "bx-navigation" },
  { status: "on_site", icon: "bx-map-pin" },
  { status: "completed_pending_approval", icon: "bx-check-circle" },
] as const;

const humanizeOperationValue = (value: string) =>
  value
    .split("_")
    .map(part => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");

const Jobs = () => {
  const { t, i18n } = useTranslation();
  const [workOrders, setWorkOrders] = useState<RotaWorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<RotaVehicle[]>([]);
  const [currentWorkOrder, setCurrentWorkOrder] =
    useState<RotaWorkOrder | null>(null);
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState<string | null>(
    null,
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [completionFile, setCompletionFile] = useState<File | null>(null);
  const [uploadingCompletionFile, setUploadingCompletionFile] = useState(false);
  const [customerApprovalFile, setCustomerApprovalFile] = useState<File | null>(
    null,
  );
  const [uploadingCustomerApprovalFile, setUploadingCustomerApprovalFile] =
    useState(false);
  const [releasingVehicle, setReleasingVehicle] = useState(false);
  const [acceptedSummary, setAcceptedSummary] = useState<{
    workOrder: RotaWorkOrder;
    vehicle: RotaVehicle | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [operationsContext, setOperationsContext] =
    useState<RotaOperationsContext | null>(null);
  const canClaim = operationsContext?.canClaim === true;

  const operationError = useCallback(
    (value: unknown, fallbackKey: string) => {
      const message = String(value || "");
      if (
        message.includes(
          "A completion file must be uploaded before reporting completion.",
        )
      ) {
        return t("jobs.completionFileRequired");
      }
      if (
        message.includes(
          "Customer approval evidence must be uploaded before reporting completion.",
        )
      ) {
        return t("jobs.customerApprovalRequired");
      }
      return message || t(fallbackKey);
    },
    [t],
  );

  const loadOperations = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent === true;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const [
          nextWorkOrders,
          nextVehicles,
          nextContext,
          nextCurrentWorkOrder,
        ] = await Promise.all([
          getPendingWorkOrders(),
          getAvailableVehicles(),
          getOperationsContext(),
          getCurrentWorkOrder(),
        ]);
        setWorkOrders(nextWorkOrders);
        setVehicles(nextVehicles);
        setOperationsContext(nextContext);
        setCurrentWorkOrder(nextCurrentWorkOrder);
        setSelectedWorkOrderId(current =>
          current && nextWorkOrders.some(item => item.id === current)
            ? current
            : nextWorkOrders[0]?.id || null,
        );
      } catch (loadError) {
        if (!silent) {
          setError(String(loadError || t("jobs.loadFailed")));
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [t],
  );

  useEffect(() => {
    void loadOperations();
    const refreshTimer = window.setInterval(() => {
      void loadOperations({ silent: true });
    }, 5_000);

    return () => window.clearInterval(refreshTimer);
  }, [loadOperations]);

  const selectedWorkOrder = useMemo(
    () => workOrders.find(item => item.id === selectedWorkOrderId) || null,
    [selectedWorkOrderId, workOrders],
  );

  const workVehicles = useMemo(
    () =>
      currentWorkOrder
        ? vehicles.filter(
            vehicle => vehicle.currentWorkOrderId === currentWorkOrder.id,
          )
        : [],
    [currentWorkOrder, vehicles],
  );
  const assignedVehicle = workVehicles[0] || null;
  const completionArtifact = [...(currentWorkOrder?.artifacts || [])]
    .reverse()
    .find(artifact => artifact.kind === "completion_report");
  const customerApprovalArtifact = [...(currentWorkOrder?.artifacts || [])]
    .reverse()
    .find(artifact =>
      ["customer_signature", "customer_approval_photo"].includes(artifact.kind),
    );
  const completionEvidenceReady = Boolean(
    completionArtifact &&
    (!currentWorkOrder?.customerApprovalRequired || customerApprovalArtifact),
  );

  useEffect(() => {
    setCompletionFile(null);
    setCustomerApprovalFile(null);
  }, [currentWorkOrder?.id]);

  const matchingVehicles = useMemo(() => {
    if (!selectedWorkOrder) {
      return [];
    }

    const eligibleVehicleIds = new Set(
      selectedWorkOrder.eligibleVehicleIds ?? [],
    );

    return vehicles.filter(
      vehicle =>
        eligibleVehicleIds.has(vehicle.id) &&
        vehicle.status === "available" &&
        vehicle.region === selectedWorkOrder.region &&
        (!vehicle.province || vehicle.province === selectedWorkOrder.province),
    );
  }, [selectedWorkOrder, vehicles]);

  useEffect(() => {
    setSelectedVehicleId(current => {
      if (current && matchingVehicles.some(vehicle => vehicle.id === current)) {
        return current;
      }
      if (!selectedWorkOrder?.vehicleRequired) {
        return null;
      }
      return null;
    });
  }, [matchingVehicles, selectedWorkOrder]);

  const onClaim = async () => {
    if (!selectedWorkOrder || !canClaim) {
      return;
    }
    if (
      selectedWorkOrder.vehicleRequired &&
      !selectedWorkOrder.hasActiveVehicle &&
      !selectedVehicleId
    ) {
      setError(t("jobs.vehicleRequiredError"));
      return;
    }

    setClaiming(true);
    setError(null);
    setNotice(null);
    try {
      const selectedVehicle =
        vehicles.find(vehicle => vehicle.id === selectedVehicleId) || null;
      const claimedWorkOrder = await claimWorkOrder(
        selectedWorkOrder.id,
        selectedVehicleId || undefined,
      );
      setAcceptedSummary({
        workOrder: claimedWorkOrder?.id ? claimedWorkOrder : selectedWorkOrder,
        vehicle: selectedVehicle,
      });
      setNotice(t("jobs.claimed", { code: selectedWorkOrder.code }));
      setSelectedVehicleId(null);
      await loadOperations();
    } catch (claimError) {
      setError(String(claimError || t("jobs.claimFailed")));
    } finally {
      setClaiming(false);
    }
  };

  const onUpdateStatus = async (status: RotaPersonnelWorkOrderStatus) => {
    if (!currentWorkOrder || !canClaim) {
      return;
    }
    if (status === "completed_pending_approval" && !completionArtifact) {
      setError(t("jobs.completionFileRequired"));
      return;
    }
    if (
      status === "completed_pending_approval" &&
      currentWorkOrder.customerApprovalRequired &&
      !customerApprovalArtifact
    ) {
      setError(t("jobs.customerApprovalRequired"));
      return;
    }

    setUpdatingStatus(true);
    setError(null);
    setNotice(null);
    try {
      await updateWorkOrderStatus(currentWorkOrder.id, status);
      setNotice(
        t("jobs.statusUpdated", { status: t(`jobs.status.${status}`) }),
      );
      await loadOperations({ silent: true });
    } catch (statusError) {
      setError(operationError(statusError, "jobs.statusUpdateFailed"));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const onCompletionFileSelected = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    setError(null);
    setNotice(null);
    if (!file) return;
    if (!COMPLETION_FILE_TYPES.has(file.type)) {
      setCompletionFile(null);
      setError(t("jobs.completionFileTypeError"));
      return;
    }
    if (file.size > MAX_COMPLETION_FILE_BYTES) {
      setCompletionFile(null);
      setError(t("jobs.completionFileSizeError"));
      return;
    }
    setCompletionFile(file);
  };

  const onUploadCompletionFile = async () => {
    if (!currentWorkOrder || !completionFile || !canClaim) return;
    setUploadingCompletionFile(true);
    setError(null);
    setNotice(null);
    try {
      const artifact = await uploadCompletionFile(
        currentWorkOrder.id,
        completionFile,
      );
      setCurrentWorkOrder(current =>
        current?.id === currentWorkOrder.id
          ? {
              ...current,
              artifacts: [...(current.artifacts || []), artifact],
            }
          : current,
      );
      setCompletionFile(null);
      setNotice(t("jobs.completionFileUploaded"));
    } catch (uploadError) {
      setError(operationError(uploadError, "jobs.completionFileUploadFailed"));
    } finally {
      setUploadingCompletionFile(false);
    }
  };

  const onCustomerApprovalFileSelected = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    setError(null);
    setNotice(null);
    if (!file) return;
    if (!CUSTOMER_APPROVAL_FILE_TYPES.has(file.type)) {
      setCustomerApprovalFile(null);
      setError(t("jobs.customerApprovalFileTypeError"));
      return;
    }
    if (file.size > MAX_COMPLETION_FILE_BYTES) {
      setCustomerApprovalFile(null);
      setError(t("jobs.customerApprovalFileSizeError"));
      return;
    }
    setCustomerApprovalFile(file);
  };

  const onUploadCustomerApprovalFile = async () => {
    if (!currentWorkOrder || !customerApprovalFile || !canClaim) return;
    setUploadingCustomerApprovalFile(true);
    setError(null);
    setNotice(null);
    try {
      const artifact = await uploadCustomerApprovalFile(
        currentWorkOrder.id,
        customerApprovalFile,
      );
      setCurrentWorkOrder(current =>
        current?.id === currentWorkOrder.id
          ? {
              ...current,
              artifacts: [...(current.artifacts || []), artifact],
            }
          : current,
      );
      setCustomerApprovalFile(null);
      setNotice(t("jobs.customerApprovalUploaded"));
    } catch (uploadError) {
      setError(
        operationError(uploadError, "jobs.customerApprovalUploadFailed"),
      );
    } finally {
      setUploadingCustomerApprovalFile(false);
    }
  };

  const onWithdraw = async () => {
    if (!currentWorkOrder || currentWorkOrder.status !== "staffing") return;
    setUpdatingStatus(true);
    setError(null);
    setNotice(null);
    try {
      await withdrawFromWorkOrder(currentWorkOrder.id);
      setNotice(t("jobs.withdrawn"));
      await loadOperations({ silent: true });
    } catch (withdrawError) {
      setError(String(withdrawError || t("jobs.withdrawFailed")));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const onReleaseVehicle = async () => {
    if (
      !assignedVehicle ||
      !canClaim ||
      !window.confirm(t("jobs.releaseVehicleConfirm"))
    ) {
      return;
    }

    setReleasingVehicle(true);
    setError(null);
    setNotice(null);
    try {
      await releaseVehicle(assignedVehicle.id);
      setSelectedVehicleId(current =>
        current === assignedVehicle.id ? null : current,
      );
      setNotice(t("jobs.vehicleReleased", { plate: assignedVehicle.plate }));
      await loadOperations({ silent: true });
    } catch (releaseError) {
      setError(String(releaseError || t("jobs.vehicleReleaseFailed")));
    } finally {
      setReleasingVehicle(false);
    }
  };

  const currentSharedStatus = currentWorkOrder?.status;
  const currentStatusActions = currentWorkOrder
    ? (STATUS_ACTIONS[currentSharedStatus || ""] || []).filter(
        action =>
          action.status !== "paused" ||
          (currentWorkOrder.requiredPersonnelCount ?? 1) === 1,
      )
    : [];
  const currentWorkflowIndex = currentSharedStatus
    ? WORKFLOW_STEPS.findIndex(step => step.status === currentSharedStatus)
    : -1;
  const lastStatusUpdate = [...(currentWorkOrder?.auditTrail || [])]
    .reverse()
    .find(entry => entry.action === "status_changed");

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
          disabled={loading || claiming || releasingVehicle}
          title={t("jobs.refresh")}
        >
          <i className="bx bx-refresh" aria-hidden="true" />
          <span>{t("jobs.refresh")}</span>
        </Button>
      </header>

      {error && <Alert color="danger">{error}</Alert>}
      {notice && <Alert color="success">{notice}</Alert>}

      {!loading && assignedVehicle && (
        <section
          className="assigned-vehicle-panel"
          aria-labelledby="assigned-vehicle-title"
        >
          <span className="assigned-vehicle-icon" aria-hidden="true">
            <i className="bx bx-car" />
          </span>
          <div className="assigned-vehicle-copy">
            <span id="assigned-vehicle-title">{t("jobs.myVehicle")}</span>
            <strong>
              {assignedVehicle.plate} · {assignedVehicle.model}
            </strong>
            <small>
              {assignedVehicle.province || assignedVehicle.region}
              {assignedVehicle.assignedAt
                ? ` · ${t("jobs.assignedAt", {
                    date: new Date(assignedVehicle.assignedAt).toLocaleString(
                      i18n.resolvedLanguage,
                    ),
                  })}`
                : ""}
            </small>
          </div>
          {currentWorkOrder?.vehicleRequired ? (
            <Badge color="warning" pill>
              {t("jobs.vehicleRequired")}
            </Badge>
          ) : (
            <Button
              color="danger"
              outline
              onClick={() => void onReleaseVehicle()}
              disabled={releasingVehicle}
            >
              {releasingVehicle ? (
                <Spinner size="sm" />
              ) : (
                <i className="bx bx-log-out" aria-hidden="true" />
              )}
              <span>{t("jobs.releaseVehicle")}</span>
            </Button>
          )}
        </section>
      )}

      {loading ? (
        <div className="operations-loading">
          <Spinner size="sm" />
          <span>{t("common.loading")}</span>
        </div>
      ) : currentWorkOrder ? (
        <section className="current-work" aria-labelledby="current-work-title">
          <div className="current-work-heading">
            <div className="current-work-heading-copy">
              <span className="operations-eyebrow">{t("jobs.current")}</span>
              <span className="current-work-code">{currentWorkOrder.code}</span>
              <h2 id="current-work-title">{currentWorkOrder.title}</h2>
            </div>
          </div>

          <div className="current-work-progress">
            <span>{t("jobs.progress")}</span>
            <ol aria-label={t("jobs.progress")}>
              {WORKFLOW_STEPS.map((step, index) => {
                const isCurrent = index === currentWorkflowIndex;
                const isComplete =
                  currentWorkflowIndex >= 0 && index < currentWorkflowIndex;

                return (
                  <li
                    key={step.status}
                    className={`${isCurrent ? "is-current" : ""} ${
                      isComplete ? "is-complete" : ""
                    }`}
                  >
                    <span className="current-work-progress-marker">
                      <i className={`bx ${step.icon}`} aria-hidden="true" />
                    </span>
                    <span>{t(`jobs.status.${step.status}`)}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="current-work-content">
            <div className="current-work-body">
              <p className="current-work-description">
                {currentWorkOrder.description}
              </p>
              <dl className="current-work-details">
                <div>
                  <i className="bx bx-map" aria-hidden="true" />
                  <span>
                    <dt>{t("jobs.currentLocation")}</dt>
                    <dd>
                      {currentWorkOrder.province}, {currentWorkOrder.region}
                    </dd>
                  </span>
                </div>
                <div>
                  <i className="bx bx-map-pin" aria-hidden="true" />
                  <span>
                    <dt>{t("jobs.address")}</dt>
                    <dd>{currentWorkOrder.address}</dd>
                  </span>
                </div>
                <div>
                  <i className="bx bx-building" aria-hidden="true" />
                  <span>
                    <dt>{t("jobs.operator")}</dt>
                    <dd>
                      {t(`jobs.operators.${currentWorkOrder.operator}`, {
                        defaultValue: humanizeOperationValue(
                          currentWorkOrder.operator,
                        ),
                      })}
                    </dd>
                  </span>
                </div>
                <div>
                  <i className="bx bx-wrench" aria-hidden="true" />
                  <span>
                    <dt>{t("jobs.workType")}</dt>
                    <dd>
                      {t(`jobs.workTypes.${currentWorkOrder.workType}`, {
                        defaultValue: humanizeOperationValue(
                          currentWorkOrder.workType,
                        ),
                      })}
                    </dd>
                  </span>
                </div>
                <div>
                  <i className="bx bx-car" aria-hidden="true" />
                  <span>
                    <dt>{t("jobs.assignedVehicleLabel")}</dt>
                    <dd>
                      {assignedVehicle
                        ? `${assignedVehicle.plate} · ${assignedVehicle.model}`
                        : currentWorkOrder.vehicleRequired
                          ? t("jobs.noVehicleAssigned")
                          : t("jobs.vehicleNotRequired")}
                    </dd>
                  </span>
                </div>
                <div>
                  <i className="bx bx-group" aria-hidden="true" />
                  <span>
                    <dt>{t("jobs.teamStaffing")}</dt>
                    <dd>
                      {currentWorkOrder.assignedPersonnelCount ?? 1}/
                      {currentWorkOrder.requiredPersonnelCount ?? 1}
                    </dd>
                  </span>
                </div>
                {lastStatusUpdate && (
                  <div>
                    <i className="bx bx-user-check" aria-hidden="true" />
                    <span>
                      <dt>{t("jobs.lastStatusUpdate")}</dt>
                      <dd>
                        {t("jobs.lastStatusUpdateBy", {
                          name:
                            lastStatusUpdate.actorName ||
                            lastStatusUpdate.actorId,
                          date: new Date(
                            lastStatusUpdate.createdAt,
                          ).toLocaleString(i18n.resolvedLanguage),
                        })}
                      </dd>
                    </span>
                  </div>
                )}
                <div>
                  <i className="bx bx-calendar" aria-hidden="true" />
                  <span>
                    <dt>{t("jobs.openedAt")}</dt>
                    <dd>
                      {new Date(currentWorkOrder.createdAt).toLocaleString(
                        i18n.resolvedLanguage,
                      )}
                    </dd>
                  </span>
                </div>
              </dl>
            </div>

            <aside className="current-work-command">
              {currentWorkOrder.status === "staffing" ? (
                <div className="current-work-waiting">
                  <span
                    className="current-work-waiting-icon"
                    aria-hidden="true"
                  >
                    <i className="bx bx-group" />
                  </span>
                  <div>
                    <strong>{t("jobs.staffingWaitTitle")}</strong>
                    <span>
                      {t("jobs.staffingWaitDescription", {
                        assigned: currentWorkOrder.assignedPersonnelCount ?? 1,
                        required: currentWorkOrder.requiredPersonnelCount ?? 1,
                      })}
                    </span>
                    <Button
                      color="danger"
                      outline
                      onClick={() => void onWithdraw()}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? <Spinner size="sm" /> : null}
                      <span>{t("jobs.withdraw")}</span>
                    </Button>
                  </div>
                </div>
              ) : currentStatusActions.length > 0 ? (
                <>
                  <div className="current-work-command-heading">
                    <i className="bx bx-navigation" aria-hidden="true" />
                    <div>
                      <strong>{t("jobs.nextStep")}</strong>
                      <span>{t("jobs.currentHint")}</span>
                    </div>
                  </div>
                  {currentWorkOrder.status === "on_site" && (
                    <div className="work-evidence-stack">
                      <div
                        className={`completion-file-upload ${
                          completionArtifact ? "is-complete" : ""
                        }`}
                      >
                        <div className="completion-file-heading">
                          <i
                            className={`bx ${
                              completionArtifact
                                ? "bx-check-circle"
                                : "bx-file-blank"
                            }`}
                            aria-hidden="true"
                          />
                          <div>
                            <strong>{t("jobs.completionFileTitle")}</strong>
                            <span>
                              {completionArtifact
                                ? t("jobs.completionFileReady")
                                : t("jobs.completionFileHint")}
                            </span>
                          </div>
                        </div>
                        {completionArtifact ? (
                          <span className="completion-file-name">
                            <i className="bx bx-paperclip" aria-hidden="true" />
                            {completionArtifact.fileName}
                          </span>
                        ) : (
                          <>
                            <input
                              id={`completion-file-${currentWorkOrder.id}`}
                              className="visually-hidden"
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
                              onChange={onCompletionFileSelected}
                              disabled={uploadingCompletionFile}
                            />
                            <label
                              className="completion-file-picker"
                              htmlFor={`completion-file-${currentWorkOrder.id}`}
                            >
                              <i
                                className="bx bx-folder-open"
                                aria-hidden="true"
                              />
                              <span>
                                {completionFile?.name ||
                                  t("jobs.chooseCompletionFile")}
                              </span>
                            </label>
                            <Button
                              color="primary"
                              outline
                              onClick={() => void onUploadCompletionFile()}
                              disabled={
                                !completionFile || uploadingCompletionFile
                              }
                            >
                              {uploadingCompletionFile ? (
                                <Spinner size="sm" />
                              ) : (
                                <i
                                  className="bx bx-upload"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{t("jobs.uploadCompletionFile")}</span>
                            </Button>
                          </>
                        )}
                      </div>

                      {currentWorkOrder.customerApprovalRequired && (
                        <div
                          className={`completion-file-upload ${
                            customerApprovalArtifact ? "is-complete" : ""
                          }`}
                        >
                          <div className="completion-file-heading">
                            <i
                              className={`bx ${
                                customerApprovalArtifact
                                  ? "bx-check-circle"
                                  : "bx-camera"
                              }`}
                              aria-hidden="true"
                            />
                            <div>
                              <strong>{t("jobs.customerApprovalTitle")}</strong>
                              <span>
                                {customerApprovalArtifact
                                  ? t("jobs.customerApprovalReady")
                                  : t("jobs.customerApprovalHint")}
                              </span>
                            </div>
                          </div>
                          {customerApprovalArtifact ? (
                            <span className="completion-file-name">
                              <i
                                className="bx bx-paperclip"
                                aria-hidden="true"
                              />
                              {customerApprovalArtifact.fileName}
                            </span>
                          ) : (
                            <>
                              <input
                                id={`customer-approval-file-${currentWorkOrder.id}`}
                                className="visually-hidden"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={onCustomerApprovalFileSelected}
                                disabled={uploadingCustomerApprovalFile}
                              />
                              <label
                                className="completion-file-picker"
                                htmlFor={`customer-approval-file-${currentWorkOrder.id}`}
                              >
                                <i
                                  className="bx bx-image-add"
                                  aria-hidden="true"
                                />
                                <span>
                                  {customerApprovalFile?.name ||
                                    t("jobs.chooseCustomerApprovalFile")}
                                </span>
                              </label>
                              <Button
                                color="primary"
                                outline
                                onClick={() =>
                                  void onUploadCustomerApprovalFile()
                                }
                                disabled={
                                  !customerApprovalFile ||
                                  uploadingCustomerApprovalFile
                                }
                              >
                                {uploadingCustomerApprovalFile ? (
                                  <Spinner size="sm" />
                                ) : (
                                  <i
                                    className="bx bx-upload"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>
                                  {t("jobs.uploadCustomerApprovalFile")}
                                </span>
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="current-work-actions">
                    {currentStatusActions.map(action => (
                      <Button
                        key={action.status}
                        color={action.color}
                        outline={action.status === "paused"}
                        onClick={() => void onUpdateStatus(action.status)}
                        disabled={
                          updatingStatus ||
                          (action.status === "completed_pending_approval" &&
                            !completionEvidenceReady)
                        }
                      >
                        {updatingStatus ? (
                          <Spinner size="sm" />
                        ) : (
                          <i
                            className={`bx ${action.icon}`}
                            aria-hidden="true"
                          />
                        )}
                        <span>{t(`jobs.actions.${action.status}`)}</span>
                      </Button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="current-work-waiting">
                  <span
                    className="current-work-waiting-icon"
                    aria-hidden="true"
                  >
                    <i className="bx bx-time-five" />
                  </span>
                  <div>
                    <strong>{t("jobs.approvalWaitTitle")}</strong>
                    <span>{t("jobs.approvalWaitDescription")}</span>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </section>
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
                      <span className="work-order-badges">
                        {workOrder.status === "paused" && (
                          <Badge color="info">{t("jobs.paused")}</Badge>
                        )}
                        {workOrder.status === "staffing" && (
                          <Badge color="warning">
                            {t("jobs.teamCount", {
                              assigned: workOrder.assignedPersonnelCount ?? 0,
                              required: workOrder.requiredPersonnelCount ?? 1,
                            })}
                          </Badge>
                        )}
                        {workOrder.vehicleRequired && (
                          <Badge color="warning">
                            {t("jobs.vehicleRequired")}
                          </Badge>
                        )}
                      </span>
                    </span>
                    <span className="work-order-title">{workOrder.title}</span>
                    <span className="work-order-location">
                      <i className="bx bx-map" aria-hidden="true" />
                      {workOrder.province}, {workOrder.region}
                    </span>
                    <time
                      dateTime={
                        workOrder.status === "paused"
                          ? workOrder.updatedAt || workOrder.createdAt
                          : workOrder.createdAt
                      }
                    >
                      {workOrder.status === "paused"
                        ? t("jobs.pausedAt", {
                            date: new Date(
                              workOrder.updatedAt || workOrder.createdAt,
                            ).toLocaleString(i18n.resolvedLanguage),
                          })
                        : new Date(workOrder.createdAt).toLocaleString(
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
                {selectedWorkOrder?.hasActiveVehicle
                  ? 1
                  : matchingVehicles.length}
              </Badge>
            </div>

            <div className="operations-list vehicle-list">
              {matchingVehicles.length === 0 &&
              selectedWorkOrder?.hasActiveVehicle ? (
                <div className="operations-empty">
                  <i className="bx bx-check-circle" aria-hidden="true" />
                  <strong>{t("jobs.teamVehicleReady")}</strong>
                  <span>{t("jobs.teamVehicleReadyHint")}</span>
                </div>
              ) : matchingVehicles.length === 0 ? (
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
                      : selectedWorkOrder.vehicleRequired &&
                          !selectedWorkOrder.hasActiveVehicle
                        ? t("jobs.mustSelectVehicle")
                        : selectedWorkOrder.hasActiveVehicle
                          ? t("jobs.teamVehicleReady")
                          : t("jobs.vehicleOptional")}
                  </span>
                </div>
              )}
              <div className="operations-action-buttons">
                {selectedVehicleId && (
                  <Button
                    color="secondary"
                    outline
                    onClick={() => setSelectedVehicleId(null)}
                    disabled={claiming}
                  >
                    <i className="bx bx-x" aria-hidden="true" />
                    <span>{t("jobs.clearVehicle")}</span>
                  </Button>
                )}
                <Button
                  color="primary"
                  onClick={() => void onClaim()}
                  disabled={
                    !selectedWorkOrder ||
                    !canClaim ||
                    claiming ||
                    (selectedWorkOrder.vehicleRequired &&
                      !selectedWorkOrder.hasActiveVehicle &&
                      !selectedVehicleId)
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
            </div>
          </section>
        </div>
      )}

      <Modal
        isOpen={Boolean(acceptedSummary)}
        toggle={() => setAcceptedSummary(null)}
        centered
        className="claim-success-modal"
        labelledBy="claim-success-title"
      >
        <ModalHeader toggle={() => setAcceptedSummary(null)}>
          <span className="claim-success-heading">
            <span className="claim-success-icon" aria-hidden="true">
              <i className="bx bx-check" />
            </span>
            <span>
              <small>{t("jobs.acceptedWork")}</small>
              <strong id="claim-success-title">
                {t(
                  acceptedSummary?.workOrder.status === "staffing"
                    ? "jobs.claimStaffingTitle"
                    : "jobs.claimSuccessTitle",
                )}
              </strong>
            </span>
          </span>
        </ModalHeader>
        {acceptedSummary && (
          <ModalBody>
            <p className="claim-success-description">
              {t(
                acceptedSummary.workOrder.status === "staffing"
                  ? "jobs.claimStaffingDescription"
                  : "jobs.claimSuccessDescription",
                {
                  code: acceptedSummary.workOrder.code,
                },
              )}
            </p>
            <div className="claim-success-work">
              <span>{acceptedSummary.workOrder.code}</span>
              <strong>{acceptedSummary.workOrder.title}</strong>
              <small>
                <i className="bx bx-map" aria-hidden="true" />
                {acceptedSummary.workOrder.province},{" "}
                {acceptedSummary.workOrder.region}
              </small>
            </div>
            <dl className="claim-success-details">
              <div>
                <dt>{t("jobs.currentStatus")}</dt>
                <dd>{t(`jobs.status.${acceptedSummary.workOrder.status}`)}</dd>
              </div>
              <div>
                <dt>{t("jobs.assignedVehicleLabel")}</dt>
                <dd>
                  {acceptedSummary.vehicle
                    ? `${acceptedSummary.vehicle.plate} · ${acceptedSummary.vehicle.model}`
                    : acceptedSummary.workOrder.hasActiveVehicle
                      ? t("jobs.teamVehicleReady")
                      : t("jobs.noVehicleAssigned")}
                </dd>
              </div>
            </dl>
            <div className="claim-success-next">
              <i className="bx bx-navigation" aria-hidden="true" />
              <span>
                <strong>{t("jobs.nextStep")}</strong>
                <small>
                  {t(
                    acceptedSummary.workOrder.status === "staffing"
                      ? "jobs.staffingNextStepDescription"
                      : "jobs.nextStepDescription",
                  )}
                </small>
              </span>
            </div>
          </ModalBody>
        )}
        <ModalFooter>
          <Button color="primary" onClick={() => setAcceptedSummary(null)}>
            <i className="bx bx-briefcase" aria-hidden="true" />
            <span>{t("jobs.viewCurrentWork")}</span>
          </Button>
        </ModalFooter>
      </Modal>
    </main>
  );
};

export default Jobs;
