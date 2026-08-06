import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import {
  claimWorkOrder,
  getAvailableVehicles,
  getOperationsContext,
  getPendingWorkOrders,
} from "../../../api/operations";
import Jobs from ".";

vi.mock("../../../api/operations", () => ({
  claimWorkOrder: vi.fn(),
  getAvailableVehicles: vi.fn(),
  getOperationsContext: vi.fn(),
  getPendingWorkOrders: vi.fn(),
}));

const mockedClaim = vi.mocked(claimWorkOrder);
const mockedGetVehicles = vi.mocked(getAvailableVehicles);
const mockedGetContext = vi.mocked(getOperationsContext);
const mockedGetWorkOrders = vi.mocked(getPendingWorkOrders);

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
    mockedClaim.mockResolvedValue({} as never);
  });

  afterEach(() => {
    vi.clearAllMocks();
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
  });
});
