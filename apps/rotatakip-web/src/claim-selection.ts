export type ClaimableWorkOrder = {
  region?: string;
  province?: string;
  vehicleRequired: boolean;
};

export type ClaimableVehicle = {
  id: string;
  region: string;
  province?: string;
  status: string;
  currentPersonnelId?: string;
};

export function getEligibleClaimVehicles<T extends ClaimableVehicle>(
  workOrder: ClaimableWorkOrder | undefined,
  vehicles: T[],
  currentPersonnelId?: string,
): T[] {
  if (!workOrder) return [];

  return vehicles.filter(
    (vehicle) =>
      vehicle.region === workOrder.region &&
      (!workOrder.province ||
        !vehicle.province ||
        vehicle.province === workOrder.province) &&
      (vehicle.status === "available" ||
        vehicle.currentPersonnelId === currentPersonnelId),
  );
}

export function getInitialClaimVehicleId<T extends ClaimableVehicle>(
  workOrder: ClaimableWorkOrder,
  eligibleVehicles: T[],
  currentPersonnelId?: string,
): string {
  if (!workOrder.vehicleRequired || !currentPersonnelId) return "";

  return (
    eligibleVehicles.find(
      (vehicle) => vehicle.currentPersonnelId === currentPersonnelId,
    )?.id ?? ""
  );
}
