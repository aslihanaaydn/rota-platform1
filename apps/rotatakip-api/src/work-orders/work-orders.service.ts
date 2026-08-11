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
  WorkOrderAssignmentProgressStatus,
  WorkOrderAuditEntry,
  WorkOrderStatus,
} from './work-order.types';
import {
  WORK_ORDER_OPERATORS,
  WORK_ORDER_STATUSES,
  WORK_ORDER_TYPES,
} from './work-order.types';

const ACTIVE_STATUSES: WorkOrderStatus[] = [
  'staffing',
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
  staffing: ['cancelled'],
  accepted: ['en_route', 'paused', 'cancelled'],
  en_route: ['on_site', 'paused', 'cancelled'],
  on_site: ['completed_pending_approval', 'paused', 'cancelled'],
  paused: ['cancelled'],
  completed_pending_approval: ['completed', 'pending', 'cancelled'],
  completed: [],
  cancelled: [],
};
const ASSIGNMENT_PROGRESS_TRANSITIONS: Readonly<
  Record<WorkOrderAssignmentProgressStatus, WorkOrderAssignmentProgressStatus[]>
> = {
  accepted: ['en_route'],
  en_route: ['on_site'],
  on_site: ['completed_pending_approval'],
  completed_pending_approval: [],
};
const ASSIGNMENT_PROGRESS_RANK: Record<
  WorkOrderAssignmentProgressStatus,
  number
