-- CreateEnum
CREATE TYPE "RotaIntegrationEventType" AS ENUM ('work_order_created', 'work_order_claimed', 'work_order_status_changed');

-- CreateEnum
CREATE TYPE "RotaIntegrationEventStatus" AS ENUM ('pending', 'processing', 'completed', 'failed');

-- CreateTable
CREATE TABLE "rota_integration_events" (
    "id" UUID NOT NULL,
    "workOrderId" UUID NOT NULL,
    "type" "RotaIntegrationEventType" NOT NULL,
    "status" "RotaIntegrationEventStatus" NOT NULL DEFAULT 'pending',
    "payload" JSONB NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_integration_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rota_integration_events_status_availableAt_createdAt_idx" ON "rota_integration_events"("status", "availableAt", "createdAt");

-- CreateIndex
CREATE INDEX "rota_integration_events_workOrderId_createdAt_idx" ON "rota_integration_events"("workOrderId", "createdAt");

-- AddForeignKey
ALTER TABLE "rota_integration_events" ADD CONSTRAINT "rota_integration_events_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
