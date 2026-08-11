ALTER TABLE "rota_work_orders"
ADD COLUMN "plannedStartAt" TIMESTAMP(3),
ADD COLUMN "targetCompletionAt" TIMESTAMP(3);

CREATE INDEX "rota_work_orders_status_plannedStartAt_idx"
ON "rota_work_orders"("status", "plannedStartAt");

CREATE INDEX "rota_work_orders_status_targetCompletionAt_idx"
ON "rota_work_orders"("status", "targetCompletionAt");