> = {
  accepted: 0,
  en_route: 1,
  on_site: 2,
  completed_pending_approval: 3,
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
  vehicleAssignments: {
    where: { releasedAt: null },
    select: { vehicleId: true, claimedByPersonnelId: true },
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
      ['pending', 'staffing', 'paused'].includes(workOrder.status),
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
      activePersonnelIds: [],
      assignedPersonnelCount: 0,
      staffingComplete: false,
      hasActiveVehicle: false,
      activeVehicleIds: [],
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
      !['pending', 'staffing', 'paused'].includes(workOrder.status) ||
      workOrder.requiresReapproval
    ) {
      throw new ConflictException(
        'Only available pending, staffing or paused work orders can be claimed.',
      );
    }
    if (this.prisma?.enabled) {
      return this.claimPersistedWorkOrder(id, input);
    }

    const personnelId = input.personnelId.trim();
    const activeAssignments = this.activeAssignments(workOrder);
    if (
      activeAssignments.some(
        (assignment) => assignment.personnelId === personnelId,
      )
    ) {
      throw new ConflictException('Personnel already joined this work order.');
    }
    if (activeAssignments.length >= workOrder.requiredPersonnelCount) {
      throw new ConflictException('Work order personnel capacity is full.');
    }
    const activeWorkOrder = [...this.workOrders.values()].find((candidate) =>
      this.activeAssignments(candidate).some(
        (assignment) => assignment.personnelId === personnelId,
      ),
    );
    if (activeWorkOrder)
      throw new ConflictException(
        'Personnel already has an active work order.',
      );

    const existingWorkVehicle = (await this.vehiclesService.findAll()).find(
      (vehicle) => vehicle.currentWorkOrderId === workOrder.id,
    );
    const vehicleId = input.vehicleId?.trim();
    if (workOrder.vehicleRequired && !existingWorkVehicle && !vehicleId) {
      throw new BadRequestException(
        'This work order requires an available vehicle.',
      );
    }
    if (vehicleId && vehicleId !== existingWorkVehicle?.id) {
      await this.vehiclesService.assertAssignable(vehicleId);
    }

    const now = new Date().toISOString();
    workOrder.currentPersonnelId ??= personnelId;
    workOrder.assignments.push({
      personnelId,
      progressStatus: 'accepted',
      progressUpdatedAt: now,
      claimedAt: now,
    });
    this.refreshStaffingFields(workOrder);
    workOrder.status = workOrder.staffingComplete ? 'accepted' : 'staffing';
    workOrder.updatedAt = now;
    if (vehicleId && vehicleId !== existingWorkVehicle?.id) {
      await this.vehiclesService.assign(
        vehicleId,
        { workOrderId: workOrder.id },
        undefined,
        personnelId,
      );
    }
    if (vehicleId && !workOrder.activeVehicleIds.includes(vehicleId)) {
      workOrder.activeVehicleIds.push(vehicleId);
    }
    workOrder.hasActiveVehicle = workOrder.activeVehicleIds.length > 0;
    return workOrder;
  }

  async withdraw(id: string, actor: AuthenticatedUser): Promise<WorkOrder> {
    if (actor.role !== 'personnel' || !actor.personnelId) {
      throw new ForbiddenException(
        'Only assigned personnel can withdraw from a work order.',
      );
    }
    const workOrder = await this.findOne(id, actor);
    if (workOrder.status !== 'staffing') {
      throw new ConflictException(
        'Personnel can only withdraw before the required team is complete.',
      );
    }
    const personnelId = actor.personnelId;
    if (!this.isActiveAssignee(workOrder, personnelId)) {
      throw new ForbiddenException(
        'Personnel can only withdraw from their own work order.',
      );
    }
    const now = new Date();

    if (this.prisma?.enabled) {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.rotaWorkOrderAssignment.updateMany({
          where: { workOrderId: id, personnelId, releasedAt: null },
          data: { releasedAt: now, releaseReason: 'withdrawn' },
        });
        await transaction.rotaPersonnelProfile.update({
          where: { id: personnelId },
          data: { availabilityStatus: 'available' },
        });
        const remaining = await transaction.rotaWorkOrderAssignment.findMany({
          where: { workOrderId: id, releasedAt: null },
          orderBy: { claimedAt: 'asc' },
          select: { personnelId: true },
        });
        if (remaining.length === 0) {
          const workVehicleAssignments =
            await transaction.rotaVehicleAssignment.findMany({
              where: { workOrderId: id, releasedAt: null },
              select: { vehicleId: true },
            });
          await transaction.rotaVehicleAssignment.updateMany({
            where: { workOrderId: id, releasedAt: null },
            data: {
              releasedAt: now,
              releaseReason: 'withdrawn',
              releasedById: actor.id,
              releasedByRole: actor.role,
            },
          });
          await transaction.rotaVehicle.updateMany({
            where: {
              id: {
                in: workVehicleAssignments.map(
                  ({ vehicleId }) => vehicleId,
                ),
              },
            },
            data: { status: 'available' },
          });
        }
        await transaction.rotaWorkOrder.update({
          where: { id },
          data: {
            status: remaining.length ? 'staffing' : 'pending',
            currentPersonnelId: remaining[0]?.personnelId ?? null,
            audits: {
              create: {
                action: 'withdrawn',
                actorId: await this.resolveAuditActorId(actor.id),
                actorRole: actor.role,
              },
            },
            integrationEvents: {
              create: {
                type: 'work_order_assignment_withdrawn',
                payload: {
                  personnelId,
                  assignedPersonnelCount: remaining.length,
                  requiredPersonnelCount: workOrder.requiredPersonnelCount,
                },
              },
            },
          },
        });
      });
      return this.findOne(id, actor);
    }

    const assignment = this.activeAssignments(workOrder).find(
      (candidate) => candidate.personnelId === personnelId,
    );
    if (assignment) {
      assignment.releasedAt = now.toISOString();
      assignment.releaseReason = 'withdrawn';
    }
    this.refreshStaffingFields(workOrder);
    if (workOrder.activePersonnelIds.length === 0) {
      const workVehicles = (await this.vehiclesService.findAll()).filter(
        (vehicle) => vehicle.currentWorkOrderId === workOrder.id,
      );
      await Promise.all(
        workVehicles.map((vehicle) =>
          this.vehiclesService.release(vehicle.id, undefined),
        ),
      );
    }
    workOrder.activeVehicleIds = (await this.vehiclesService.findAll())
      .filter((vehicle) => vehicle.currentWorkOrderId === workOrder.id)
      .map((vehicle) => vehicle.id);
    workOrder.hasActiveVehicle = workOrder.activeVehicleIds.length > 0;
    workOrder.currentPersonnelId = workOrder.activePersonnelIds[0];
    workOrder.status = workOrder.assignedPersonnelCount ? 'staffing' : 'pending';
    workOrder.updatedAt = now.toISOString();
    this.appendAudit(workOrder, 'withdrawn', actor);
    return workOrder;
  }

  async decline(id: string, actor: AuthenticatedUser): Promise<WorkOrder> {
    if (actor.role !== 'personnel' || !actor.personnelId) {
      throw new ForbiddenException(
        'Only a linked personnel account can decline a work order.',
      );
    }
    const workOrder = await this.findOne(id, actor);
    if (!['pending', 'staffing', 'paused'].includes(workOrder.status)) {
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
    if (
      input.requiredPersonnelCount !== undefined &&
      input.requiredPersonnelCount !== workOrder.requiredPersonnelCount &&
      this.activeAssignments(workOrder).length
    ) {
      throw new ConflictException(
        'Required personnel count cannot change after personnel have joined.',
      );
    }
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
      this.activeAssignments(workOrder).length > 0 &&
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
    if (!this.isActiveAssignee(workOrder, actor.personnelId)) {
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
        if (!input.approved) {
          const activeAssignments =
            await transaction.rotaWorkOrderAssignment.findMany({
              where: { workOrderId: id, releasedAt: null },
              select: { personnelId: true },
            });
          await transaction.rotaWorkOrderAssignment.updateMany({
            where: {
              workOrderId: id,
              releasedAt: null,
            },
            data: {
              releasedAt: new Date(now),
              releaseReason: 'reapproval_rejected',
            },
          });
          if (activeAssignments.length) {
            await transaction.rotaPersonnelProfile.updateMany({
              where: {
                id: { in: activeAssignments.map(({ personnelId }) => personnelId) },
              },
              data: { availabilityStatus: 'available' },
            });
          }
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

    this.releaseActivePersonnel(workOrder, 'reapproval_rejected', now);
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
    if (!WORK_ORDER_STATUSES.includes(input.status))
      throw new BadRequestException('Invalid work order status.');
    if (workOrder.requiresReapproval)
      throw new ConflictException(
        'Work order status cannot change while reapproval is pending.',
      );
    if (
      actor.role === 'personnel' &&
      (!actor.personnelId ||
        !this.isActiveAssignee(workOrder, actor.personnelId))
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
    if (actor.role === 'personnel' && input.status !== 'paused') {
      return this.updatePersonnelProgress(workOrder, input.status, actor);
    }
    if (
      actor.role === 'personnel' &&
      input.status === 'paused' &&
      workOrder.requiredPersonnelCount > 1
    ) {
      throw new ConflictException(
        'Multi-person work orders cannot be paused by a single team member.',
      );
    }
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
        if (shouldRelease) {
          const activeAssignments =
            await transaction.rotaWorkOrderAssignment.findMany({
              where: { workOrderId: id, releasedAt: null },
              select: { personnelId: true },
            });
          await transaction.rotaWorkOrderAssignment.updateMany({
            where: {
              workOrderId: id,
              releasedAt: null,
            },
            data: {
              releasedAt: new Date(now),
              releaseReason: input.status as
                'paused' | 'completed' | 'cancelled',
            },
          });
          if (activeAssignments.length) {
            await transaction.rotaPersonnelProfile.updateMany({
              where: {
                id: { in: activeAssignments.map(({ personnelId }) => personnelId) },
              },
              data: { availabilityStatus: 'available' },
            });
          }
          const activeVehicleAssignments =
            await transaction.rotaVehicleAssignment.findMany({
              where: { workOrderId: id, releasedAt: null },
              select: { vehicleId: true },
            });
          if (activeVehicleAssignments.length) {
            await transaction.rotaVehicleAssignment.updateMany({
              where: { workOrderId: id, releasedAt: null },
              data: {
                releasedAt: new Date(now),
                releaseReason: input.status,
                releasedById: await this.resolveAuditActorId(actor.id),
                releasedByRole: actor.role,
              },
            });
            await transaction.rotaVehicle.updateMany({
              where: {
                id: {
                  in: activeVehicleAssignments.map(
                    (assignment) => assignment.vehicleId,
                  ),
                },
              },
              data: { status: 'available' },
            });
          }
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
      this.releaseActivePersonnel(workOrder, input.status, now);
      const workVehicles = (await this.vehiclesService.findAll()).filter(
        (vehicle) => vehicle.currentWorkOrderId === workOrder.id,
      );
      await Promise.all(
        workVehicles.map((vehicle) =>
          this.vehiclesService.release(vehicle.id, undefined),
        ),
      );
      workOrder.activeVehicleIds = [];
      workOrder.hasActiveVehicle = false;
    }
    workOrder.status = input.status;
    workOrder.updatedAt = now;
    this.appendAudit(workOrder, 'status_changed', actor, {
      status: { previous: previousStatus, next: input.status },
    });
    return workOrder;
  }

  private async updatePersonnelProgress(
    workOrder: WorkOrder,
    nextStatus: WorkOrderStatus,
    actor: AuthenticatedUser,
  ): Promise<WorkOrder> {
    const personnelId = actor.personnelId!;
    const assignment = this.activeAssignments(workOrder).find(
      (candidate) => candidate.personnelId === personnelId,
    );
    if (!assignment) {
      throw new ForbiddenException(
        'Personnel can only update their own active assignment.',
      );
    }
    if (!workOrder.staffingComplete || workOrder.status === 'staffing') {
      throw new ConflictException(
        'Field progress is locked until the required team is complete.',
      );
    }
    const nextProgress = nextStatus as WorkOrderAssignmentProgressStatus;
    if (
      !ASSIGNMENT_PROGRESS_TRANSITIONS[assignment.progressStatus]?.includes(
        nextProgress,
      )
    ) {
      throw new ConflictException(
        'The requested personnel progress transition is not allowed.',
      );
    }

    const previousProgress = assignment.progressStatus;
    const previousWorkStatus = workOrder.status;
    const now = new Date();
    const billableSeconds =
      nextProgress === 'completed_pending_approval' && assignment.onSiteAt
        ? Math.max(
            0,
            Math.floor(
              (now.getTime() - new Date(assignment.onSiteAt).getTime()) / 1000,
            ),
          )
        : undefined;
    const progressTiming = {
      ...(nextProgress === 'en_route' ? { enRouteAt: now } : {}),
      ...(nextProgress === 'on_site' ? { onSiteAt: now } : {}),
      ...(nextProgress === 'completed_pending_approval'
        ? { completionReportedAt: now, billableSeconds }
        : {}),
    };

    if (this.prisma?.enabled) {
      await this.prisma.$transaction(async (transaction) => {
        const updated = await transaction.rotaWorkOrderAssignment.updateMany({
          where: {
            workOrderId: workOrder.id,
            personnelId,
            releasedAt: null,
            progressStatus: previousProgress,
          },
          data: {
            progressStatus: nextProgress,
            progressUpdatedAt: now,
            ...progressTiming,
          },
        });
        if (updated.count !== 1) {
          throw new ConflictException(
            'Personnel progress changed concurrently. Refresh and try again.',
          );
        }

        const activeAssignments =
          await transaction.rotaWorkOrderAssignment.findMany({
            where: { workOrderId: workOrder.id, releasedAt: null },
            select: { progressStatus: true },
          });
        const aggregateStatus = this.aggregateProgressStatus(
          activeAssignments.map(({ progressStatus }) => progressStatus),
          workOrder.requiredPersonnelCount,
        );
        await transaction.rotaWorkOrder.update({
          where: { id: workOrder.id },
          data: {
            status: aggregateStatus,
            audits: {
              create: {
                action: 'status_changed',
                actorId: await this.resolveAuditActorId(actor.id),
                actorRole: actor.role,
                changes: {
                  personnelId,
                  personnelProgress: {
                    previous: previousProgress,
                    next: nextProgress,
                  },
                  status: {
                    previous: previousWorkStatus,
                    next: aggregateStatus,
                  },
                },
              },
            },
            integrationEvents: {
              create: {
                type: 'work_order_status_changed',
                payload: {
                  personnelId,
                  personnelPrevious: previousProgress,
                  personnelNext: nextProgress,
                  previous: previousWorkStatus,
                  next: aggregateStatus,
                },
              },
            },
          },
        });
      });
      return this.findOne(workOrder.id, actor);
    }

    assignment.progressStatus = nextProgress;
    assignment.progressUpdatedAt = now.toISOString();
    if (nextProgress === 'en_route') assignment.enRouteAt = now.toISOString();
    if (nextProgress === 'on_site') assignment.onSiteAt = now.toISOString();
    if (nextProgress === 'completed_pending_approval') {
      assignment.completionReportedAt = now.toISOString();
      assignment.billableSeconds = billableSeconds;
    }
    workOrder.status = this.aggregateProgressStatus(
      this.activeAssignments(workOrder).map(
        (candidate) => candidate.progressStatus,
      ),
      workOrder.requiredPersonnelCount,
    );
    workOrder.updatedAt = now.toISOString();
    this.appendAudit(workOrder, 'status_changed', actor, {
      personnelProgress: { previous: previousProgress, next: nextProgress },
      status: { previous: previousWorkStatus, next: workOrder.status },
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
            include: {
              assignments: {
                where: { releasedAt: null },
                orderBy: { claimedAt: 'asc' },
              },
              vehicleAssignments: {
                where: { releasedAt: null },
              },
            },
          });
          if (
            !workOrder ||
            !['pending', 'staffing', 'paused'].includes(workOrder.status) ||
            workOrder.requiresReapproval
          ) {
            throw new ConflictException(
              'Only available pending, staffing or paused work orders can be claimed.',
            );
          }
          if (
            workOrder.assignments.some(
              (assignment) => assignment.personnelId === personnelId,
            )
          ) {
            throw new ConflictException(
              'Personnel already joined this work order.',
            );
          }
          if (
            workOrder.assignments.length >= workOrder.requiredPersonnelCount
          ) {
            throw new ConflictException('Work order personnel capacity is full.');
          }

          const activeWorkOrder =
            await transaction.rotaWorkOrderAssignment.findFirst({
              where: {
                personnelId,
                releasedAt: null,
              },
            });
          if (activeWorkOrder) {
            throw new ConflictException(
              'Personnel already has an active work order.',
            );
          }

          const existingWorkVehicle = workOrder.vehicleAssignments[0];
          if (
            workOrder.vehicleRequired &&
            !existingWorkVehicle &&
            !claimedVehicleId
          ) {
            throw new BadRequestException(
              'This work order requires an available vehicle.',
            );
          }

          if (
            claimedVehicleId &&
            !workOrder.vehicleAssignments.some(
              (assignment) => assignment.vehicleId === claimedVehicleId,
            )
          ) {
            const vehicle = await transaction.rotaVehicle.findUnique({
              where: { id: claimedVehicleId },
            });
            if (!vehicle) {
              throw new ConflictException(
                'Yalnızca uygun durumdaki araçlar atanabilir.',
              );
            }
            if (vehicle.status !== 'available') {
              throw new ConflictException(
                'Yalnızca uygun durumdaki araçlar atanabilir.',
              );
            }
            await transaction.rotaVehicleAssignment.create({
              data: {
                vehicleId: claimedVehicleId,
                claimedByPersonnelId: personnelId,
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
          const assignedPersonnelCount = workOrder.assignments.length + 1;
          const staffingComplete =
            assignedPersonnelCount >= workOrder.requiredPersonnelCount;
          await transaction.rotaWorkOrder.update({
            where: { id },
            data: {
              status: staffingComplete ? 'accepted' : 'staffing',
              currentPersonnelId: workOrder.currentPersonnelId ?? personnelId,
              integrationEvents: {
                create: {
                  type: 'work_order_claimed',
                  payload: {
                    personnelId,
                    assignedPersonnelCount,
                    requiredPersonnelCount: workOrder.requiredPersonnelCount,
                    staffingComplete,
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
    const activePersonnelIds = record.assignments
      .filter((assignment) => !assignment.releasedAt)
      .map((assignment) => assignment.personnelId);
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
      activePersonnelIds,
      assignedPersonnelCount: activePersonnelIds.length,
      staffingComplete:
        activePersonnelIds.length >= record.requiredPersonnelCount,
      hasActiveVehicle: record.vehicleAssignments.length > 0,
      activeVehicleIds: record.vehicleAssignments.map(
        (assignment) => assignment.vehicleId,
      ),
      declinedPersonnelIds: record.declines.map(
        (decline) => decline.personnelId,
      ),
      assignments: record.assignments.map((assignment) => ({
        personnelId: assignment.personnelId,
        personnelName: assignment.personnel.fullName,
        progressStatus: assignment.progressStatus,
        progressUpdatedAt: assignment.progressUpdatedAt.toISOString(),
        claimedAt: assignment.claimedAt.toISOString(),
        enRouteAt: assignment.enRouteAt?.toISOString(),
        onSiteAt: assignment.onSiteAt?.toISOString(),
        completionReportedAt:
          assignment.completionReportedAt?.toISOString(),
        billableSeconds: assignment.billableSeconds ?? undefined,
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
        (['pending', 'staffing', 'paused'].includes(workOrder.status) &&
          !workOrder.declinedPersonnelIds.includes(actor.personnelId ?? '') &&
          canAccessGeographicScope(
            actor,
            workOrder.region,
            workOrder.province,
            workOrder.siteId,
          )) ||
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

  private activeAssignments(workOrder: WorkOrder) {
    return workOrder.assignments.filter((assignment) => !assignment.releasedAt);
  }

  private isActiveAssignee(workOrder: WorkOrder, personnelId: string): boolean {
    return this.activeAssignments(workOrder).some(
      (assignment) => assignment.personnelId === personnelId,
    );
  }

  private aggregateProgressStatus(
    statuses: WorkOrderAssignmentProgressStatus[],
    requiredPersonnelCount: number,
  ): WorkOrderStatus {
    if (statuses.length < requiredPersonnelCount) return 'staffing';
    const slowestRank = Math.min(
      ...statuses.map((status) => ASSIGNMENT_PROGRESS_RANK[status]),
    );
    return (
      Object.entries(ASSIGNMENT_PROGRESS_RANK).find(
        ([, rank]) => rank === slowestRank,
      )?.[0] ?? 'accepted'
    ) as WorkOrderAssignmentProgressStatus;
  }

  private refreshStaffingFields(workOrder: WorkOrder): void {
    workOrder.activePersonnelIds = this.activeAssignments(workOrder).map(
      (assignment) => assignment.personnelId,
    );
    workOrder.assignedPersonnelCount = workOrder.activePersonnelIds.length;
    workOrder.staffingComplete =
      workOrder.assignedPersonnelCount >= workOrder.requiredPersonnelCount;
  }

  private releaseActivePersonnel(
    workOrder: WorkOrder,
    reason: 'paused' | 'cancelled' | 'completed' | 'reapproval_rejected',
    releasedAt: string,
  ): void {
    for (const assignment of this.activeAssignments(workOrder)) {
      assignment.releasedAt = releasedAt;
      assignment.releaseReason = reason;
    }
    workOrder.currentPersonnelId = undefined;
    this.refreshStaffingFields(workOrder);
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
    if (!Number.isInteger(count) || count < 1 || count > 20)
      throw new BadRequestException(
        'requiredPersonnelCount must be an integer between 1 and 20.',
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
      if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 20)
        throw new BadRequestException(
          'requiredPersonnelCount must be an integer between 1 and 20.',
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
