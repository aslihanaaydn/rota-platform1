import { describe, expect, it } from "vitest";
import { canEditWorkOrder, getRolePermissions } from "./permissions";

describe("RotaTakip web role permissions", () => {
  it.each([
    ["personnel", false, false, false, false, false, false, false],
    ["field_manager", false, false, false, true, false, false, false],
    ["province_manager", true, true, true, true, false, false, false],
    ["region_manager", true, true, true, true, false, true, false],
    ["superadmin", true, true, true, true, true, true, true],
  ])(
    "applies the %s capability matrix",
    (
      role,
      canCreateWorkOrder,
      canCloseWorkOrder,
      canReleaseAnyVehicle,
      canViewVehicleHistory,
      canCreatePersonnel,
      canCreateVehicle,
      canCreateSite,
    ) => {
      expect(getRolePermissions(role)).toEqual({
        canCreateWorkOrder,
        canCloseWorkOrder,
        canReleaseAnyVehicle,
        canViewVehicleHistory,
        canCreatePersonnel,
        canCreateVehicle,
        canCreateSite,
      });
    },
  );

  it("allows the creator and strictly higher roles to edit a work order", () => {
    const order = {
      createdBy: "province-owner",
      createdByRole: "province_manager",
    };

    expect(
      canEditWorkOrder(
        { id: "province-owner", role: "province_manager" },
        order,
      ),
    ).toBe(true);
    expect(
      canEditWorkOrder(
        { id: "other-province", role: "province_manager" },
        order,
      ),
    ).toBe(false);
    expect(
      canEditWorkOrder({ id: "region", role: "region_manager" }, order),
    ).toBe(true);
    expect(
      canEditWorkOrder({ id: "superadmin", role: "superadmin" }, order),
    ).toBe(true);
    expect(
      canEditWorkOrder(
        { id: "other-superadmin", role: "superadmin" },
        {
          createdBy: "superadmin-owner",
          createdByRole: "superadmin",
        },
      ),
    ).toBe(true);
  });

  it("denies unknown roles and work orders without a known creator role", () => {
    expect(getRolePermissions("unknown")).toEqual({
      canCreateWorkOrder: false,
      canCloseWorkOrder: false,
      canReleaseAnyVehicle: false,
      canViewVehicleHistory: false,
      canCreatePersonnel: false,
      canCreateVehicle: false,
      canCreateSite: false,
    });
    expect(
      canEditWorkOrder(
        { id: "region", role: "region_manager" },
        { createdBy: "owner" },
      ),
    ).toBe(false);
  });
});
