export const PLATFORM_ROLES = [
  "personnel",
  "field_manager",
  "province_manager",
  "region_manager",
  "superadmin",
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export type RolePermissions = {
  canCreateWorkOrder: boolean;
  canCloseWorkOrder: boolean;
  canReleaseAnyVehicle: boolean;
  canViewVehicleHistory: boolean;
  canCreatePersonnel: boolean;
  canCreateVehicle: boolean;
  canCreateSite: boolean;
};

const roleLevels: Record<PlatformRole, number> = {
  personnel: 0,
  field_manager: 1,
  province_manager: 2,
  region_manager: 3,
  superadmin: 4,
};

const noPermissions: RolePermissions = {
  canCreateWorkOrder: false,
  canCloseWorkOrder: false,
  canReleaseAnyVehicle: false,
  canViewVehicleHistory: false,
  canCreatePersonnel: false,
  canCreateVehicle: false,
  canCreateSite: false,
};

export function getRolePermissions(role: string): RolePermissions {
  if (!PLATFORM_ROLES.includes(role as PlatformRole)) return noPermissions;

  return {
    canCreateWorkOrder: [
      "province_manager",
      "region_manager",
      "superadmin",
    ].includes(role),
    canCloseWorkOrder: [
      "province_manager",
      "region_manager",
      "superadmin",
    ].includes(role),
    canReleaseAnyVehicle: [
      "province_manager",
      "region_manager",
      "superadmin",
    ].includes(role),
    canViewVehicleHistory: role !== "personnel",
    canCreatePersonnel: role === "superadmin",
    canCreateVehicle: ["region_manager", "superadmin"].includes(role),
    canCreateSite: role === "superadmin",
  };
}

export function canEditWorkOrder(
  actor: { id: string; role: string },
  workOrder: { createdBy: string; createdByRole?: string },
): boolean {
  if (actor.id === workOrder.createdBy) return true;
  if (!PLATFORM_ROLES.includes(actor.role as PlatformRole)) return false;
  if (actor.role === "superadmin") return true;
  if (
    !workOrder.createdByRole ||
    !PLATFORM_ROLES.includes(workOrder.createdByRole as PlatformRole)
  ) {
    return false;
  }

  return (
    roleLevels[actor.role as PlatformRole] >
    roleLevels[workOrder.createdByRole as PlatformRole]
  );
}
