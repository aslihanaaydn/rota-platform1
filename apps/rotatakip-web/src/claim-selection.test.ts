import { describe, expect, it } from "vitest";
import {
  getEligibleClaimVehicles,
  getInitialClaimVehicleId,
} from "./claim-selection";

const requiredWork = {
  region: "Marmara",
  province: "İstanbul",
  vehicleRequired: true,
  eligibleVehicleIds: ["available"],
};

const vehicles = [
  {
    id: "held",
    region: "Marmara",
    province: "İstanbul",
    status: "assigned",
    currentWorkOrderId: "work-1",
  },
  {
    id: "available",
    region: "Marmara",
    province: "İstanbul",
    status: "available",
  },
  {
    id: "other-province",
    region: "Marmara",
    province: "Kocaeli",
    status: "available",
  },
  {
    id: "other-personnel",
    region: "Marmara",
    province: "İstanbul",
    status: "assigned",
    currentWorkOrderId: "work-2",
  },
];

describe("work-order claim vehicle selection", () => {
  it("offers only available vehicles in the work scope", () => {
    expect(
      getEligibleClaimVehicles(requiredWork, vehicles, "personnel-1").map(
        (vehicle) => vehicle.id,
      ),
    ).toEqual(["available"]);
  });

  it("does not automatically reuse a vehicle attached to another work", () => {
    const eligible = getEligibleClaimVehicles(
      requiredWork,
      vehicles,
      "personnel-1",
    );
    expect(
      getInitialClaimVehicleId(requiredWork, eligible, "personnel-1"),
    ).toBe("");
  });

  it("does not offer vehicles that were not selected for the work", () => {
    expect(
      getEligibleClaimVehicles(
        { ...requiredWork, eligibleVehicleIds: [] },
        vehicles,
        "personnel-1",
      ),
    ).toEqual([]);
  });

  it("does not automatically attach a vehicle to optional work", () => {
    const optionalWork = { ...requiredWork, vehicleRequired: false };
    expect(
      getInitialClaimVehicleId(optionalWork, vehicles, "personnel-1"),
    ).toBe("");
  });
});
