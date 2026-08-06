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
  vehicleRequired: boolean;
  status: string;
  createdAt: string;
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

const getAvailableVehicles = () =>
  api.get("/operations/vehicles/available") as unknown as Promise<
    RotaVehicle[]
  >;

const claimWorkOrder = (workOrderId: string, vehicleId?: string) =>
  api.create(`/operations/work-orders/${workOrderId}/claim`, {
    vehicleId,
  }) as unknown as Promise<RotaWorkOrder>;

export {
  claimWorkOrder,
  getAvailableVehicles,
  getOperationsContext,
  getPendingWorkOrders,
};
