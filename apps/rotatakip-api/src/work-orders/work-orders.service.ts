import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import { canAccessGeographicScope } from '../auth/geographic-scope';
import { PrismaService } from '../database/prisma.service';
import type { PersonnelRole } from '../personnel/personnel.types';
import { VehiclesService } from '../vehicles/vehicles.service';
import type {
  ClaimWorkOrderInput,
  CreateWorkOrderInput,
  RespondToReapprovalInput,
  UpdateWorkOrderInput,
  UpdateWorkOrderStatusInput,
  WorkOrder,
  WorkOrderAuditEntry,
  WorkOrderStatus,
} from './work-order.types';
import {
  WORK_ORDER_OPERATORS,
  WORK_ORDER_STATUSES,
  WORK_ORDER_TYPES,
} from './work-order.types';

const ACTIVE_STATUSES: WorkOrderStatus[] = [
  'accepted',
  'en_route',
  'on_site',
  'paused',
];
const ROLE_HIERARCHY: PersonnelRole[] = [
  'personnel',
  'field_manager',
  'province_manager',
  'region_manager',
  'superadmin',
];
const ALLOWED_TRANSITIONS: Readonly<
  Record<WorkOrderStatus, WorkOrderStatus[]>
> = {
  pending: ['cancelled'],
  accepted: ['en_route', 'paused', 'cancelled'],
  en_route: ['on_site', 'paused', 'cancelled'],
  on_site: ['completed_pending_approval', 'paused', 'cancelled'],
  paused: ['cancelled'],
  completed_pending_approval: ['completed', 'pending', 'cancelled'],
  completed: [],
  cancelled: [],
};

const WORK_ORDER_INCLUDE = {
  region: true,
  province: true,
  site: true,
  createdBy: { select: { role: true } },
  assignments: {
    orderBy: { claimedAt: 'asc' as const },
    include: { personnel: { select: { fullName: true } } },
  },
  declines: true,
  audits: { orderBy: { createdAt: 'asc' as const } },
} satisfies Prisma.RotaWorkOrderInclude;

type PersistedWorkOrder = Prisma.RotaWorkOrderGetPayload<{
  include: typeof WORK_ORDER_INCLUDE;
}>;

@Injectable()
export class WorkOrdersService {
  // This temporary store will be replaced by the persistence layer.
  private readonly workOrders = new Map<string, WorkOrder>();
  private sequence = 0;
  private auditSequence = 0;

  constructor(
    private readonly vehiclesService: VehiclesService,
    private readonly prisma?: PrismaService,
  ) {}

