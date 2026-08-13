ALTER TYPE "RotaWorkOrderAuditAction" ADD VALUE IF NOT EXISTS 'operations_updated';
ALTER TYPE "RotaWorkOrderAuditAction" ADD VALUE IF NOT EXISTS 'handover_requested';
ALTER TYPE "RotaWorkOrderAuditAction" ADD VALUE IF NOT EXISTS 'handover_resolved';
ALTER TYPE "RotaWorkOrderAuditAction" ADD VALUE IF NOT EXISTS 'escalated';

CREATE TYPE "RotaWorkOrderArtifactKind" AS ENUM (
  'document',
  'damage_photo',
  'customer_signature',
  'customer_approval_photo'
);

CREATE TYPE "RotaWorkOrderHandoverStatus" AS ENUM (
  'pending',
  'accepted',
  'rejected',
  'cancelled'
);

CREATE TYPE "RotaWorkOrderChecklistStage" AS ENUM (
  'operational',
  'pre_start_safety',
  'completion'
);

ALTER TABLE "rota_work_order_checklist_items"
  ADD COLUMN "stage" "RotaWorkOrderChecklistStage" NOT NULL DEFAULT 'operational';

ALTER TABLE "rota_work_orders"
  ADD COLUMN "templateId" UUID,
  ADD COLUMN "safetyApprovedAt" TIMESTAMP(3),
  ADD COLUMN "safetyApprovedById" UUID,
  ADD COLUMN "customerApprovalName" TEXT,
  ADD COLUMN "customerApprovalAt" TIMESTAMP(3),
  ADD COLUMN "customerApprovalRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "delayCategory" TEXT,
  ADD COLUMN "delayReason" TEXT,
  ADD COLUMN "postponedUntil" TIMESTAMP(3),
  ADD COLUMN "escalationLevel" TEXT,
  ADD COLUMN "escalationReason" TEXT,
  ADD COLUMN "escalatedAt" TIMESTAMP(3);

CREATE TABLE "rota_personnel_qualifications" (
  "id" UUID NOT NULL,
  "personnelId" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3),
  "verifiedAt" TIMESTAMP(3),
  "verifiedById" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "rota_personnel_qualifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rota_work_order_qualification_requirements" (
  "workOrderId" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  CONSTRAINT "rota_work_order_qualification_requirements_pkey" PRIMARY KEY ("workOrderId", "code")
);

CREATE TABLE "rota_work_order_materials" (
  "id" UUID NOT NULL,
  "workOrderId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "plannedAmount" DECIMAL(12,3) NOT NULL,
  "usedAmount" DECIMAL(12,3) NOT NULL DEFAULT 0,
  "shortageNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "rota_work_order_materials_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rota_work_order_artifacts" (
  "id" UUID NOT NULL,
  "workOrderId" UUID NOT NULL,
  "kind" "RotaWorkOrderArtifactKind" NOT NULL,
  "title" TEXT NOT NULL,
  "note" TEXT,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "data" BYTEA NOT NULL,
  "uploadedById" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "rota_work_order_artifacts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rota_work_order_handovers" (
  "id" UUID NOT NULL,
  "workOrderId" UUID NOT NULL,
  "fromPersonnelId" UUID NOT NULL,
  "toPersonnelId" UUID NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "RotaWorkOrderHandoverStatus" NOT NULL DEFAULT 'pending',
  "requestedById" UUID NOT NULL,
  "resolvedById" UUID,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "rota_work_order_handovers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rota_work_order_dependencies" (
  "workOrderId" UUID NOT NULL,
  "dependsOnWorkOrderId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "rota_work_order_dependencies_pkey" PRIMARY KEY ("workOrderId", "dependsOnWorkOrderId"),
  CONSTRAINT "rota_work_order_dependencies_no_self" CHECK ("workOrderId" <> "dependsOnWorkOrderId")
);

CREATE TABLE "rota_work_order_templates" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "config" JSONB NOT NULL,
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "rota_work_order_templates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "rota_personnel_qualifications_personnelId_code_key" ON "rota_personnel_qualifications"("personnelId", "code");
CREATE INDEX "rota_personnel_qualifications_code_expiresAt_idx" ON "rota_personnel_qualifications"("code", "expiresAt");
CREATE INDEX "rota_work_order_qualification_requirements_code_idx" ON "rota_work_order_qualification_requirements"("code");
CREATE INDEX "rota_work_order_materials_workOrderId_idx" ON "rota_work_order_materials"("workOrderId");
CREATE INDEX "rota_work_order_artifacts_workOrderId_kind_createdAt_idx" ON "rota_work_order_artifacts"("workOrderId", "kind", "createdAt");
CREATE INDEX "rota_work_order_handovers_workOrderId_status_createdAt_idx" ON "rota_work_order_handovers"("workOrderId", "status", "createdAt");
CREATE INDEX "rota_work_order_handovers_toPersonnelId_status_idx" ON "rota_work_order_handovers"("toPersonnelId", "status");
CREATE INDEX "rota_work_order_dependencies_dependsOnWorkOrderId_idx" ON "rota_work_order_dependencies"("dependsOnWorkOrderId");
CREATE UNIQUE INDEX "rota_work_order_templates_name_key" ON "rota_work_order_templates"("name");
CREATE INDEX "rota_work_order_templates_createdById_updatedAt_idx" ON "rota_work_order_templates"("createdById", "updatedAt");
CREATE INDEX "rota_work_orders_templateId_idx" ON "rota_work_orders"("templateId");

ALTER TABLE "rota_personnel_qualifications" ADD CONSTRAINT "rota_personnel_qualifications_personnelId_fkey" FOREIGN KEY ("personnelId") REFERENCES "rota_personnel_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rota_personnel_qualifications" ADD CONSTRAINT "rota_personnel_qualifications_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_qualification_requirements" ADD CONSTRAINT "rota_work_order_qualification_requirements_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_materials" ADD CONSTRAINT "rota_work_order_materials_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_artifacts" ADD CONSTRAINT "rota_work_order_artifacts_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_artifacts" ADD CONSTRAINT "rota_work_order_artifacts_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_handovers" ADD CONSTRAINT "rota_work_order_handovers_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_handovers" ADD CONSTRAINT "rota_work_order_handovers_fromPersonnelId_fkey" FOREIGN KEY ("fromPersonnelId") REFERENCES "rota_personnel_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_handovers" ADD CONSTRAINT "rota_work_order_handovers_toPersonnelId_fkey" FOREIGN KEY ("toPersonnelId") REFERENCES "rota_personnel_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_handovers" ADD CONSTRAINT "rota_work_order_handovers_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_handovers" ADD CONSTRAINT "rota_work_order_handovers_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_dependencies" ADD CONSTRAINT "rota_work_order_dependencies_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_dependencies" ADD CONSTRAINT "rota_work_order_dependencies_dependsOnWorkOrderId_fkey" FOREIGN KEY ("dependsOnWorkOrderId") REFERENCES "rota_work_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rota_work_order_templates" ADD CONSTRAINT "rota_work_order_templates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rota_work_orders" ADD CONSTRAINT "rota_work_orders_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "rota_work_order_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
