ALTER TABLE "rota_vehicle_assignments"
ADD COLUMN "releaseNote" TEXT,
ADD COLUMN "releasedById" UUID,
ADD COLUMN "releasedByRole" TEXT;

CREATE INDEX "rota_vehicle_assignments_releasedById_releasedAt_idx"
ON "rota_vehicle_assignments"("releasedById", "releasedAt");

ALTER TABLE "rota_vehicle_assignments"
ADD CONSTRAINT "rota_vehicle_assignments_releasedById_fkey"
FOREIGN KEY ("releasedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
