ALTER TYPE "RotaWorkOrderAuditAction" ADD VALUE 'checklist_updated';

CREATE TABLE "rota_work_order_checklist_items" (
    "id" UUID NOT NULL,
    "workOrderId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "evidenceRequired" BOOLEAN NOT NULL DEFAULT false,
    "evidenceNote" TEXT,
    "completedAt" TIMESTAMP(3),
    "completedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_work_order_checklist_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "rota_work_order_checklist_items_workOrderId_position_key"
ON "rota_work_order_checklist_items"("workOrderId", "position");

CREATE INDEX "rota_work_order_checklist_items_workOrderId_completedAt_idx"
ON "rota_work_order_checklist_items"("workOrderId", "completedAt");

CREATE INDEX "rota_work_order_checklist_items_completedById_completedAt_idx"
ON "rota_work_order_checklist_items"("completedById", "completedAt");

ALTER TABLE "rota_work_order_checklist_items"
ADD CONSTRAINT "rota_work_order_checklist_items_workOrderId_fkey"
FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "rota_work_order_checklist_items"
ADD CONSTRAINT "rota_work_order_checklist_items_completedById_fkey"
FOREIGN KEY ("completedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
