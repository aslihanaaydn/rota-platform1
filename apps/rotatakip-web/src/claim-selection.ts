export type ClaimableWorkOrder = {
  region?: string;
  province?: string;
  vehicleRequired: boolean;
  eligibleVehicleIds?: string[];
};

export type ClaimableVehicle = {
  id: string;
  region: string;
  province?: string;
  status: string;
  currentWorkOrderId?: string;
};

export function getEligibleClaimVehicles<T extends ClaimableVehicle>(
  workOrder: ClaimableWorkOrder | undefined,
  vehicles: T[],
  _currentPersonnelId?: string,
): T[] {
  if (!workOrder) return [];

  return vehicles.filter(
    (vehicle) =>
      vehicle.region === workOrder.region &&
      (!workOrder.province ||
        !vehicle.province ||
        vehicle.province === workOrder.province) &&
      (!workOrder.eligibleVehicleIds?.length ||
        workOrder.eligibleVehicleIds.includes(vehicle.id)) &&
      vehicle.status === "available",
  );
}

export function getInitialClaimVehicleId<T extends ClaimableVehicle>(
  workOrder: ClaimableWorkOrder,
  _eligibleVehicles: T[],
  _currentPersonnelId?: string,
): string {
  if (!workOrder.vehicleRequired) return "";
  return "";
}
