import { APIClient } from "./apiCore";

const api = new APIClient();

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
  requiredPersonnelCount?: number;
  vehicleRequired: boolean;
  status: string;
  currentPersonnelId?: string;
  activePersonnelIds?: string[];
  assignedPersonnelCount?: number;
  staffingComplete?: boolean;
  hasActiveVehicle?: boolean;
  activeVehicleIds?: string[];
  assignments?: Array<{
    personnelId: string;
    personnelName?: string;
    progressStatus:
      | "accepted"
      | "en_route"
      | "on_site"
      | "completed_pending_approval";
    progressUpdatedAt: string;
    enRouteAt?: string;
    onSiteAt?: string;
    completionReportedAt?: string;
    billableSeconds?: number;
    releasedAt?: string;
  }>;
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
  claimedByPersonnelId?: string;
  currentWorkOrderId?: string;
  assignedAt?: string;
}

export interface RotaOperationsContext {
  platformRole:
    | "personnel"
    | "field_manager"
    | "province_manager"
    | "region_manager"
    | "superadmin";
  canClaim: boolean;
  personnelId?: string;
  region?: string;
  province?: string;
  siteId?: string;
}

const getOperationsContext = () =>
  api.get("/operations/context") as unknown as Promise<RotaOperationsContext>;

const getPendingWorkOrders = () =>
  api.get("/operations/work-orders/pending") as unknown as Promise<
    RotaWorkOrder[]
  >;

const getCurrentWorkOrder = () =>
  api.get(
    "/operations/work-orders/current",
  ) as unknown as Promise<RotaWorkOrder | null>;

const getAvailableVehicles = () =>
  api.get("/operations/vehicles/available") as unknown as Promise<
    RotaVehicle[]
  >;

const releaseVehicle = (vehicleId: string) =>
  api.create(
    `/operations/vehicles/${vehicleId}/release`,
    {},
  ) as unknown as Promise<RotaVehicle>;

const claimWorkOrder = (workOrderId: string, vehicleId?: string) =>
  api.create(`/operations/work-orders/${workOrderId}/claim`, {
    vehicleId,
  }) as unknown as Promise<RotaWorkOrder>;

const withdrawFromWorkOrder = (workOrderId: string) =>
  api.create(
    `/operations/work-orders/${workOrderId}/withdraw`,
    {},
  ) as unknown as Promise<RotaWorkOrder>;

export type RotaPersonnelWorkOrderStatus =
  "en_route" | "on_site" | "paused" | "completed_pending_approval";

const updateWorkOrderStatus = (
  workOrderId: string,
  status: RotaPersonnelWorkOrderStatus,
) =>
  api.patch(`/operations/work-orders/${workOrderId}/status`, {
    status,
  }) as unknown as Promise<RotaWorkOrder>;

export {
  claimWorkOrder,
  getAvailableVehicles,
  getCurrentWorkOrder,
  getOperationsContext,
  getPendingWorkOrders,
  releaseVehicle,
  updateWorkOrderStatus,
  withdrawFromWorkOrder,
};
