CREATE TYPE "RotaWorkOrderPriority" AS ENUM ('low', 'medium', 'high', 'critical');

ALTER TABLE "rota_work_orders"
ADD COLUMN "priority" "RotaWorkOrderPriority" NOT NULL DEFAULT 'medium';

ALTER TABLE "rota_work_order_checklist_items"
ADD COLUMN "evidenceFileName" TEXT,
ADD COLUMN "evidenceMimeType" TEXT,
ADD COLUMN "evidenceFileSize" INTEGER,
ADD COLUMN "evidenceData" BYTEA,
ADD COLUMN "evidenceUploadedAt" TIMESTAMP(3),
ADD COLUMN "evidenceUploadedById" UUID;

CREATE INDEX "rota_work_order_checklist_items_evidenceUploadedById_evidenceUploadedAt_idx"
ON "rota_work_order_checklist_items"("evidenceUploadedById", "evidenceUploadedAt");

ALTER TABLE "rota_work_order_checklist_items"
ADD CONSTRAINT "rota_work_order_checklist_items_evidenceUploadedById_fkey"
FOREIGN KEY ("evidenceUploadedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
