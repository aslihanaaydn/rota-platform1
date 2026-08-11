CREATE TYPE "RotaWorkOrderAssignmentProgressStatus" AS ENUM (
  'accepted',
  'en_route',
  'on_site',
  'completed_pending_approval'
);

ALTER TABLE "rota_work_order_assignments"
ADD COLUMN "progressStatus" "RotaWorkOrderAssignmentProgressStatus" NOT NULL DEFAULT 'accepted',
ADD COLUMN "progressUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "rota_work_order_assignments" AS assignment
SET
  "progressStatus" = CASE work_order."status"
    WHEN 'en_route' THEN 'en_route'::"RotaWorkOrderAssignmentProgressStatus"
    WHEN 'on_site' THEN 'on_site'::"RotaWorkOrderAssignmentProgressStatus"
    WHEN 'completed_pending_approval' THEN 'completed_pending_approval'::"RotaWorkOrderAssignmentProgressStatus"
    ELSE 'accepted'::"RotaWorkOrderAssignmentProgressStatus"
  END,
  "progressUpdatedAt" = work_order."updatedAt"
FROM "rota_work_orders" AS work_order
WHERE assignment."workOrderId" = work_order."id"
  AND assignment."releasedAt" IS NULL;
