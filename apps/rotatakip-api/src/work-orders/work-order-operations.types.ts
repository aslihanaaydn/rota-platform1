import type { WorkOrderQualification } from './work-order.types';

export const ARTIFACT_KINDS = [
  'document',
  'completion_report',
  'damage_photo',
  'customer_signature',
  'customer_approval_photo',
] as const;

export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

export interface UpdateWorkOrderOperationsInput {
  qualificationRequirements?: WorkOrderQualification[];
  materials?: Array<{
    name: string;
    unit: string;
    plannedAmount: number;
  }>;
  dependencyIds?: string[];
  delayCategory?: string;
  delayReason?: string;
  postponedUntil?: string;
  customerApprovalRequired?: boolean;
}

export interface UpdateMaterialUsageInput {
  usedAmount: number;
  shortageNote?: string;
}

export interface CreateHandoverInput {
  toPersonnelId: string;
  reason: string;
}

export interface ResolveHandoverInput {
  approved: boolean;
}

export interface EscalateWorkOrderInput {
  level: 'manager' | 'critical';
  reason: string;
}

export interface UpsertQualificationInput {
  code: string;
  title: string;
  expiresAt?: string;
  verified?: boolean;
}

export interface CreateWorkOrderTemplateInput {
  name: string;
  description?: string;
  config: Record<string, unknown>;
}

export interface UploadedOperationFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}
