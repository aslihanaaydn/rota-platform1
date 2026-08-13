UPDATE "rota_vehicle_assignments" AS assignment
SET
  "releasedAt" = COALESCE(work_order."completionReportedAt", NOW()),
  "releaseReason" = 'completion_reported'
FROM "rota_work_orders" AS work_order
WHERE assignment."workOrderId" = work_order."id"
  AND assignment."releasedAt" IS NULL
  AND work_order."status" = 'completed_pending_approval';

UPDATE "rota_vehicles" AS vehicle
SET "status" = 'available'
WHERE vehicle."status" = 'assigned'
  AND NOT EXISTS (
    SELECT 1
    FROM "rota_vehicle_assignments" AS assignment
    WHERE assignment."vehicleId" = vehicle."id"
      AND assignment."releasedAt" IS NULL
  );
