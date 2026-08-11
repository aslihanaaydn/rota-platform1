CREATE TYPE "RotaWorkOrderCandidateStatus" AS ENUM ('pending', 'accepted', 'declined', 'expired', 'cancelled');

CREATE TABLE "rota_work_order_candidates" (
  "id" UUID NOT NULL,
  "workOrderId" UUID NOT NULL,
  "personnelId" UUID NOT NULL,
  "assignedById" UUID NOT NULL,
  "status" "RotaWorkOrderCandidateStatus" NOT NULL DEFAULT 'pending',
  "respondedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "rota_work_order_candidates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rota_work_order_eligible_vehicles" (
  "workOrderId" UUID NOT NULL,
  "vehicleId" UUID NOT NULL,
  "addedById" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "rota_work_order_eligible_vehicles_pkey" PRIMARY KEY ("workOrderId", "vehicleId")
);

CREATE UNIQUE INDEX "rota_work_order_candidates_workOrderId_personnelId_key"
ON "rota_work_order_candidates"("workOrderId", "personnelId");
CREATE INDEX "rota_work_order_candidates_personnelId_status_createdAt_idx"
ON "rota_work_order_candidates"("personnelId", "status", "createdAt");
CREATE INDEX "rota_work_order_eligible_vehicles_vehicleId_createdAt_idx"
ON "rota_work_order_eligible_vehicles"("vehicleId", "createdAt");

WITH ranked_assignments AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "workOrderId" ORDER BY "assignedAt", "id"
  ) AS position
  FROM "rota_vehicle_assignments"
  WHERE "releasedAt" IS NULL
)
UPDATE "rota_vehicle_assignments" AS assignment
SET
  "releasedAt" = CURRENT_TIMESTAMP,
  "releaseReason" = 'single_vehicle_migration',
  "releaseNote" = 'Released while enforcing one active vehicle per work order.'
FROM ranked_assignments
WHERE assignment."id" = ranked_assignments."id"
  AND ranked_assignments.position > 1;

UPDATE "rota_vehicles" AS vehicle
SET "status" = 'available'
WHERE vehicle."status" = 'assigned'
  AND NOT EXISTS (
    SELECT 1 FROM "rota_vehicle_assignments" AS assignment
    WHERE assignment."vehicleId" = vehicle."id"
      AND assignment."releasedAt" IS NULL
  );

CREATE UNIQUE INDEX "rota_vehicle_assignments_one_active_work_order_idx"
ON "rota_vehicle_assignments"("workOrderId") WHERE "releasedAt" IS NULL;

ALTER TABLE "rota_work_order_candidates"
ADD CONSTRAINT "rota_work_order_candidates_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "rota_work_order_candidates_personnelId_fkey" FOREIGN KEY ("personnelId") REFERENCES "rota_personnel_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "rota_work_order_candidates_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "rota_work_order_eligible_vehicles"
ADD CONSTRAINT "rota_work_order_eligible_vehicles_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "rota_work_order_eligible_vehicles_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "rota_vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "rota_work_order_eligible_vehicles_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
