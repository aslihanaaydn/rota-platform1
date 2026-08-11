DROP INDEX IF EXISTS "rota_vehicle_assignments_one_active_personnel_idx";

ALTER TABLE "rota_work_order_assignments"
ADD COLUMN "enRouteAt" TIMESTAMP(3),
ADD COLUMN "onSiteAt" TIMESTAMP(3),
ADD COLUMN "completionReportedAt" TIMESTAMP(3),
ADD COLUMN "billableSeconds" INTEGER;