  async findAll(
    status?: WorkOrderStatus,
    actor?: AuthenticatedUser,
  ): Promise<WorkOrder[]> {
    if (status && !WORK_ORDER_STATUSES.includes(status))
      throw new BadRequestException('Invalid work order status.');
    if (this.prisma?.enabled) {
      const records = await this.prisma.rotaWorkOrder.findMany({
        where: { status },
        include: WORK_ORDER_INCLUDE,
        orderBy: { createdAt: 'desc' },
      });
      return records
        .map((record) => this.toWorkOrder(record))
        .filter((workOrder) => !actor || this.canRead(workOrder, actor));
    }

    return [...this.workOrders.values()]
      .filter((workOrder) => !status || workOrder.status === status)
      .filter((workOrder) => !actor || this.canRead(workOrder, actor))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async findPending(actor?: AuthenticatedUser): Promise<WorkOrder[]> {
    const workOrders = await this.findAll(undefined, actor);
    return workOrders.filter((workOrder) =>
      ['pending', 'paused'].includes(workOrder.status),
    );
  }

  async findOne(id: string, actor?: AuthenticatedUser): Promise<WorkOrder> {
    if (this.prisma?.enabled) {
      const record = await this.prisma.rotaWorkOrder.findUnique({
        where: { id },
        include: WORK_ORDER_INCLUDE,
      });
      if (!record) throw new NotFoundException('Work order was not found.');
      const workOrder = this.toWorkOrder(record);
      if (actor && !this.canRead(workOrder, actor))
        throw new ForbiddenException(
          'Work order is outside your geographic scope.',
        );
      return workOrder;
    }

    const workOrder = this.workOrders.get(id);
    if (!workOrder) throw new NotFoundException('Work order was not found.');
    if (actor && !this.canRead(workOrder, actor))
      throw new ForbiddenException(
        'Work order is outside your geographic scope.',
      );
    return workOrder;
  }

  async findAuditTrail(
    id: string,
    actor?: AuthenticatedUser,
  ): Promise<WorkOrderAuditEntry[]> {
    return (await this.findOne(id, actor)).auditTrail;
  }

  async create(
    input: CreateWorkOrderInput,
    actor?: AuthenticatedUser,
  ): Promise<WorkOrder> {
    this.validateCreateInput(input);
    if (
      actor &&
      !canAccessGeographicScope(
        actor,
        input.region,
        input.province,
        input.siteId,
      )
    ) {
      throw new ForbiddenException(
        'Work order is outside your geographic scope.',
      );
    }
    if (this.prisma?.enabled) {
      const scope = await this.ensureScopeAndSite(input);
      const createdById = actor?.id ?? input.createdBy.trim();
      const creator = await this.prisma.user.findUnique({
        where: { id: createdById },
      });
      if (!creator)
        throw new BadRequestException('Work order creator was not found.');
      const record = await this.prisma.rotaWorkOrder.create({
        data: {
          code: input.code.trim(),
          title: input.title.trim(),
          description: input.description.trim(),
          operator: input.operator,
          workType: input.workType,
          regionId: scope.regionId,
          provinceId: scope.provinceId,
          siteId: scope.siteId,
          mapPinCode: input.mapPinCode.trim(),
          address: input.address.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          requiredPersonnelCount: input.requiredPersonnelCount ?? 1,
          vehicleRequired: input.vehicleRequired ?? false,
          createdById,
          audits: {
            create: {
              action: 'created',
              actorId: createdById,
              actorRole: actor?.role ?? 'system',
            },
          },
          integrationEvents: {
            create: { type: 'work_order_created', payload: {} },
          },
        },
        include: WORK_ORDER_INCLUDE,
      });
      return this.toWorkOrder(record);
    }

    const now = new Date().toISOString();
    const workOrder: WorkOrder = {
      id: `wo_${++this.sequence}`,
      code: input.code.trim(),
      title: input.title.trim(),
      description: input.description.trim(),
      operator: input.operator,
      workType: input.workType,
      region: input.region.trim(),
      province: input.province.trim(),
      siteId: input.siteId.trim(),
      mapPinCode: input.mapPinCode.trim(),
      address: input.address.trim(),
      latitude: input.latitude,
      longitude: input.longitude,
      requiredPersonnelCount: input.requiredPersonnelCount ?? 1,
      vehicleRequired: input.vehicleRequired ?? false,
      status: 'pending',
      createdBy: input.createdBy.trim(),
      createdByRole: actor?.role ?? 'system',
      assignments: [],
      declinedPersonnelIds: [],
      requiresReapproval: false,
      auditTrail: [],
      createdAt: now,
      updatedAt: now,
    };
    this.appendAudit(workOrder, 'created', {
      id: input.createdBy,
      role: 'system',
    });
    this.workOrders.set(workOrder.id, workOrder);
    return workOrder;
  }

  async claim(
    id: string,
    input: ClaimWorkOrderInput,
    actor?: AuthenticatedUser,
  ): Promise<WorkOrder> {
    if (actor?.role === 'field_manager') {
      throw new ForbiddenException(
        'Field managers have read-only work order access.',
      );
    }
    this.assertNonEmpty(input.personnelId, 'personnelId');
    const workOrder = await this.findOne(id, actor);
    if (input.vehicleId?.trim() && actor) {
      await this.vehiclesService.findOne(input.vehicleId.trim(), actor);
    }
    if (
      !['pending', 'paused'].includes(workOrder.status) ||
      workOrder.requiresReapproval
    ) {
      throw new ConflictException(
        'Only available pending or paused work orders can be claimed.',
      );
    }
    if (this.prisma?.enabled) {
      return this.claimPersistedWorkOrder(id, input);
    }

    const activeWorkOrder = [...this.workOrders.values()].find(
      (candidate) =>
        candidate.currentPersonnelId === input.personnelId &&
        ACTIVE_STATUSES.includes(candidate.status),
    );
    if (activeWorkOrder)
      throw new ConflictException(
        'Personnel already has an active work order.',
      );

    const heldVehicle = (await this.vehiclesService.findAll()).find(
      (vehicle) => vehicle.currentPersonnelId === input.personnelId.trim(),
    );
    const vehicleId =
      input.vehicleId?.trim() ||
      (workOrder.vehicleRequired ? heldVehicle?.id : undefined);
    if (workOrder.vehicleRequired && !vehicleId) {
      throw new BadRequestException(
        'This work order requires an available vehicle.',
      );
    }
    if (vehicleId) {
      if (heldVehicle && heldVehicle.id !== vehicleId) {
        throw new ConflictException(
          'Personelin halihazırda atanmış farklı bir aracı var.',
        );
      }
      if (!heldVehicle) {
        await this.vehiclesService.assertAssignable(
          vehicleId,
          input.personnelId.trim(),
        );
      }
    }

    const now = new Date().toISOString();
    workOrder.currentPersonnelId = input.personnelId.trim();
    workOrder.assignments.push({
      personnelId: input.personnelId.trim(),
      claimedAt: now,
    });
    workOrder.status = 'accepted';
    workOrder.updatedAt = now;
    if (vehicleId) {
      if (heldVehicle) await this.vehiclesService.release(heldVehicle.id);
      await this.vehiclesService.assign(vehicleId, {
        personnelId: input.personnelId.trim(),
        workOrderId: workOrder.id,
      });
    }
    return workOrder;
  }

  async decline(id: string, actor: AuthenticatedUser): Promise<WorkOrder> {
    if (actor.role !== 'personnel' || !actor.personnelId) {
      throw new ForbiddenException(
        'Only a linked personnel account can decline a work order.',
      );
    }
    const workOrder = await this.findOne(id, actor);
    if (!['pending', 'paused'].includes(workOrder.status)) {
      throw new ConflictException(
        'Only pending or paused work orders can be declined.',
      );
    }
    if (this.prisma?.enabled) {
      const personnelId = await this.resolvePersonnelId(actor.personnelId);
      await this.prisma.rotaWorkOrderDecline.upsert({
        where: { workOrderId_personnelId: { workOrderId: id, personnelId } },
        create: { workOrderId: id, personnelId },
        update: {},
      });
      await this.createAudit(id, 'declined', actor);
      return this.findOne(id);
    }

    if (!workOrder.declinedPersonnelIds.includes(actor.personnelId)) {
      workOrder.declinedPersonnelIds.push(actor.personnelId);
      workOrder.updatedAt = new Date().toISOString();
      this.appendAudit(workOrder, 'declined', actor);
    }
    return workOrder;
  }

  async update(
    id: string,
    input: UpdateWorkOrderInput,
    actor: AuthenticatedUser,
  ): Promise<WorkOrder> {
    if (actor.role === 'personnel' || actor.role === 'field_manager')
      throw new ForbiddenException(
        'Personnel and field managers cannot edit a work order.',
      );
    const rawInput = input as Record<string, unknown>;
    if ('operator' in rawInput || 'workType' in rawInput) {
      throw new BadRequestException(
        'Operator and work type cannot be changed after creation.',
      );
    }

    const workOrder = await this.findOne(id, actor);
    this.assertCreatorOrHigherAuthority(workOrder, actor, 'edit');
    const changes: NonNullable<WorkOrderAuditEntry['changes']> = {};
    const editableFields: Array<keyof UpdateWorkOrderInput> = [
      'code',
      'title',
      'description',
      'region',
      'province',
      'siteId',
      'mapPinCode',
      'address',
      'latitude',
      'longitude',
      'requiredPersonnelCount',
      'vehicleRequired',
    ];

    for (const field of editableFields) {
      if (input[field] === undefined) continue;
      const nextValue = this.validateUpdateValue(field, input[field]);
      const previousValue = workOrder[field as keyof WorkOrder];
      if (previousValue !== nextValue) {
        (workOrder as unknown as Record<string, unknown>)[field] = nextValue;
        changes[field] = { previous: previousValue, next: nextValue };
      }
    }

    if (!Object.keys(changes).length) return workOrder;
    const now = new Date().toISOString();
    workOrder.updatedAt = now;
    if (
      workOrder.currentPersonnelId &&
      ACTIVE_STATUSES.includes(workOrder.status)
    ) {
      workOrder.requiresReapproval = true;
      workOrder.reapprovalRequestedAt = now;
    }
    if (this.prisma?.enabled) {
      const scope = await this.ensureScopeAndSite({
        ...workOrder,
      });
      await this.prisma.rotaWorkOrder.update({
        where: { id },
        data: {
          code: workOrder.code,
          title: workOrder.title,
          description: workOrder.description,
          regionId: scope.regionId,
          provinceId: scope.provinceId,
          siteId: scope.siteId,
          mapPinCode: workOrder.mapPinCode,
          address: workOrder.address,
          latitude: workOrder.latitude,
          longitude: workOrder.longitude,
          requiredPersonnelCount: workOrder.requiredPersonnelCount,
          vehicleRequired: workOrder.vehicleRequired,
          requiresReapproval: workOrder.requiresReapproval,
          reapprovalRequestedAt: workOrder.reapprovalRequestedAt
            ? new Date(workOrder.reapprovalRequestedAt)
            : null,
          audits: {
            create: {
              action: 'updated',
              actorId: await this.resolveAuditActorId(actor.id),
              actorRole: actor.role,
              changes: changes as Prisma.InputJsonObject,
            },
          },
          integrationEvents: {
            create: {
              type: 'work_order_updated',
              payload: {
                changes: changes as Prisma.InputJsonObject,
                status: workOrder.status,
              },
            },
          },
        },
      });
      return this.findOne(id, actor);
    }

    this.appendAudit(workOrder, 'updated', actor, changes);
    return workOrder;
  }

  async respondToReapproval(
    id: string,
    input: RespondToReapprovalInput,
    actor: AuthenticatedUser,
  ): Promise<WorkOrder> {
    if (actor.role !== 'personnel' || !actor.personnelId) {
      throw new ForbiddenException(
        'Only the assigned personnel can respond to reapproval.',
      );
    }
    const workOrder = await this.findOne(id, actor);
    if (!workOrder.requiresReapproval)
      throw new ConflictException(
        'This work order does not require reapproval.',
      );
    if (actor.personnelId !== workOrder.currentPersonnelId) {
      throw new ForbiddenException(
        'Personnel can only respond to reapproval for their own work order.',
      );
    }
    if (typeof input.approved !== 'boolean')
      throw new BadRequestException('approved must be a boolean.');

    const now = new Date().toISOString();
    workOrder.requiresReapproval = false;
    workOrder.reapprovalRequestedAt = undefined;
    workOrder.updatedAt = now;
    if (this.prisma?.enabled) {
      const action = input.approved
        ? 'reapproval_accepted'
        : 'reapproval_rejected';
      await this.prisma.$transaction(async (transaction) => {
        if (!input.approved && workOrder.currentPersonnelId) {
          await transaction.rotaWorkOrderAssignment.updateMany({
            where: {
              workOrderId: id,
              personnelId: workOrder.currentPersonnelId,
              releasedAt: null,
            },
            data: {
              releasedAt: new Date(now),
              releaseReason: 'reapproval_rejected',
            },
          });
          await transaction.rotaPersonnelProfile.update({
            where: { id: workOrder.currentPersonnelId },
            data: { availabilityStatus: 'available' },
          });
        }
        await transaction.rotaWorkOrder.update({
          where: { id },
          data: {
            requiresReapproval: false,
            reapprovalRequestedAt: null,
            currentPersonnelId: input.approved
              ? workOrder.currentPersonnelId
              : null,
            status: input.approved ? workOrder.status : 'pending',
            audits: {
              create: {
                action,
                actorId: await this.resolveAuditActorId(actor.id),
                actorRole: actor.role,
              },
            },
            integrationEvents: {
              create: {
                type: 'work_order_reapproval_responded',
                payload: {
                  approved: input.approved,
                  previous: workOrder.status,
                  next: input.approved ? workOrder.status : 'pending',
                },
              },
            },
          },
        });
      });
      return this.findOne(id, actor);
    }

    if (input.approved) {
      this.appendAudit(workOrder, 'reapproval_accepted', actor);
      return workOrder;
    }

    this.releaseCurrentPersonnel(workOrder, 'reapproval_rejected', now);
    workOrder.status = 'pending';
    this.appendAudit(workOrder, 'reapproval_rejected', actor);
    return workOrder;
  }

  async updateStatus(
    id: string,
    input: UpdateWorkOrderStatusInput,
    actor: AuthenticatedUser,
  ): Promise<WorkOrder> {
    if (actor.role === 'field_manager') {
      throw new ForbiddenException(
        'Field managers have read-only work order access.',
      );
    }
    const workOrder = await this.findOne(id, actor);
    if (workOrder.requiresReapproval)
      throw new ConflictException(
        'Work order status cannot change while reapproval is pending.',
      );
    if (
      actor.role === 'personnel' &&
      workOrder.currentPersonnelId !== actor.personnelId
    ) {
      throw new ForbiddenException(
        'Personnel can only update the status of their own work order.',
      );
    }
    if (
      actor.role === 'personnel' &&
      ['completed', 'cancelled'].includes(input.status)
    ) {
      throw new ForbiddenException(
        'Personnel can request completion but cannot close or cancel a work order.',
      );
    }
    if (
      actor.role !== 'personnel' &&
      !['completed', 'cancelled'].includes(input.status)
    ) {
      throw new ForbiddenException(
        'Managers can close or cancel work orders but cannot report field progress.',
      );
    }
    if (!WORK_ORDER_STATUSES.includes(input.status))
      throw new BadRequestException('Invalid work order status.');
    if (!ALLOWED_TRANSITIONS[workOrder.status].includes(input.status)) {
      throw new ConflictException(
        'The requested status transition is not allowed.',
      );
    }

    if (input.status === 'cancelled') {
      this.assertCreatorOrHigherAuthority(workOrder, actor, 'cancel');
    }
    if (input.status === 'completed') {
      await this.assertActiveRotaChatParticipant(workOrder, actor);
    }

    const previousStatus = workOrder.status;
    const now = new Date().toISOString();
    if (this.prisma?.enabled) {
      const shouldRelease = ['paused', 'completed', 'cancelled'].includes(
        input.status,
      );
      await this.prisma.$transaction(async (transaction) => {
        if (shouldRelease && workOrder.currentPersonnelId) {
          await transaction.rotaWorkOrderAssignment.updateMany({
            where: {
              workOrderId: id,
              personnelId: workOrder.currentPersonnelId,
              releasedAt: null,
            },
            data: {
              releasedAt: new Date(now),
              releaseReason: input.status as
                'paused' | 'completed' | 'cancelled',
            },
          });
          await transaction.rotaPersonnelProfile.update({
            where: { id: workOrder.currentPersonnelId },
            data: { availabilityStatus: 'available' },
          });
        }
        await transaction.rotaWorkOrder.update({
          where: { id },
          data: {
            status: input.status,
            currentPersonnelId: shouldRelease
              ? null
              : workOrder.currentPersonnelId,
            audits: {
              create: {
                action: 'status_changed',
                actorId: await this.resolveAuditActorId(actor.id),
                actorRole: actor.role,
                changes: {
                  status: { previous: previousStatus, next: input.status },
                },
              },
            },
            integrationEvents: {
              create: {
                type: 'work_order_status_changed',
                payload: { previous: previousStatus, next: input.status },
              },
            },
          },
        });
      });
      return this.findOne(id, actor);
    }

    if (
      input.status === 'paused' ||
      input.status === 'completed' ||
      input.status === 'cancelled'
    ) {
      this.releaseCurrentPersonnel(workOrder, input.status, now);
    }
    workOrder.status = input.status;
    workOrder.updatedAt = now;
    this.appendAudit(workOrder, 'status_changed', actor, {
      status: { previous: previousStatus, next: input.status },
    });
    return workOrder;
  }

  private async claimPersistedWorkOrder(
    id: string,
    input: ClaimWorkOrderInput,
  ): Promise<WorkOrder> {
    if (!this.prisma) throw new Error('Database is unavailable.');
    const personnelId = await this.resolvePersonnelId(input.personnelId, true);
    let claimedVehicleId = input.vehicleId?.trim();

    try {
      await this.prisma.$transaction(
        async (transaction) => {
          const workOrder = await transaction.rotaWorkOrder.findUnique({
            where: { id },
          });
          if (
            !workOrder ||
            !['pending', 'paused'].includes(workOrder.status) ||
            workOrder.requiresReapproval ||
            workOrder.currentPersonnelId
          ) {
            throw new ConflictException(
              'Only available pending or paused work orders can be claimed.',
            );
          }

          const activeWorkOrder = await transaction.rotaWorkOrder.findFirst({
            where: {
              currentPersonnelId: personnelId,
              status: { in: ACTIVE_STATUSES },
            },
          });
          if (activeWorkOrder) {
            throw new ConflictException(
              'Personnel already has an active work order.',
            );
          }

          const personnelVehicle =
            await transaction.rotaVehicleAssignment.findFirst({
              where: { personnelId, releasedAt: null },
            });
          claimedVehicleId =
            claimedVehicleId ||
            (workOrder.vehicleRequired
              ? personnelVehicle?.vehicleId
              : undefined);
          if (workOrder.vehicleRequired && !claimedVehicleId) {
            throw new BadRequestException(
              'This work order requires an available vehicle.',
            );
          }

          if (claimedVehicleId) {
            const vehicle = await transaction.rotaVehicle.findUnique({
              where: { id: claimedVehicleId },
            });
            if (!vehicle) {
              throw new ConflictException(
                'Yalnızca uygun durumdaki araçlar atanabilir.',
              );
            }
            if (
              personnelVehicle &&
              personnelVehicle.vehicleId !== claimedVehicleId
            ) {
              throw new ConflictException(
                'Personelin halihazırda atanmış farklı bir aracı var.',
              );
            }
            if (!personnelVehicle && vehicle.status !== 'available') {
              throw new ConflictException(
                'Yalnızca uygun durumdaki araçlar atanabilir.',
              );
            }
            if (personnelVehicle) {
              await transaction.rotaVehicleAssignment.update({
                where: { id: personnelVehicle.id },
                data: {
                  releasedAt: new Date(),
                  releaseReason: 'reassigned',
                },
              });
            }
            await transaction.rotaVehicleAssignment.create({
              data: {
                vehicleId: claimedVehicleId,
                personnelId,
                workOrderId: id,
              },
            });
            await transaction.rotaVehicle.update({
              where: { id: claimedVehicleId },
              data: { status: 'assigned' },
            });
          }

          await transaction.rotaWorkOrderAssignment.create({
            data: { workOrderId: id, personnelId },
          });
          await transaction.rotaWorkOrder.update({
            where: { id },
            data: {
              status: 'accepted',
              currentPersonnelId: personnelId,
              integrationEvents: {
                create: {
                  type: 'work_order_claimed',
                  payload: {
                    personnelId,
                    ...(claimedVehicleId
                      ? { vehicleId: claimedVehicleId }
                      : {}),
                  },
                },
              },
            },
          });
          await transaction.rotaPersonnelProfile.update({
            where: { id: personnelId },
            data: { availabilityStatus: 'busy' },
          });
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      const errorCode = this.readErrorCode(error);
      if (errorCode === 'P2034' || errorCode === 'P2002') {
        throw new ConflictException(
          'Work order or vehicle was claimed by another request.',
        );
      }
      throw error;
    }

    return this.findOne(id);
  }

  private readErrorCode(error: unknown): unknown {
    if (typeof error !== 'object' || error === null) return undefined;
    return (error as Record<string, unknown>).code;
  }

  private async resolvePersonnelId(
    value: string,
    requireWorker = false,
  ): Promise<string> {
    if (!this.prisma) return value;
    const profile = await this.prisma.rotaPersonnelProfile.findFirst({
      where: { OR: [{ id: value }, { userId: value }] },
      include: { user: true },
    });
    if (!profile) throw new NotFoundException('Personnel was not found.');
    if (requireWorker && profile.user.role !== 'user') {
      throw new ForbiddenException('Only personnel can claim a work order.');
    }
    return profile.id;
  }

  private async resolveAuditActorId(value: string): Promise<string | null> {
    if (!this.prisma) return null;
    const actor = await this.prisma.user.findUnique({ where: { id: value } });
    return actor?.id ?? null;
  }

  private async createAudit(
    workOrderId: string,
    action: WorkOrderAuditEntry['action'],
    actor: AuthenticatedUser,
    changes?: WorkOrderAuditEntry['changes'],
  ): Promise<void> {
    if (!this.prisma) return;
    await this.prisma.rotaWorkOrderAudit.create({
      data: {
        workOrderId,
        action,
        actorId: await this.resolveAuditActorId(actor.id),
        actorRole: actor.role,
        changes: changes as Prisma.InputJsonValue | undefined,
      },
    });
  }

  private async ensureScopeAndSite(input: {
    region: string;
    province: string;
    siteId: string;
    mapPinCode: string;
    address: string;
    latitude: number;
    longitude: number;
  }): Promise<{ regionId: string; provinceId: string; siteId: string }> {
    if (!this.prisma) throw new Error('Database is unavailable.');
    const regionName = input.region.trim();
    const provinceName = input.province.trim();
    const region = await this.prisma.rotaRegion.upsert({
      where: { name: regionName },
      create: { name: regionName, code: this.scopeCode(regionName) },
      update: {},
    });
    const province = await this.prisma.rotaProvince.upsert({
      where: {
        regionId_code: {
          regionId: region.id,
          code: this.scopeCode(provinceName),
        },
      },
      create: {
        regionId: region.id,
        name: provinceName,
        code: this.scopeCode(provinceName),
      },
      update: {},
    });

    const siteById = await this.prisma.rotaSite
      .findUnique({
        where: { id: input.siteId },
      })
      .catch(() => null);
    const existingSite =
      siteById ??
      (await this.prisma.rotaSite.findFirst({
        where: {
          OR: [
            { code: input.siteId.trim() },
            { mapPinCode: input.mapPinCode.trim() },
          ],
        },
      }));
    const site =
      existingSite ??
      (await this.prisma.rotaSite.create({
        data: {
          regionId: region.id,
          provinceId: province.id,
          code: input.siteId.trim(),
          mapPinCode: input.mapPinCode.trim(),
          name: input.siteId.trim(),
          address: input.address.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
        },
      }));
    return { regionId: region.id, provinceId: province.id, siteId: site.id };
  }

  private scopeCode(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toUpperCase();
  }

  private toWorkOrder(record: PersistedWorkOrder): WorkOrder {
    return {
      id: record.id,
      code: record.code,
      title: record.title,
      description: record.description,
      operator: record.operator,
      workType: record.workType,
      region: record.region.name,
      province: record.province.name,
      siteId: record.site.id,
      mapPinCode: record.mapPinCode,
      address: record.address,
      latitude: record.latitude.toNumber(),
      longitude: record.longitude.toNumber(),
      requiredPersonnelCount: record.requiredPersonnelCount,
      vehicleRequired: record.vehicleRequired,
      status: record.status,
      createdBy: record.createdById,
      createdByRole:
        record.createdBy.role === 'admin'
          ? 'superadmin'
          : record.createdBy.role,
      rotaChatGroupId: record.rotaChatGroupId ?? undefined,
      currentPersonnelId: record.currentPersonnelId ?? undefined,
      declinedPersonnelIds: record.declines.map(
        (decline) => decline.personnelId,
      ),
      assignments: record.assignments.map((assignment) => ({
        personnelId: assignment.personnelId,
        personnelName: assignment.personnel.fullName,
        claimedAt: assignment.claimedAt.toISOString(),
        releasedAt: assignment.releasedAt?.toISOString(),
        releaseReason: assignment.releaseReason ?? undefined,
      })),
      requiresReapproval: record.requiresReapproval,
      reapprovalRequestedAt: record.reapprovalRequestedAt?.toISOString(),
      auditTrail: record.audits.map((audit) => ({
        id: audit.id,
        action: audit.action,
        actorId: audit.actorId ?? 'system',
        actorRole: audit.actorRole,
        createdAt: audit.createdAt.toISOString(),
        changes: audit.changes as WorkOrderAuditEntry['changes'],
      })),
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private appendAudit(
    workOrder: WorkOrder,
    action: WorkOrderAuditEntry['action'],
    actor:
      Pick<AuthenticatedUser, 'id' | 'role'> | { id: string; role: 'system' },
    changes?: WorkOrderAuditEntry['changes'],
  ): void {
    workOrder.auditTrail.push({
      id: `audit_${++this.auditSequence}`,
      action,
      actorId: actor.id,
      actorRole: actor.role,
      createdAt: new Date().toISOString(),
      changes,
    });
  }

  private assertCreatorOrHigherAuthority(
    workOrder: WorkOrder,
    actor: AuthenticatedUser,
    operation: 'edit' | 'cancel',
  ): void {
    if (actor.id === workOrder.createdBy) return;

    const creatorRole = workOrder.createdByRole;
    const actorLevel = ROLE_HIERARCHY.indexOf(actor.role);
    const creatorLevel = ROLE_HIERARCHY.indexOf(
      creatorRole === 'admin' ? 'superadmin' : (creatorRole as PersonnelRole),
    );
    if (creatorLevel >= 0 && actorLevel > creatorLevel) return;

    throw new ForbiddenException(
      operation === 'edit'
        ? 'Only the work-order creator or a higher authority can edit it.'
        : 'Only the work-order creator or a higher authority can cancel it.',
    );
  }

  private async assertActiveRotaChatParticipant(
    workOrder: WorkOrder,
    actor: AuthenticatedUser,
  ): Promise<void> {
    if (!this.prisma?.enabled) return;
    if (!workOrder.rotaChatGroupId) {
      throw new ConflictException(
        'The RotaChat group must be ready before the work order can be closed.',
      );
    }
    const participant = await this.prisma.conversationParticipant.findFirst({
      where: {
        conversationId: workOrder.rotaChatGroupId,
        userId: actor.id,
        leftAt: null,
      },
      select: { userId: true },
    });
    if (!participant) {
      throw new ForbiddenException(
        'Only an active participant of the RotaChat group can close the work order.',
      );
    }
  }

  private canRead(workOrder: WorkOrder, actor: AuthenticatedUser): boolean {
    if (actor.role === 'personnel') {
      return (
        (['pending', 'paused'].includes(workOrder.status) &&
          !workOrder.declinedPersonnelIds.includes(actor.personnelId ?? '') &&
          canAccessGeographicScope(
            actor,
            workOrder.region,
            workOrder.province,
            workOrder.siteId,
          )) ||
        workOrder.currentPersonnelId === actor.personnelId ||
        workOrder.assignments.some(
          (assignment) => assignment.personnelId === actor.personnelId,
        )
      );
    }
    return canAccessGeographicScope(
      actor,
      workOrder.region,
      workOrder.province,
      workOrder.siteId,
    );
  }

  private releaseCurrentPersonnel(
    workOrder: WorkOrder,
    reason: 'paused' | 'cancelled' | 'completed' | 'reapproval_rejected',
    releasedAt: string,
  ): void {
    if (!workOrder.currentPersonnelId) return;
    const assignment = [...workOrder.assignments]
      .reverse()
      .find(
        (candidate) =>
          candidate.personnelId === workOrder.currentPersonnelId &&
          !candidate.releasedAt,
      );
    if (assignment) {
      assignment.releasedAt = releasedAt;
      assignment.releaseReason = reason;
    }
    workOrder.currentPersonnelId = undefined;
  }

  private validateCreateInput(input: CreateWorkOrderInput): void {
    [
      input.code,
      input.title,
      input.description,
      input.region,
      input.province,
      input.siteId,
      input.mapPinCode,
      input.address,
      input.createdBy,
    ].forEach((value) => this.assertNonEmpty(value, 'required field'));
    if (!WORK_ORDER_OPERATORS.includes(input.operator))
      throw new BadRequestException('Invalid operator.');
    if (!WORK_ORDER_TYPES.includes(input.workType))
      throw new BadRequestException('Invalid work type.');
    if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude))
      throw new BadRequestException('Coordinates must be valid numbers.');
    const count = input.requiredPersonnelCount ?? 1;
    if (!Number.isInteger(count) || count !== 1)
      throw new BadRequestException(
        'The current release supports exactly one required personnel.',
      );
  }

  private validateUpdateValue(
    field: keyof UpdateWorkOrderInput,
    value: unknown,
  ): unknown {
    if (
      [
        'code',
        'title',
        'description',
        'region',
        'province',
        'siteId',
        'mapPinCode',
        'address',
      ].includes(field)
    ) {
      return this.assertNonEmpty(String(value), field);
    }
    if (field === 'latitude' || field === 'longitude') {
      if (!Number.isFinite(value))
        throw new BadRequestException(`${field} must be a valid number.`);
      return value;
    }
    if (field === 'requiredPersonnelCount') {
      if (!Number.isInteger(value) || value !== 1)
        throw new BadRequestException(
          'The current release supports exactly one required personnel.',
        );
      return value;
    }
    if (field === 'vehicleRequired') {
      if (typeof value !== 'boolean')
        throw new BadRequestException('vehicleRequired must be a boolean.');
      return value;
    }
    return value;
  }

  private assertNonEmpty(value: string, fieldName: string): string {
    if (!value?.trim())
      throw new BadRequestException(`${fieldName} is required.`);
    return value.trim();
  }
}
