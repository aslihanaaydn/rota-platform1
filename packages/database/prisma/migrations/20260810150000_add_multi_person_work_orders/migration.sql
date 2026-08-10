ALTER TYPE "RotaWorkOrderStatus" ADD VALUE 'staffing' AFTER 'pending';
ALTER TYPE "RotaWorkOrderAssignmentReleaseReason" ADD VALUE 'withdrawn' BEFORE 'paused';
ALTER TYPE "RotaWorkOrderAuditAction" ADD VALUE 'withdrawn' AFTER 'declined';
ALTER TYPE "RotaIntegrationEventType" ADD VALUE 'work_order_assignment_withdrawn' AFTER 'work_order_claimed';

CREATE UNIQUE INDEX "rota_work_order_assignments_active_work_personnel_key"
ON "rota_work_order_assignments" ("workOrderId", "personnelId")
WHERE "releasedAt" IS NULL;

CREATE UNIQUE INDEX "rota_work_order_assignments_active_personnel_key"
ON "rota_work_order_assignments" ("personnelId")
WHERE "releasedAt" IS NULL;
