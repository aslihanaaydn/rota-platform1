export interface RotaWorkOrder {
  id: string;
  code: string;
  title: string;
  description: string;
  operator: string;
  workType: string;
  region: string;
  province: string;
  address: string;
  latitude: number;
  longitude: number;
  requiredPersonnelCount: number;
  vehicleRequired: boolean;
  status: string;
  currentPersonnelId?: string;
  activePersonnelIds?: string[];
  assignedPersonnelCount?: number;
  staffingComplete?: boolean;
  hasActiveVehicle?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface RotaVehicle {
  id: string;
  plate: string;
  model: string;
  region: string;
  province?: string;
  status: string;
  latitude?: number;
  longitude?: number;
  currentPersonnelId?: string;
  currentWorkOrderId?: string;
  assignedAt?: string;
}

export interface ClaimRotaWorkOrder {
  vehicleId?: string;
}

export type RotaPersonnelWorkOrderStatus =
  "en_route" | "on_site" | "paused" | "completed_pending_approval";

export interface UpdateRotaWorkOrderStatus {
  status: RotaPersonnelWorkOrderStatus;
}

export type RotaPlatformRole =
  | "personnel"
  | "field_manager"
  | "province_manager"
  | "region_manager"
  | "superadmin";

export interface RotaOperationsContext {
  platformRole: RotaPlatformRole;
  canClaim: boolean;
  personnelId?: string;
  region?: string;
  province?: string;
  siteId?: string;
}
