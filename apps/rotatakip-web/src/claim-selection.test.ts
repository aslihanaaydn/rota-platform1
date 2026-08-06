import { describe, expect, it } from "vitest";
import {
  getEligibleClaimVehicles,
  getInitialClaimVehicleId,
} from "./claim-selection";

const requiredWork = {
  region: "Marmara",
  province: "İstanbul",
  vehicleRequired: true,
};

const vehicles = [
  {
    id: "held",
    region: "Marmara",
    province: "İstanbul",
    status: "assigned",
    currentPersonnelId: "personnel-1",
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
    currentPersonnelId: "personnel-2",
  },
];

describe("work-order claim vehicle selection", () => {
  it("offers available vehicles and the current personnel vehicle in scope", () => {
    expect(
      getEligibleClaimVehicles(requiredWork, vehicles, "personnel-1").map(
        (vehicle) => vehicle.id,
      ),
    ).toEqual(["held", "available"]);
  });

  it("automatically reuses the held vehicle for a vehicle-required work", () => {
    const eligible = getEligibleClaimVehicles(
      requiredWork,
      vehicles,
      "personnel-1",
    );
    expect(
      getInitialClaimVehicleId(requiredWork, eligible, "personnel-1"),
    ).toBe("held");
  });

  it("does not automatically attach a held vehicle to optional work", () => {
    const optionalWork = { ...requiredWork, vehicleRequired: false };
    expect(
      getInitialClaimVehicleId(optionalWork, vehicles, "personnel-1"),
    ).toBe("");
  });
});
