export enum UserRole {
  Personnel = "personnel",
  FieldManager = "field_manager",
  ProvinceManager = "province_manager",
  RegionManager = "region_manager",
  Superadmin = "superadmin",
}

export enum WorkOrderStatus {
  Waiting = "waiting",
  Accepted = "accepted",
  EnRoute = "en_route",
  OnSite = "on_site",
  Paused = "paused",
  PendingCompletion = "pending_completion",
  Completed = "completed",
  Cancelled = "cancelled",
}

export enum WorkerProgressStatus {
  Accepted = "accepted",
  EnRoute = "en_route",
  OnSite = "on_site",
  Paused = "paused",
  Finished = "finished",
}

export interface WorkOrderSummary {
  id: string;
  code: string;
  title: string;
  operator: string;
  jobType: string;
  region: string;
  province: string;
  siteName: string;
  status: WorkOrderStatus;
  requiredPersonnel: number;
  assignedPersonnel: number;
  createdAt: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export * from "./rotachat.js";
