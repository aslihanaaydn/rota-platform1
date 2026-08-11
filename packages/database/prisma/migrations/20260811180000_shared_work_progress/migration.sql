ALTER TYPE "RotaWorkOrderAssignmentReleaseReason" ADD VALUE IF NOT EXISTS 'completion_reported';

ALTER TABLE "rota_work_orders"
ADD COLUMN "enRouteAt" TIMESTAMP(3),
ADD COLUMN "onSiteAt" TIMESTAMP(3),
ADD COLUMN "completionReportedAt" TIMESTAMP(3),
ADD COLUMN "billableSeconds" INTEGER;

UPDATE "rota_work_orders" AS work_order
SET
  "enRouteAt" = timing."enRouteAt",
  "onSiteAt" = timing."onSiteAt",
  "completionReportedAt" = timing."completionReportedAt",
  "billableSeconds" = timing."billableSeconds"
FROM (
  SELECT
    "workOrderId",
    MIN("enRouteAt") AS "enRouteAt",
    MIN("onSiteAt") AS "onSiteAt",
    MAX("completionReportedAt") AS "completionReportedAt",
    MAX("billableSeconds") AS "billableSeconds"
  FROM "rota_work_order_assignments"
  GROUP BY "workOrderId"
) AS timing
WHERE work_order."id" = timing."workOrderId";
