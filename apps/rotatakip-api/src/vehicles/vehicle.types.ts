export const VEHICLE_STATUSES = [
  'available',
  'assigned',
  'maintenance',
  'inactive',
] as const;

export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export interface Vehicle {
  id: string;
  plate: string;
  model: string;
  region: string;
  province?: string;
  siteId?: string;
  status: VehicleStatus;
  latitude?: number;
  longitude?: number;
  currentPersonnelId?: string;
  currentWorkOrderId?: string;
  assignedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateVehicleInput {
  plate: string;
  model: string;
  region: string;
  province?: string;
  siteId?: string;
  latitude?: number;
  longitude?: number;
}

export interface UpdateVehicleInput {
  plate?: string;
  model?: string;
  region?: string;
  province?: string;
  siteId?: string;
  latitude?: number;
  longitude?: number;
  status?: VehicleStatus;
}

export interface AssignVehicleInput {
  personnelId?: string;
  workOrderId?: string;
}

export interface ReleaseVehicleInput {
  reason?: string;
}

export interface VehicleAssignmentAudit {
  id: string;
  vehicleId: string;
  personnelId: string;
  personnelName?: string;
  workOrderId: string;
  workOrderCode?: string;
  workOrderTitle?: string;
  assignedAt: string;
  releasedAt?: string;
  releaseReason?: string;
  releaseNote?: string;
  releasedById?: string;
  releasedByRole?: string;
  releasedByName?: string;
}
