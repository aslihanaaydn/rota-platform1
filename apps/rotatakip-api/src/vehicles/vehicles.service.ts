import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import { canAccessGeographicScope } from '../auth/geographic-scope';
import { PrismaService } from '../database/prisma.service';
import {
  AssignVehicleInput,
  CreateVehicleInput,
  ReleaseVehicleInput,
  UpdateVehicleInput,
  Vehicle,
  VehicleAssignmentAudit,
  VehicleStatus,
  VEHICLE_STATUSES,
} from './vehicle.types';

@Injectable()
export class VehiclesService {
  // Geçici bellek deposu, veri erişim katmanı tamamlandığında repository ile değiştirilecektir.
  private readonly vehicles = new Map<string, Vehicle>();
  private readonly assignmentHistory = new Map<
    string,
    VehicleAssignmentAudit[]
  >();
  private readonly manualReleaseLockedWorkOrders = new Set<string>();
  private sequence = 0;
  private assignmentSequence = 0;

  constructor(private readonly prisma?: PrismaService) {}

  async findAll(
    filters?: {
      region?: string;
      province?: string;
      status?: VehicleStatus;
    },
    actor?: AuthenticatedUser,
  ): Promise<Vehicle[]> {
    if (filters?.status && !VEHICLE_STATUSES.includes(filters.status)) {
      throw new BadRequestException('Geçersiz araç durumu.');
    }

    if (this.prisma?.enabled) {
      const records = await this.prisma.rotaVehicle.findMany({
        where: {
          region: filters?.region ? { name: filters.region } : undefined,
          province: filters?.province ? { name: filters.province } : undefined,
          status: filters?.status,
        },
        include: this.vehicleInclude,
        orderBy: { plate: 'asc' },
      });
      return records
        .map((record) => this.toVehicle(record))
        .filter((vehicle) => !actor || this.canAccess(vehicle, actor));
    }

    return [...this.vehicles.values()]
      .filter(
        (vehicle) => !filters?.region || vehicle.region === filters.region,
      )
      .filter(
        (vehicle) =>
          !filters?.province || vehicle.province === filters.province,
      )
      .filter(
        (vehicle) => !filters?.status || vehicle.status === filters.status,
      )
      .filter((vehicle) => !actor || this.canAccess(vehicle, actor))
      .sort((left, right) => left.plate.localeCompare(right.plate, 'tr'));
  }

  async findOne(id: string, actor?: AuthenticatedUser): Promise<Vehicle> {
    if (this.prisma?.enabled) {
      const record = await this.prisma.rotaVehicle.findUnique({
        where: { id },
        include: this.vehicleInclude,
      });
      if (!record) throw new NotFoundException('Araç bulunamadı.');
      const vehicle = this.toVehicle(record);
      this.assertCanAccess(vehicle, actor);
      return vehicle;
    }

    const vehicle = this.vehicles.get(id);

    if (!vehicle) {
      throw new NotFoundException('Araç bulunamadı.');
    }

    this.assertCanAccess(vehicle, actor);
    return vehicle;
  }

  async findAssignmentHistory(
    id: string,
    actor?: AuthenticatedUser,
  ): Promise<VehicleAssignmentAudit[]> {
    await this.findOne(id, actor);
    if (this.prisma?.enabled) {
      const assignments = await this.prisma.rotaVehicleAssignment.findMany({
        where: { vehicleId: id },
        include: {
          claimedByPersonnel: { select: { fullName: true } },
          workOrder: { select: { code: true, title: true } },
          releasedBy: { select: { username: true, email: true } },
        },
        orderBy: { assignedAt: 'desc' },
      });
      return assignments.map((assignment) => ({
        id: assignment.id,
        vehicleId: assignment.vehicleId,
        claimedByPersonnelId: assignment.claimedByPersonnelId,
        claimedByPersonnelName: assignment.claimedByPersonnel.fullName,
        workOrderId: assignment.workOrderId,
        workOrderCode: assignment.workOrder.code,
        workOrderTitle: assignment.workOrder.title,
        assignedAt: assignment.assignedAt.toISOString(),
        releasedAt: assignment.releasedAt?.toISOString(),
        releaseReason: assignment.releaseReason ?? undefined,
        releaseNote: assignment.releaseNote ?? undefined,
        releasedById: assignment.releasedById ?? undefined,
        releasedByRole: assignment.releasedByRole ?? undefined,
        releasedByName:
          assignment.releasedBy?.username ??
          assignment.releasedBy?.email ??
          undefined,
      }));
    }

    return [...(this.assignmentHistory.get(id) ?? [])].sort((left, right) =>
      right.assignedAt.localeCompare(left.assignedAt),
    );
  }

