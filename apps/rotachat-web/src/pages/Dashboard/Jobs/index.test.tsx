import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { vi } from "vitest";
import {
  claimWorkOrder,
  getAvailableVehicles,
  getCurrentWorkOrder,
  getOperationsContext,
  getPendingWorkOrders,
  releaseVehicle,
  updateWorkOrderStatus,
  uploadCompletionFile,
  uploadCustomerApprovalFile,
  withdrawFromWorkOrder,
} from "../../../api/operations";
import Jobs from ".";

vi.mock("../../../api/operations", () => ({
  claimWorkOrder: vi.fn(),
  getAvailableVehicles: vi.fn(),
  getCurrentWorkOrder: vi.fn(),
  getOperationsContext: vi.fn(),
  getPendingWorkOrders: vi.fn(),
  releaseVehicle: vi.fn(),
  updateWorkOrderStatus: vi.fn(),
  uploadCompletionFile: vi.fn(),
  uploadCustomerApprovalFile: vi.fn(),
  withdrawFromWorkOrder: vi.fn(),
}));

const mockedClaim = vi.mocked(claimWorkOrder);
const mockedGetVehicles = vi.mocked(getAvailableVehicles);
const mockedGetCurrentWorkOrder = vi.mocked(getCurrentWorkOrder);
const mockedGetContext = vi.mocked(getOperationsContext);
const mockedGetWorkOrders = vi.mocked(getPendingWorkOrders);
const mockedReleaseVehicle = vi.mocked(releaseVehicle);
const mockedUpdateStatus = vi.mocked(updateWorkOrderStatus);
const mockedUploadCompletionFile = vi.mocked(uploadCompletionFile);
const mockedUploadCustomerApprovalFile = vi.mocked(uploadCustomerApprovalFile);
const mockedWithdraw = vi.mocked(withdrawFromWorkOrder);

