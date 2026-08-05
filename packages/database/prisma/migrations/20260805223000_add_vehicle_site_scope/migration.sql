ALTER TABLE "rota_vehicles"
ADD COLUMN "siteId" UUID;

ALTER TABLE "rota_vehicles"
ADD CONSTRAINT "rota_vehicles_siteId_fkey"
FOREIGN KEY ("siteId") REFERENCES "rota_sites"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "rota_vehicles_siteId_status_idx"
ON "rota_vehicles"("siteId", "status");