  async create(
    input: CreateVehicleInput,
    actor?: AuthenticatedUser,
  ): Promise<Vehicle> {
    this.validateCreateInput(input);
    this.assertInputScope(input.region, input.province, input.siteId, actor);
    const plate = input.plate.trim().toLocaleUpperCase('tr-TR');
    if (this.prisma?.enabled) {
      const existing = await this.prisma.rotaVehicle.findUnique({
        where: { plate },
      });
      if (existing)
        throw new ConflictException('Bu plakayla kayıtlı bir araç zaten var.');
      const scope = await this.ensureScope(input.region, input.province);
      await this.assertSiteScope(input.siteId, scope);
      const record = await this.prisma.rotaVehicle.create({
        data: {
          plate,
          model: input.model.trim(),
          regionId: scope.regionId,
          provinceId: scope.provinceId,
          siteId: input.siteId?.trim() || null,
          latitude: input.latitude,
          longitude: input.longitude,
        },
        include: this.vehicleInclude,
      });
      return this.toVehicle(record);
    }

    if (
      [...this.vehicles.values()].some((vehicle) => vehicle.plate === plate)
    ) {
      throw new ConflictException('Bu plakayla kayıtlı bir araç zaten var.');
    }

    const now = new Date().toISOString();
    const vehicle: Vehicle = {
      id: `vehicle_${++this.sequence}`,
      plate,
      model: input.model.trim(),
      region: input.region.trim(),
      province: input.province?.trim() || undefined,
      siteId: input.siteId?.trim() || undefined,
      status: 'available',
      latitude: input.latitude,
      longitude: input.longitude,
      createdAt: now,
      updatedAt: now,
    };

    this.vehicles.set(vehicle.id, vehicle);
    return vehicle;
  }

  async update(
    id: string,
    input: UpdateVehicleInput,
    actor?: AuthenticatedUser,
  ): Promise<Vehicle> {
    const vehicle = await this.findOne(id, actor);
    if (input.status && !VEHICLE_STATUSES.includes(input.status)) {
      throw new BadRequestException('Geçersiz araç durumu.');
    }
    if (
      input.status &&
      vehicle.currentWorkOrderId &&
      input.status !== 'assigned'
    ) {
      throw new ConflictException('Atanmış araç önce serbest bırakılmalıdır.');
    }
    this.assertInputScope(
      input.region ?? vehicle.region,
      input.province === undefined ? vehicle.province : input.province,
      input.siteId === undefined ? vehicle.siteId : input.siteId,
      actor,
    );
    if (this.prisma?.enabled) {
      const plate = input.plate
        ? this.requiredText(input.plate, 'plate').toLocaleUpperCase('tr-TR')
        : undefined;
      if (plate) {
        const duplicate = await this.prisma.rotaVehicle.findFirst({
          where: { plate, id: { not: id } },
        });
        if (duplicate)
          throw new ConflictException(
            'Bu plakayla kayıtlı bir araç zaten var.',
          );
      }
      const scope =
        input.region !== undefined ||
        input.province !== undefined ||
        input.siteId !== undefined
          ? await this.ensureScope(
              input.region ?? vehicle.region,
              input.province === undefined ? vehicle.province : input.province,
            )
          : undefined;
      if (scope) {
        await this.assertSiteScope(
          input.siteId === undefined ? vehicle.siteId : input.siteId,
          scope,
        );
      }
      const record = await this.prisma.rotaVehicle.update({
        where: { id },
        data: {
          plate,
          model:
            input.model === undefined
              ? undefined
              : this.requiredText(input.model, 'model'),
          regionId: scope?.regionId,
          provinceId: scope?.provinceId,
          siteId:
            input.siteId === undefined
              ? undefined
              : input.siteId.trim() || null,
          latitude: input.latitude,
          longitude: input.longitude,
          status: input.status,
        },
        include: this.vehicleInclude,
      });
      return this.toVehicle(record);
    }

    if (input.plate !== undefined) {
      const plate = this.requiredText(input.plate, 'plate').toLocaleUpperCase(
        'tr-TR',
      );
      if (
        [...this.vehicles.values()].some(
          (candidate) => candidate.id !== id && candidate.plate === plate,
        )
      ) {
        throw new ConflictException('Bu plakayla kayıtlı bir araç zaten var.');
      }
      vehicle.plate = plate;
    }
    if (input.model !== undefined)
      vehicle.model = this.requiredText(input.model, 'model');
    if (input.region !== undefined)
      vehicle.region = this.requiredText(input.region, 'region');
    if (input.province !== undefined)
      vehicle.province = input.province.trim() || undefined;
    if (input.siteId !== undefined)
      vehicle.siteId = input.siteId.trim() || undefined;
    if (input.latitude !== undefined)
      this.assertCoordinate(input.latitude, 'latitude');
    if (input.longitude !== undefined)
      this.assertCoordinate(input.longitude, 'longitude');
    if (input.latitude !== undefined) vehicle.latitude = input.latitude;
    if (input.longitude !== undefined) vehicle.longitude = input.longitude;
    if (input.status !== undefined) vehicle.status = input.status;
    vehicle.updatedAt = new Date().toISOString();
    return vehicle;
  }

