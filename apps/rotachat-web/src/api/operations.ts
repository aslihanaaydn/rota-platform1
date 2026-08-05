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
}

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

export { claimWorkOrder, getAvailableVehicles, getPendingWorkOrders };
