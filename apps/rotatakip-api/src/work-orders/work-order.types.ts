export const WORK_ORDER_OPERATORS = [
  'turkcell_mobile',
  'vodafone_mobile',
  'turkcell_fixed',
  'vodafone_fixed',
] as const;

export type WorkOrderOperator = (typeof WORK_ORDER_OPERATORS)[number];

export const WORK_ORDER_TYPES = [
  'fuel_supply',
  'fault_response',
  'periodic_maintenance',
  'site_inspection',
] as const;

export type WorkOrderType = (typeof WORK_ORDER_TYPES)[number];

export const WORK_ORDER_STATUSES = [
  'pending',
  'staffing',
  'accepted',
  'en_route',
  'on_site',
  'paused',
  'completed_pending_approval',
  'completed',
  'cancelled',
] as const;

export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];
export type WorkOrderPriority = 'low' | 'medium' | 'high' | 'critical';

export type WorkOrderSlaStatus =
  | 'unscheduled'
  | 'on_track'
  | 'approaching'
  | 'overdue'
  | 'breached'
  | 'met'
  | 'cancelled';

export const WORK_ORDER_ASSIGNMENT_PROGRESS_STATUSES = [
  'accepted',
  'en_route',
  'on_site',
  'completed_pending_approval',
] as const;

export type WorkOrderAssignmentProgressStatus =
  (typeof WORK_ORDER_ASSIGNMENT_PROGRESS_STATUSES)[number];

export interface WorkOrderAssignment {
  personnelId: string;
  personnelName?: string;
  progressStatus: WorkOrderAssignmentProgressStatus;
  progressUpdatedAt: string;
  claimedAt: string;
  enRouteAt?: string;
  onSiteAt?: string;
  completionReportedAt?: string;
  billableSeconds?: number;
  releasedAt?: string;
  releaseReason?:
    | 'withdrawn'
    | 'paused'
    | 'cancelled'
    | 'completion_reported'
    | 'completed'
    | 'reapproval_rejected';
}

export interface WorkOrderCandidate {
  personnelId: string;
  personnelName?: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'cancelled';
  createdAt: string;
  respondedAt?: string;
}

export interface WorkOrderAuditEntry {
  id: string;
  action:
    | 'created'
    | 'updated'
    | 'declined'
    | 'withdrawn'
    | 'reapproval_accepted'
    | 'reapproval_rejected'
    | 'status_changed'
    | 'checklist_updated'
    | 'operations_updated'
    | 'handover_requested'
    | 'handover_resolved'
    | 'escalated';
  actorId: string;
  actorName?: string;
  actorRole: string;
  createdAt: string;
  changes?: Record<string, { previous: unknown; next: unknown }>;
}

export interface WorkOrderChecklistItem {
  id: string;
  title: string;
  description?: string;
  position: number;
  required: boolean;
  evidenceRequired: boolean;
  stage?: 'operational' | 'pre_start_safety' | 'completion';
  evidenceNote?: string;
  evidenceFileName?: string;
  evidenceMimeType?: string;
  evidenceFileSize?: number;
  evidenceUploadedAt?: string;
  evidenceUploadedById?: string;
  completedAt?: string;
  completedById?: string;
  completedByName?: string;
}

export interface CreateWorkOrderChecklistItemInput {
  title: string;
  description?: string;
  required?: boolean;
  evidenceRequired?: boolean;
  stage?: 'operational' | 'pre_start_safety' | 'completion';
}

export interface WorkOrderQualification {
  code: string;
  title: string;
  scope?: 'every_member' | 'at_least_one';
}

export interface WorkOrderMaterial {
  id: string;
  name: string;
  unit: string;
  plannedAmount: number;
  usedAmount: number;
  shortageNote?: string;
}

export interface WorkOrderArtifact {
  id: string;
  kind:
    | 'document'
    | 'completion_report'
    | 'damage_photo'
    | 'customer_signature'
    | 'customer_approval_photo';
  title: string;
  note?: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedById: string;
  uploadedByName?: string;
  createdAt: string;
}

export interface WorkOrderHandover {
  id: string;
  fromPersonnelId: string;
  fromPersonnelName: string;
  toPersonnelId: string;
  toPersonnelName: string;
  reason: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: string;
  resolvedAt?: string;
}

export interface UpdateWorkOrderChecklistItemInput {
  completed: boolean;
  evidenceNote?: string;
}

export interface UploadedChecklistEvidenceFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface ChecklistEvidenceDownload {
  fileName: string;
  mimeType: string;
  data: Buffer;
}

export interface WorkOrder {
  id: string;
  code: string;
  title: string;
  description: string;
  operator: WorkOrderOperator;
  workType: WorkOrderType;
  region: string;
  province: string;
  siteId: string;
  mapPinCode: string;
  address: string;
  latitude: number;
  longitude: number;
  requiredPersonnelCount: number;
  vehicleRequired: boolean;
  status: WorkOrderStatus;
  priority: WorkOrderPriority;
  plannedStartAt?: string;
  targetCompletionAt?: string;
  slaStatus: WorkOrderSlaStatus;
  minutesUntilDeadline?: number;
  enRouteAt?: string;
  onSiteAt?: string;
  completionReportedAt?: string;
  billableSeconds?: number;
  createdBy: string;
  createdByRole?: string;
  rotaChatGroupId?: string;
  currentPersonnelId?: string;
  activePersonnelIds: string[];
  assignedPersonnelCount: number;
  staffingComplete: boolean;
  hasActiveVehicle: boolean;
  activeVehicleIds: string[];
  activeVehicleId?: string;
  eligibleVehicleIds: string[];
  candidates: WorkOrderCandidate[];
  declinedPersonnelIds: string[];
  assignments: WorkOrderAssignment[];
  requiresReapproval: boolean;
  reapprovalRequestedAt?: string;
  auditTrail: WorkOrderAuditEntry[];
  checklistItems: WorkOrderChecklistItem[];
  qualificationRequirements?: WorkOrderQualification[];
  materials?: WorkOrderMaterial[];
  artifacts?: WorkOrderArtifact[];
  handovers?: WorkOrderHandover[];
  dependencyIds?: string[];
  blockedByDependency?: boolean;
  templateId?: string;
  safetyApprovedAt?: string;
  safetyApprovedById?: string;
  customerApprovalName?: string;
  customerApprovalAt?: string;
  customerApprovalRequired?: boolean;
  delayCategory?: string;
  delayReason?: string;
  postponedUntil?: string;
  escalationLevel?: string;
  escalationReason?: string;
  escalatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkOrderInput {
  code: string;
  title: string;
  description: string;
  operator: WorkOrderOperator;
  workType: WorkOrderType;
  region: string;
  province: string;
  siteId: string;
  mapPinCode: string;
  address: string;
  latitude: number;
  longitude: number;
  requiredPersonnelCount?: number;
  vehicleRequired?: boolean;
  candidatePersonnelIds?: string[];
  eligibleVehicleIds?: string[];
  checklistItems?: CreateWorkOrderChecklistItemInput[];
  qualificationRequirements?: WorkOrderQualification[];
  materials?: Array<{ name: string; unit: string; plannedAmount: number }>;
  dependencyIds?: string[];
  templateId?: string;
  customerApprovalRequired?: boolean;
  plannedStartAt?: string;
  targetCompletionAt?: string;
  priority?: WorkOrderPriority;
  createdBy: string;
}

export interface ClaimWorkOrderInput {
  personnelId: string;
  vehicleId?: string;
}

export interface UpdateWorkOrderStatusInput {
  status: WorkOrderStatus;
  reason?: string;
  category?: string;
}

export interface UpdateWorkOrderInput {
  code?: string;
  title?: string;
  description?: string;
  operator?: WorkOrderOperator;
  workType?: WorkOrderType;
  region?: string;
  province?: string;
  siteId?: string;
  mapPinCode?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  requiredPersonnelCount?: number;
  vehicleRequired?: boolean;
  candidatePersonnelIds?: string[];
  eligibleVehicleIds?: string[];
  checklistItems?: CreateWorkOrderChecklistItemInput[];
  plannedStartAt?: string | null;
  targetCompletionAt?: string | null;
  priority?: WorkOrderPriority;
  qualificationRequirements?: WorkOrderQualification[];
  materials?: Array<{ name: string; unit: string; plannedAmount: number }>;
  dependencyIds?: string[];
  templateId?: string;
  customerApprovalRequired?: boolean;
  delayCategory?: string;
  delayReason?: string;
  postponedUntil?: string;
}

export interface RespondToReapprovalInput {
  approved: boolean;
}