  async assign(
    id: string,
    input: AssignVehicleInput,
    actor?: AuthenticatedUser,
    internalClaimedByPersonnelId?: string,
    lockManualRelease = false,
  ): Promise<Vehicle> {
    const workOrderId = this.requiredText(input.workOrderId, 'workOrderId');
    const vehicle = await this.assertAssignable(id, actor);

    if (this.prisma?.enabled) {
      const claimedByPersonnelId =
        actor?.personnelId ??
        internalClaimedByPersonnelId ??
        (
          await this.prisma.rotaWorkOrderAssignment.findFirst({
            where: { workOrderId, releasedAt: null },
            orderBy: { claimedAt: 'asc' },
            select: { personnelId: true },
          })
        )?.personnelId;
      if (!claimedByPersonnelId) {
        throw new ConflictException(
          'Araç bağlanmadan önce iş emrine en az bir personel katılmalıdır.',
        );
      }
      try {
        await this.prisma.$transaction(async (transaction) => {
          await transaction.rotaVehicleAssignment.create({
            data: { vehicleId: id, claimedByPersonnelId, workOrderId },
          });
          await transaction.rotaVehicle.update({
            where: { id },
            data: { status: 'assigned' },
          });
        });
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          (error as { code?: unknown }).code === 'P2002'
        ) {
          throw new ConflictException(
            'Araç başka bir işlem tarafından atandı.',
          );
        }
        throw error;
      }
      return this.findOne(id);
    }

