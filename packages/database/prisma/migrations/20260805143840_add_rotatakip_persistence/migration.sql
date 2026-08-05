-- CreateEnum
CREATE TYPE "RotaPersonnelAvailabilityStatus" AS ENUM ('available', 'busy', 'paused', 'offline');

-- CreateEnum
CREATE TYPE "RotaVehicleStatus" AS ENUM ('available', 'assigned', 'maintenance', 'inactive');

-- CreateEnum
CREATE TYPE "RotaWorkOrderOperator" AS ENUM ('turkcell_mobile', 'vodafone_mobile', 'turkcell_fixed', 'vodafone_fixed');

-- CreateEnum
CREATE TYPE "RotaWorkOrderType" AS ENUM ('fuel_supply', 'fault_response', 'periodic_maintenance', 'site_inspection');

-- CreateEnum
CREATE TYPE "RotaWorkOrderStatus" AS ENUM ('pending', 'accepted', 'en_route', 'on_site', 'paused', 'completed_pending_approval', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "RotaWorkOrderAssignmentReleaseReason" AS ENUM ('paused', 'cancelled', 'completed', 'reapproval_rejected');

-- CreateEnum
CREATE TYPE "RotaWorkOrderAuditAction" AS ENUM ('created', 'updated', 'declined', 'reapproval_accepted', 'reapproval_rejected', 'status_changed');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserRole" ADD VALUE 'field_manager';
ALTER TYPE "UserRole" ADD VALUE 'province_manager';
ALTER TYPE "UserRole" ADD VALUE 'region_manager';
ALTER TYPE "UserRole" ADD VALUE 'superadmin';

-- CreateTable
CREATE TABLE "rota_regions" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_provinces" (
    "id" UUID NOT NULL,
    "regionId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_provinces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_sites" (
    "id" UUID NOT NULL,
    "regionId" UUID NOT NULL,
    "provinceId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "mapPinCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_sites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_personnel_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "availabilityStatus" "RotaPersonnelAvailabilityStatus" NOT NULL DEFAULT 'available',
    "regionId" UUID NOT NULL,
    "provinceId" UUID,
    "siteId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_personnel_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_vehicles" (
    "id" UUID NOT NULL,
    "plate" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "regionId" UUID NOT NULL,
    "provinceId" UUID,
    "status" "RotaVehicleStatus" NOT NULL DEFAULT 'available',
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_work_orders" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "operator" "RotaWorkOrderOperator" NOT NULL,
    "workType" "RotaWorkOrderType" NOT NULL,
    "regionId" UUID NOT NULL,
    "provinceId" UUID NOT NULL,
    "siteId" UUID NOT NULL,
    "mapPinCode" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "requiredPersonnelCount" INTEGER NOT NULL DEFAULT 1,
    "vehicleRequired" BOOLEAN NOT NULL DEFAULT false,
    "status" "RotaWorkOrderStatus" NOT NULL DEFAULT 'pending',
    "createdById" UUID NOT NULL,
    "currentPersonnelId" UUID,
    "requiresReapproval" BOOLEAN NOT NULL DEFAULT false,
    "reapprovalRequestedAt" TIMESTAMP(3),
    "rotaChatGroupId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_work_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_work_order_assignments" (
    "id" UUID NOT NULL,
    "workOrderId" UUID NOT NULL,
    "personnelId" UUID NOT NULL,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMP(3),
    "releaseReason" "RotaWorkOrderAssignmentReleaseReason",

    CONSTRAINT "rota_work_order_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_work_order_declines" (
    "workOrderId" UUID NOT NULL,
    "personnelId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rota_work_order_declines_pkey" PRIMARY KEY ("workOrderId","personnelId")
);

-- CreateTable
CREATE TABLE "rota_work_order_audits" (
    "id" UUID NOT NULL,
    "workOrderId" UUID NOT NULL,
    "action" "RotaWorkOrderAuditAction" NOT NULL,
    "actorId" UUID,
    "actorRole" TEXT NOT NULL,
    "changes" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rota_work_order_audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_vehicle_assignments" (
    "id" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "personnelId" UUID NOT NULL,
    "workOrderId" UUID NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMP(3),
    "releaseReason" TEXT,

    CONSTRAINT "rota_vehicle_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rota_regions_code_key" ON "rota_regions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "rota_regions_name_key" ON "rota_regions"("name");

-- CreateIndex
CREATE INDEX "rota_provinces_name_idx" ON "rota_provinces"("name");

-- CreateIndex
CREATE UNIQUE INDEX "rota_provinces_regionId_code_key" ON "rota_provinces"("regionId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "rota_provinces_regionId_name_key" ON "rota_provinces"("regionId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "rota_sites_code_key" ON "rota_sites"("code");

-- CreateIndex
CREATE UNIQUE INDEX "rota_sites_mapPinCode_key" ON "rota_sites"("mapPinCode");

-- CreateIndex
CREATE INDEX "rota_sites_regionId_provinceId_idx" ON "rota_sites"("regionId", "provinceId");

-- CreateIndex
CREATE UNIQUE INDEX "rota_personnel_profiles_userId_key" ON "rota_personnel_profiles"("userId");

-- CreateIndex
CREATE INDEX "rota_personnel_profiles_regionId_provinceId_availabilitySta_idx" ON "rota_personnel_profiles"("regionId", "provinceId", "availabilityStatus");

-- CreateIndex
CREATE UNIQUE INDEX "rota_vehicles_plate_key" ON "rota_vehicles"("plate");

-- CreateIndex
CREATE INDEX "rota_vehicles_regionId_provinceId_status_idx" ON "rota_vehicles"("regionId", "provinceId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "rota_work_orders_code_key" ON "rota_work_orders"("code");

-- CreateIndex
CREATE UNIQUE INDEX "rota_work_orders_rotaChatGroupId_key" ON "rota_work_orders"("rotaChatGroupId");

-- CreateIndex
CREATE INDEX "rota_work_orders_regionId_provinceId_status_createdAt_idx" ON "rota_work_orders"("regionId", "provinceId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "rota_work_orders_currentPersonnelId_status_idx" ON "rota_work_orders"("currentPersonnelId", "status");

-- CreateIndex
CREATE INDEX "rota_work_orders_createdById_idx" ON "rota_work_orders"("createdById");

-- CreateIndex
CREATE INDEX "rota_work_order_assignments_workOrderId_claimedAt_idx" ON "rota_work_order_assignments"("workOrderId", "claimedAt");

-- CreateIndex
CREATE INDEX "rota_work_order_assignments_personnelId_releasedAt_idx" ON "rota_work_order_assignments"("personnelId", "releasedAt");

-- CreateIndex
CREATE INDEX "rota_work_order_declines_personnelId_createdAt_idx" ON "rota_work_order_declines"("personnelId", "createdAt");

-- CreateIndex
CREATE INDEX "rota_work_order_audits_workOrderId_createdAt_idx" ON "rota_work_order_audits"("workOrderId", "createdAt");

-- CreateIndex
CREATE INDEX "rota_work_order_audits_actorId_createdAt_idx" ON "rota_work_order_audits"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "rota_vehicle_assignments_vehicleId_releasedAt_idx" ON "rota_vehicle_assignments"("vehicleId", "releasedAt");

-- CreateIndex
CREATE INDEX "rota_vehicle_assignments_personnelId_releasedAt_idx" ON "rota_vehicle_assignments"("personnelId", "releasedAt");

-- CreateIndex
CREATE INDEX "rota_vehicle_assignments_workOrderId_assignedAt_idx" ON "rota_vehicle_assignments"("workOrderId", "assignedAt");

-- Database-level guards for concurrent claim requests. Prisma does not yet
-- represent partial indexes in schema.prisma, so these live in SQL only.
CREATE UNIQUE INDEX "rota_work_orders_one_active_per_personnel_idx"
ON "rota_work_orders"("currentPersonnelId")
WHERE "currentPersonnelId" IS NOT NULL
  AND "status" IN ('accepted', 'en_route', 'on_site', 'paused');

CREATE UNIQUE INDEX "rota_vehicle_assignments_one_active_vehicle_idx"
ON "rota_vehicle_assignments"("vehicleId")
WHERE "releasedAt" IS NULL;

CREATE UNIQUE INDEX "rota_vehicle_assignments_one_active_personnel_idx"
ON "rota_vehicle_assignments"("personnelId")
WHERE "releasedAt" IS NULL;

-- AddForeignKey
ALTER TABLE "rota_provinces" ADD CONSTRAINT "rota_provinces_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "rota_regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_sites" ADD CONSTRAINT "rota_sites_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "rota_regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_sites" ADD CONSTRAINT "rota_sites_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "rota_provinces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_personnel_profiles" ADD CONSTRAINT "rota_personnel_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_personnel_profiles" ADD CONSTRAINT "rota_personnel_profiles_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "rota_regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_personnel_profiles" ADD CONSTRAINT "rota_personnel_profiles_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "rota_provinces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_personnel_profiles" ADD CONSTRAINT "rota_personnel_profiles_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "rota_sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_vehicles" ADD CONSTRAINT "rota_vehicles_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "rota_regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_vehicles" ADD CONSTRAINT "rota_vehicles_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "rota_provinces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_orders" ADD CONSTRAINT "rota_work_orders_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "rota_regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_orders" ADD CONSTRAINT "rota_work_orders_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "rota_provinces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_orders" ADD CONSTRAINT "rota_work_orders_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "rota_sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_orders" ADD CONSTRAINT "rota_work_orders_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_orders" ADD CONSTRAINT "rota_work_orders_currentPersonnelId_fkey" FOREIGN KEY ("currentPersonnelId") REFERENCES "rota_personnel_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_order_assignments" ADD CONSTRAINT "rota_work_order_assignments_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_order_assignments" ADD CONSTRAINT "rota_work_order_assignments_personnelId_fkey" FOREIGN KEY ("personnelId") REFERENCES "rota_personnel_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_order_declines" ADD CONSTRAINT "rota_work_order_declines_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_order_declines" ADD CONSTRAINT "rota_work_order_declines_personnelId_fkey" FOREIGN KEY ("personnelId") REFERENCES "rota_personnel_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_order_audits" ADD CONSTRAINT "rota_work_order_audits_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_work_order_audits" ADD CONSTRAINT "rota_work_order_audits_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_vehicle_assignments" ADD CONSTRAINT "rota_vehicle_assignments_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "rota_vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_vehicle_assignments" ADD CONSTRAINT "rota_vehicle_assignments_personnelId_fkey" FOREIGN KEY ("personnelId") REFERENCES "rota_personnel_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_vehicle_assignments" ADD CONSTRAINT "rota_vehicle_assignments_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "rota_work_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