describe("Jobs", () => {
  beforeEach(() => {
    mockedGetWorkOrders.mockResolvedValue([
      {
        id: "wo_1",
        code: "TM-EF-132201",
        title: "Saha kontrolü",
        description: "Kontrol",
        operator: "turkcell_mobile",
        workType: "site_inspection",
        region: "Marmara",
        province: "İstanbul",
        address: "Kadıköy",
        latitude: 40.99,
        longitude: 29.02,
        vehicleRequired: true,
        eligibleVehicleIds: ["vehicle_1"],
        status: "pending",
        createdAt: "2026-08-05T09:00:00.000Z",
      },
    ]);
    mockedGetVehicles.mockResolvedValue([
      {
        id: "vehicle_1",
        plate: "34 RTA 101",
        model: "Ford Transit",
        region: "Marmara",
        province: "İstanbul",
        status: "available",
      },
    ]);
    mockedGetContext.mockResolvedValue({
      platformRole: "personnel",
      canClaim: true,
      personnelId: "profile_1",
      region: "Marmara",
      province: "İstanbul",
    });
    mockedGetCurrentWorkOrder.mockResolvedValue(null);
    mockedClaim.mockResolvedValue({} as never);
    mockedReleaseVehicle.mockResolvedValue({} as never);
    mockedUpdateStatus.mockResolvedValue({} as never);
    mockedUploadCompletionFile.mockResolvedValue({
      id: "artifact_1",
      kind: "completion_report",
      title: "İş bitirme dosyası",
      fileName: "rapor.pdf",
      mimeType: "application/pdf",
      fileSize: 4,
      uploadedById: "profile_1",
      createdAt: "2026-08-14T09:00:00.000Z",
    });
    mockedUploadCustomerApprovalFile.mockResolvedValue({
      id: "artifact_approval",
      kind: "customer_approval_photo",
      title: "Müşteri onay kanıtı",
      fileName: "onay.png",
      mimeType: "image/png",
      fileSize: 4,
      uploadedById: "profile_1",
      createdAt: "2026-08-14T09:01:00.000Z",
    });
    mockedWithdraw.mockResolvedValue({} as never);
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("requires and forwards a matching vehicle when accepting work", async () => {
    render(<Jobs />);

    expect(await screen.findAllByText("TM-EF-132201")).toHaveLength(2);
    const acceptButton = screen.getByRole("button", { name: "Accept job" });
    expect(acceptButton).toBeDisabled();

    fireEvent.click(screen.getByLabelText(/34 RTA 101/));
    expect(acceptButton).toBeEnabled();
    fireEvent.click(acceptButton);

    await waitFor(() => {
      expect(mockedClaim).toHaveBeenCalledWith("wo_1", "vehicle_1");
    });
    expect(await screen.findByText("Work accepted")).toBeVisible();
    expect(screen.getByText(/34 RTA 101 · Ford Transit/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "View current work" }),
    ).toBeVisible();
  });

  it("does not reuse a vehicle attached to another work", async () => {
    mockedGetWorkOrders.mockResolvedValue([
      {
        id: "wo_1",
        code: "TM-EF-132201",
        title: "Saha kontrolü",
        description: "Kontrol",
        operator: "turkcell_mobile",
        workType: "site_inspection",
        region: "Marmara",
        province: "İstanbul",
        address: "Kadıköy",
        latitude: 40.99,
        longitude: 29.02,
        vehicleRequired: true,
        eligibleVehicleIds: ["available_vehicle"],
        status: "pending",
        createdAt: "2026-08-05T09:00:00.000Z",
      },
    ]);
    mockedGetVehicles.mockResolvedValue([
      {
        id: "held_vehicle",
        plate: "34 RTA 202",
        model: "Renault Master",
        region: "Marmara",
        province: "İstanbul",
        status: "assigned",
        currentWorkOrderId: "other_work",
      },
      {
        id: "available_vehicle",
        plate: "34 RTA 203",
        model: "Ford Transit",
        region: "Marmara",
        province: "İstanbul",
        status: "available",
      },
      {
        id: "unselected_vehicle",
        plate: "34 RTA 204",
        model: "Fiat Doblo",
        region: "Marmara",
        province: "İstanbul",
        status: "available",
      },
    ]);

    render(<Jobs />);

    const acceptButton = await screen.findByRole("button", {
      name: "Accept job",
    });
    expect(acceptButton).toBeDisabled();
    expect(screen.queryByLabelText(/34 RTA 202/)).toBeNull();
    expect(screen.queryByLabelText(/34 RTA 204/)).toBeNull();
    fireEvent.click(screen.getByLabelText(/34 RTA 203/));
    expect(acceptButton).toBeEnabled();

    fireEvent.click(acceptButton);
    await waitFor(() => {
      expect(mockedClaim).toHaveBeenCalledWith("wo_1", "available_vehicle");
    });
  });

  it("does not offer personnel release for a required work vehicle", async () => {
    mockedGetCurrentWorkOrder.mockResolvedValue({
      id: "active_1",
      code: "DEMO-WO-001",
      title: "Active work",
      description: "Active field work",
      operator: "turkcell_mobile",
      workType: "site_inspection",
      region: "İç Anadolu",
      province: "Ankara",
      address: "Ankara",
      latitude: 39.9,
      longitude: 32.8,
      vehicleRequired: true,
      activePersonnelIds: ["profile_1"],
      status: "accepted",
      createdAt: "2026-08-07T08:00:00.000Z",
    });
    mockedGetVehicles.mockResolvedValue([
      {
        id: "held_vehicle",
        plate: "06 RTA 303",
        model: "Toyota Hilux",
        region: "İç Anadolu",
        province: "Ankara",
        status: "assigned",
        currentWorkOrderId: "active_1",
        claimedByPersonnelId: "profile_1",
        assignedAt: "2026-08-07T08:30:00.000Z",
      },
    ]);
    render(<Jobs />);

    expect(
      await screen.findByText("Vehicle attached to this work"),
    ).toBeVisible();
    expect(screen.getAllByText(/06 RTA 303/)).toHaveLength(2);
    expect(screen.queryByLabelText(/06 RTA 303/)).toBeNull();

    expect(
      screen.queryByRole("button", { name: "Detach vehicle from work" }),
    ).toBeNull();
    expect(mockedReleaseVehicle).not.toHaveBeenCalled();
  });

  it("shows current work instead of the claim pool when personnel is busy", async () => {
    mockedGetCurrentWorkOrder.mockResolvedValue({
      id: "active_1",
      code: "DEMO-WO-001",
      title: "Jeneratör yakıt ikmali",
      description: "Aktif saha işi",
      operator: "turkcell_mobile",
      workType: "fuel_supply",
      region: "Marmara",
      province: "İstanbul",
      address: "Demo saha",
      latitude: 41,
      longitude: 29,
      vehicleRequired: false,
      currentPersonnelId: "profile_1",
      status: "accepted",
      createdAt: "2026-08-07T00:00:00.000Z",
    });

    render(<Jobs />);

    expect(await screen.findByText("Jeneratör yakıt ikmali")).toBeVisible();
    expect(screen.getByText("Turkcell Mobile")).toBeVisible();
    expect(screen.getByText("Generator fuel supply")).toBeVisible();
    expect(screen.getByText("Demo saha")).toBeVisible();
    expect(screen.getByRole("list", { name: "Work progress" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Accept job" })).toBeNull();
  });

  it("updates current work progress from RotaChat", async () => {
    mockedGetCurrentWorkOrder.mockResolvedValue({
      id: "active_1",
      code: "DEMO-WO-001",
      title: "Generator refuel",
      description: "Active field work",
      operator: "turkcell_mobile",
      workType: "fuel_supply",
      region: "Marmara",
      province: "Istanbul",
      address: "Demo site",
      latitude: 41,
      longitude: 29,
      vehicleRequired: false,
      currentPersonnelId: "profile_1",
      status: "accepted",
      createdAt: "2026-08-07T00:00:00.000Z",
    });

    render(<Jobs />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Start journey" }),
    );

    await waitFor(() => {
      expect(mockedUpdateStatus).toHaveBeenCalledWith("active_1", "en_route");
    });
  });

  it("uploads completion evidence before enabling the completion request", async () => {
    mockedGetCurrentWorkOrder.mockResolvedValue({
      id: "active_1",
      code: "DEMO-WO-001",
      title: "Generator refuel",
      description: "Active field work",
      operator: "turkcell_mobile",
      workType: "fuel_supply",
      region: "Marmara",
      province: "Istanbul",
      address: "Demo site",
      latitude: 41,
      longitude: 29,
      vehicleRequired: false,
      currentPersonnelId: "profile_1",
      status: "on_site",
      createdAt: "2026-08-07T00:00:00.000Z",
    });

    render(<Jobs />);

    const completionButton = await screen.findByRole("button", {
      name: "Request completion",
    });
    expect(completionButton).toBeDisabled();

    const file = new File(["test"], "rapor.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Choose a file"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Upload file" }));

    await waitFor(() => {
      expect(mockedUploadCompletionFile).toHaveBeenCalledWith("active_1", file);
    });
    expect(
      await screen.findByText("Completion evidence is ready."),
    ).toBeVisible();
    expect(completionButton).toBeEnabled();
  });

  it("requires customer approval evidence when the work order requests it", async () => {
    mockedGetCurrentWorkOrder.mockResolvedValue({
      id: "active_approval",
      code: "DEMO-WO-APPROVAL",
      title: "Customer handover",
      description: "Customer approval is required",
      operator: "turkcell_mobile",
      workType: "site_inspection",
      region: "Marmara",
      province: "Istanbul",
      address: "Demo site",
      latitude: 41,
      longitude: 29,
      vehicleRequired: false,
      customerApprovalRequired: true,
      currentPersonnelId: "profile_1",
      status: "on_site",
      createdAt: "2026-08-07T00:00:00.000Z",
    });

    render(<Jobs />);

    const completionButton = await screen.findByRole("button", {
      name: "Request completion",
    });
    const report = new File(["test"], "rapor.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Choose a file"), {
      target: { files: [report] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Upload file" }));

    await waitFor(() => {
      expect(mockedUploadCompletionFile).toHaveBeenCalledWith(
        "active_approval",
        report,
      );
    });
    expect(completionButton).toBeDisabled();

    const approval = new File(["image"], "onay.png", {
      type: "image/png",
    });
    fireEvent.change(screen.getByLabelText("Choose approval image"), {
      target: { files: [approval] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Upload approval" }));

    await waitFor(() => {
      expect(mockedUploadCustomerApprovalFile).toHaveBeenCalledWith(
        "active_approval",
        approval,
      );
    });
    expect(
      await screen.findByText("Customer approval evidence is ready."),
    ).toBeVisible();
    expect(completionButton).toBeEnabled();
  });

  it("locks field progress and allows withdrawal while staffing", async () => {
    mockedGetCurrentWorkOrder.mockResolvedValue({
      id: "staffing_1",
      code: "DEMO-WO-TEAM",
      title: "Two-person safety work",
      description: "Requires two personnel",
      operator: "turkcell_mobile",
      workType: "site_inspection",
      region: "Marmara",
      province: "Istanbul",
      address: "Demo site",
      latitude: 41,
      longitude: 29,
      requiredPersonnelCount: 2,
      assignedPersonnelCount: 1,
      activePersonnelIds: ["profile_1"],
      staffingComplete: false,
      vehicleRequired: false,
      status: "staffing",
      createdAt: "2026-08-10T09:00:00.000Z",
    });

    render(<Jobs />);

    expect(await screen.findByText("1/2")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Start journey" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Withdraw from work" }));

    await waitFor(() => {
      expect(mockedWithdraw).toHaveBeenCalledWith("staffing_1");
    });
  });

  it("uses one shared work status and keeps the last updater visible", async () => {
    mockedGetCurrentWorkOrder.mockResolvedValue({
      id: "active_team_1",
      code: "DEMO-WO-TEAM",
      title: "Two-person field work",
      description: "Personnel depart independently",
      operator: "turkcell_mobile",
      workType: "site_inspection",
      region: "Marmara",
      province: "Istanbul",
      address: "Demo site",
      latitude: 41,
      longitude: 29,
      requiredPersonnelCount: 2,
      assignedPersonnelCount: 2,
      activePersonnelIds: ["profile_1", "profile_2"],
      staffingComplete: true,
      vehicleRequired: false,
      status: "accepted",
      assignments: [
        {
          personnelId: "profile_1",
          personnelName: "Current Person",
          progressStatus: "en_route",
          progressUpdatedAt: "2026-08-11T08:00:00.000Z",
        },
        {
          personnelId: "profile_2",
          personnelName: "Other Person",
          progressStatus: "accepted",
          progressUpdatedAt: "2026-08-11T08:00:00.000Z",
        },
      ],
      auditTrail: [
        {
          id: "audit_1",
          action: "status_changed",
          actorId: "user_1",
          actorName: "Current Person",
          actorRole: "personnel",
          createdAt: "2026-08-11T08:00:00.000Z",
        },
      ],
      createdAt: "2026-08-11T07:00:00.000Z",
    });

    render(<Jobs />);

    const journeyButton = await screen.findByRole("button", {
      name: "Start journey",
    });
    expect(screen.queryByText(/My progress/)).toBeNull();
    expect(screen.queryByText("Team progress")).toBeNull();
    expect(screen.getByText("Last status update")).toBeVisible();
    expect(screen.getByText(/Current Person/)).toBeVisible();
    fireEvent.click(journeyButton);
    await waitFor(() => {
      expect(mockedUpdateStatus).toHaveBeenCalledWith(
        "active_team_1",
        "en_route",
      );
    });
  });

  it("does not ask a joining team member for a second vehicle", async () => {
    mockedGetWorkOrders.mockResolvedValue([
      {
        id: "staffing_1",
        code: "DEMO-WO-TEAM",
        title: "Two-person safety work",
        description: "Requires two personnel",
        operator: "turkcell_mobile",
        workType: "site_inspection",
        region: "Marmara",
        province: "Istanbul",
        address: "Demo site",
        latitude: 41,
        longitude: 29,
        requiredPersonnelCount: 2,
        assignedPersonnelCount: 1,
        activePersonnelIds: ["profile_2"],
        staffingComplete: false,
        hasActiveVehicle: true,
        vehicleRequired: true,
        status: "staffing",
        createdAt: "2026-08-10T09:00:00.000Z",
      },
    ]);
    mockedGetVehicles.mockResolvedValue([]);
    mockedClaim.mockResolvedValue({
      id: "staffing_1",
      code: "DEMO-WO-TEAM",
      title: "Two-person safety work",
      province: "Istanbul",
      region: "Marmara",
      hasActiveVehicle: true,
      status: "accepted",
    } as never);

    render(<Jobs />);

    const acceptButton = await screen.findByRole("button", {
      name: "Accept job",
    });
    expect(acceptButton).toBeEnabled();
    expect(
      screen.getAllByText("The team vehicle is ready").length,
    ).toBeGreaterThan(0);

    fireEvent.click(acceptButton);
    await waitFor(() => {
      expect(mockedClaim).toHaveBeenCalledWith("staffing_1", undefined);
    });
  });

  it("shows pause details and lets personnel clear a vehicle selection", async () => {
    mockedGetVehicles.mockResolvedValue([
      {
        id: "vehicle_1",
        plate: "34 RTA 101",
        model: "Ford Transit",
        region: "Marmara",
        province: "Istanbul",
        status: "available",
      },
    ]);
    mockedGetWorkOrders.mockResolvedValue([
      {
        id: "paused_1",
        code: "DEMO-WO-PAUSED",
        title: "Paused maintenance",
        description: "Waiting for another person",
        operator: "turkcell_mobile",
        workType: "periodic_maintenance",
        region: "Marmara",
        province: "Istanbul",
        address: "Demo site",
        latitude: 41,
        longitude: 29,
        vehicleRequired: true,
        eligibleVehicleIds: ["vehicle_1"],
        status: "paused",
        createdAt: "2026-08-06T10:00:00.000Z",
        updatedAt: "2026-08-07T11:30:00.000Z",
      },
    ]);

    render(<Jobs />);

    expect(await screen.findByText("Paused")).toBeVisible();
    expect(screen.getByText(/^Paused:/)).toBeVisible();

    const vehicle = screen.getByLabelText(/34 RTA 101/);
    fireEvent.click(vehicle);
    expect(vehicle).toBeChecked();

    fireEvent.click(
      screen.getByRole("button", { name: "Clear vehicle selection" }),
    );
    expect(vehicle).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Accept job" })).toBeDisabled();
  });

  it("refreshes the operations pool in the background", async () => {
    let refresh: TimerHandler | undefined;
    vi.spyOn(window, "setInterval").mockImplementation((handler, delay) => {
      if (delay === 5_000) {
        refresh = handler;
      }
      return 1 as any;
    });

    render(<Jobs />);
    await screen.findByText("Waiting for acceptance");
    expect(mockedGetWorkOrders).toHaveBeenCalledTimes(1);

    await act(async () => {
      if (typeof refresh === "function") {
        refresh();
      }
    });

    await waitFor(() => {
      expect(mockedGetWorkOrders).toHaveBeenCalledTimes(2);
    });
  });
});