    const claimedByPersonnelId =
      actor?.personnelId ?? internalClaimedByPersonnelId;
    if (!claimedByPersonnelId) {
      throw new ConflictException(
        'Bellek modunda araç bağlayan personel bilgisi zorunludur.',
      );
    }
    vehicle.status = 'assigned';
    vehicle.claimedByPersonnelId = claimedByPersonnelId;
    vehicle.currentWorkOrderId = workOrderId;
    vehicle.assignedAt = new Date().toISOString();
    vehicle.updatedAt = vehicle.assignedAt;
    if (lockManualRelease) {
      this.manualReleaseLockedWorkOrders.add(workOrderId);
    }
    const history = this.assignmentHistory.get(id) ?? [];
    history.push({
      id: `vehicle_assignment_${++this.assignmentSequence}`,
      vehicleId: id,
      claimedByPersonnelId,
      workOrderId,
      assignedAt: vehicle.assignedAt,
    });
    this.assignmentHistory.set(id, history);
    return vehicle;
  }

  async assertAssignable(
    id: string,
    actor?: AuthenticatedUser,
  ): Promise<Vehicle> {
    const vehicle = await this.findOne(id, actor);

    if (vehicle.status !== 'available') {
      throw new ConflictException(
        'Yalnızca uygun durumdaki araçlar atanabilir.',
      );
    }
    return vehicle;
  }

  async release(
    id: string,
    actor?: AuthenticatedUser,
    input: ReleaseVehicleInput = {},
  ): Promise<Vehicle> {
    if (actor?.role === 'field_manager') {
      throw new ForbiddenException(
        'Field managers have read-only vehicle access.',
      );
    }
    const vehicle = await this.findOne(id, actor);
    if (actor?.role === 'personnel') {
      const isWorkParticipant = this.prisma?.enabled
        ? Boolean(
            await this.prisma.rotaWorkOrderAssignment.findFirst({
              where: {
                workOrderId: vehicle.currentWorkOrderId,
                personnelId: actor.personnelId,
                releasedAt: null,
              },
            }),
          )
        : actor.personnelId === vehicle.claimedByPersonnelId;
      if (!isWorkParticipant) {
        throw new ForbiddenException(
          'Personnel can only release a vehicle attached to their active work order.',
        );
      }
    }
    if (!vehicle.currentWorkOrderId) {
      throw new ConflictException(
        'Araçta aktif bir iş emri ataması bulunmuyor.',
      );
    }
    const workOrderId = vehicle.currentWorkOrderId;
    if (
      actor?.role === 'personnel' &&
      (await this.isManualReleaseLocked(workOrderId))
    ) {
      throw new ConflictException(
        'Araç zorunlu iş emri tamamlanmadan araç bırakılamaz.',
      );
    }
    const forced = Boolean(actor && actor.role !== 'personnel');
    const reason = input.reason?.trim();
    if (forced && !reason) {
      throw new BadRequestException(
        'Yetkili araç bırakma işlemi için gerekçe zorunludur.',
      );
    }
    if (reason && reason.length > 500) {
      throw new BadRequestException(
        'Araç bırakma gerekçesi en fazla 500 karakter olabilir.',
      );
    }
    const releasedAt = new Date();
    const releaseReason = forced
      ? 'forced'
      : actor?.role === 'personnel'
        ? 'manual'
        : 'system';

    if (this.prisma?.enabled) {
      await this.prisma.$transaction(async (transaction) => {
        const released = await transaction.rotaVehicleAssignment.updateMany({
          where: { vehicleId: id, releasedAt: null },
          data: {
            releasedAt,
            releaseReason,
            releaseNote: reason,
            releasedById: actor?.id,
            releasedByRole: actor?.role ?? 'system',
          },
        });
        if (released.count === 0) {
          throw new ConflictException(
            'Araç ataması başka bir işlem tarafından bırakıldı.',
          );
        }
        await transaction.rotaVehicle.update({
          where: { id },
          data: { status: 'available' },
        });
      });
      this.manualReleaseLockedWorkOrders.delete(workOrderId);
      return this.findOne(id);
    }

    const activeAssignment = [...(this.assignmentHistory.get(id) ?? [])]
      .reverse()
      .find((assignment) => !assignment.releasedAt);
    if (activeAssignment) {
      activeAssignment.releasedAt = releasedAt.toISOString();
      activeAssignment.releaseReason = releaseReason;
      activeAssignment.releaseNote = reason;
      activeAssignment.releasedById = actor?.id;
      activeAssignment.releasedByRole = actor?.role ?? 'system';
    }
    vehicle.status = 'available';
    vehicle.claimedByPersonnelId = undefined;
    vehicle.currentWorkOrderId = undefined;
    vehicle.assignedAt = undefined;
    vehicle.updatedAt = new Date().toISOString();
    this.manualReleaseLockedWorkOrders.delete(workOrderId);
    return vehicle;
  }

  private async isManualReleaseLocked(workOrderId: string): Promise<boolean> {
    if (this.prisma?.enabled) {
      const workOrder = await this.prisma.rotaWorkOrder.findUnique({
        where: { id: workOrderId },
        select: { vehicleRequired: true, status: true },
      });
      return Boolean(
        workOrder?.vehicleRequired &&
          workOrder.status !== 'completed' &&
          workOrder.status !== 'cancelled',
      );
    }

    return this.manualReleaseLockedWorkOrders.has(workOrderId);
  }

  private validateCreateInput(input: CreateVehicleInput): void {
    this.requiredText(input.plate, 'plate');
    this.requiredText(input.model, 'model');
    this.requiredText(input.region, 'region');
    if (input.latitude !== undefined)
      this.assertCoordinate(input.latitude, 'latitude');
    if (input.longitude !== undefined)
      this.assertCoordinate(input.longitude, 'longitude');
  }

  private canAccess(vehicle: Vehicle, actor: AuthenticatedUser): boolean {
    return canAccessGeographicScope(
      actor,
      vehicle.region,
      vehicle.province ?? '',
      vehicle.siteId,
    );
  }

  private assertCanAccess(vehicle: Vehicle, actor?: AuthenticatedUser): void {
    if (actor && !this.canAccess(vehicle, actor)) {
      throw new ForbiddenException(
        'Vehicle is outside the authenticated geographic scope.',
      );
    }
  }

  private assertInputScope(
    region: string,
    province: string | undefined,
    siteId: string | undefined,
    actor?: AuthenticatedUser,
  ): void {
    if (
      actor &&
      !canAccessGeographicScope(
        actor,
        region.trim(),
        province?.trim() ?? '',
        siteId?.trim(),
      )
    ) {
      throw new ForbiddenException(
        'Vehicle is outside the authenticated geographic scope.',
      );
    }
  }

  private assertCoordinate(value: number, fieldName: string): void {
    if (!Number.isFinite(value)) {
      throw new BadRequestException(`${fieldName} geçerli bir sayı olmalıdır.`);
    }
  }

  private async assertSiteScope(
    siteId: string | undefined,
    scope: { regionId: string; provinceId?: string },
  ): Promise<void> {
    if (!siteId?.trim() || !this.prisma) return;
    const site = await this.prisma.rotaSite.findUnique({
      where: { id: siteId.trim() },
      select: { regionId: true, provinceId: true },
    });
    if (
      !site ||
      site.regionId !== scope.regionId ||
      site.provinceId !== scope.provinceId
    ) {
      throw new BadRequestException(
        'Vehicle site must belong to the selected region and province.',
      );
    }
  }

  private requiredText(value: string, fieldName: string): string {
    if (!value?.trim()) {
      throw new BadRequestException(`${fieldName} zorunludur.`);
    }
    return value.trim();
  }

  private readonly vehicleInclude = {
    region: true,
    province: true,
    site: true,
    assignments: {
      where: { releasedAt: null },
      orderBy: { assignedAt: 'desc' as const },
      take: 1,
    },
  };

  private toVehicle(record: {
    id: string;
    plate: string;
    model: string;
    status: string;
    latitude: { toNumber(): number } | null;
    longitude: { toNumber(): number } | null;
    createdAt: Date;
    updatedAt: Date;
    region: { name: string };
    province: { name: string } | null;
    site: { id: string } | null;
    assignments: Array<{
      claimedByPersonnelId: string;
      workOrderId: string;
      assignedAt: Date;
    }>;
  }): Vehicle {
    const assignment = record.assignments[0];
    return {
      id: record.id,
      plate: record.plate,
      model: record.model,
      region: record.region.name,
      province: record.province?.name,
      siteId: record.site?.id,
      status: record.status as VehicleStatus,
      latitude: record.latitude?.toNumber(),
      longitude: record.longitude?.toNumber(),
      claimedByPersonnelId: assignment?.claimedByPersonnelId,
      currentWorkOrderId: assignment?.workOrderId,
      assignedAt: assignment?.assignedAt.toISOString(),
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private async ensureScope(
    regionName: string,
    provinceName?: string,
  ): Promise<{ regionId: string; provinceId?: string }> {
    if (!this.prisma) throw new Error('Database is unavailable.');
    const regionNameTrimmed = regionName.trim();
    const region = await this.prisma.rotaRegion.upsert({
      where: { name: regionNameTrimmed },
      create: {
        name: regionNameTrimmed,
        code: this.scopeCode(regionNameTrimmed),
      },
      update: {},
    });
    if (!provinceName?.trim()) return { regionId: region.id };
    const provinceNameTrimmed = provinceName.trim();
    const province = await this.prisma.rotaProvince.upsert({
      where: {
        regionId_name: {
          regionId: region.id,
          name: provinceNameTrimmed,
        },
      },
      create: {
        regionId: region.id,
        name: provinceNameTrimmed,
        code: this.scopeCode(provinceNameTrimmed),
      },
      update: {},
    });
    return { regionId: region.id, provinceId: province.id };
  }

  private scopeCode(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toUpperCase();
  }
}
