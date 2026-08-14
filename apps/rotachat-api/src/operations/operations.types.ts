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
  activeVehicleIds?: string[];
  eligibleVehicleIds?: string[];
  assignments?: Array<{
    personnelId: string;
    personnelName?: string;
    progressStatus: RotaPersonnelWorkOrderStatus | "accepted";
    progressUpdatedAt: string;
    enRouteAt?: string;
    onSiteAt?: string;
    completionReportedAt?: string;
    billableSeconds?: number;
    releasedAt?: string;
  }>;
  auditTrail?: Array<{
    id: string;
    action: string;
    actorId: string;
    actorName?: string;
    actorRole: string;
    createdAt: string;
  }>;
  checklistItems?: Array<{
    id: string;
    position: number;
    title: string;
    required: boolean;
    evidenceRequired: boolean;
    completedAt?: string;
    evidenceNote?: string;
  }>;
  artifacts?: RotaWorkOrderArtifact[];
  customerApprovalRequired?: boolean;
  customerApprovalName?: string;
  customerApprovalAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RotaWorkOrderArtifact {
  id: string;
  kind:
    | "document"
    | "completion_report"
    | "damage_photo"
    | "customer_signature"
    | "customer_approval_photo";
  title: string;
  note?: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedById: string;
  createdAt: string;
}

export interface UploadedOperationFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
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

export interface RotaPersonnelQualification {
  code: string;
  title: string;
  expiresAt?: string;
  verifiedAt?: string;
}

export interface RotaPersonnel {
  id: string;
  fullName: string;
  email: string;
  qualifications?: RotaPersonnelQualification[];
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
  globalScope?: boolean;
}

export interface RotaSlashCommand {
  name: string;
  aliases?: string[];
  description: string;
  usage: string;
  category:
    | "navigation"
    | "conversation"
    | "read"
    | "personnel"
    | "management"
    | "advanced";
  navigationTarget?: string;
  clientAction?:
    | "archive"
    | "mute"
    | "bookmark"
    | "leave"
    | "search"
    | "catchup"
    | "details";
}

export interface ExecuteRotaSlashCommand {
  command: string;
}

export interface RotaSlashCommandResult {
  command: string;
  title: string;
  message: string;
  lines?: string[];
  navigationTarget?: string;
  clientAction?:
    | "archive"
    | "mute"
    | "bookmark"
    | "leave"
    | "search"
    | "catchup"
    | "details";
}
