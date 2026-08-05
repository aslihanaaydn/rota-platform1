import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import { canAccessGeographicScope } from '../auth/geographic-scope';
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
const ALLOWED_TRANSITIONS: Readonly<
  Record<WorkOrderStatus, WorkOrderStatus[]>
> = {
  pending: ['cancelled'],
  accepted: ['en_route', 'on_site', 'paused', 'cancelled'],
  en_route: ['on_site', 'paused', 'cancelled'],
  on_site: ['completed_pending_approval', 'completed', 'paused', 'cancelled'],
  paused: ['accepted', 'en_route', 'on_site', 'cancelled'],
  completed_pending_approval: ['completed', 'pending', 'cancelled'],
  completed: [],
  cancelled: [],
};

@Injectable()
export class WorkOrdersService {
  // This temporary store will be replaced by the persistence layer.
  private readonly workOrders = new Map<string, WorkOrder>();
  private sequence = 0;
  private auditSequence = 0;

  constructor(private readonly vehiclesService: VehiclesService) {}

  findAll(status?: WorkOrderStatus, actor?: AuthenticatedUser): WorkOrder[] {
    if (status && !WORK_ORDER_STATUSES.includes(status))
      throw new BadRequestException('Invalid work order status.');
    return [...this.workOrders.values()]
      .filter((workOrder) => !status || workOrder.status === status)
      .filter((workOrder) => !actor || this.canRead(workOrder, actor))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  findPending(actor?: AuthenticatedUser): WorkOrder[] {
    return this.findAll('pending', actor);
  }

  findOne(id: string, actor?: AuthenticatedUser): WorkOrder {
    const workOrder = this.workOrders.get(id);
    if (!workOrder) throw new NotFoundException('Work order was not found.');
    if (actor && !this.canRead(workOrder, actor))
      throw new ForbiddenException(
        'Work order is outside your geographic scope.',
      );
    return workOrder;
  }

  findAuditTrail(id: string, actor?: AuthenticatedUser): WorkOrderAuditEntry[] {
    return this.findOne(id, actor).auditTrail;
  }

  create(input: CreateWorkOrderInput, actor?: AuthenticatedUser): WorkOrder {
    this.validateCreateInput(input);
    if (
      actor &&
      !canAccessGeographicScope(actor, input.region, input.province)
    ) {
      throw new ForbiddenException(
        'Work order is outside your geographic scope.',
      );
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

  claim(
    id: string,
    input: ClaimWorkOrderInput,
    actor?: AuthenticatedUser,
  ): WorkOrder {
    this.assertNonEmpty(input.personnelId, 'personnelId');
    const workOrder = this.findOne(id, actor);
    if (
      !['pending', 'paused'].includes(workOrder.status) ||
      workOrder.requiresReapproval
    ) {
      throw new ConflictException(
        'Only available pending or paused work orders can be claimed.',
      );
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

    const vehicleId = input.vehicleId?.trim();
    if (workOrder.vehicleRequired && !vehicleId) {
      throw new BadRequestException(
        'This work order requires an available vehicle.',
      );
    }
    if (vehicleId) {
      this.vehiclesService.assertAssignable(
        vehicleId,
        input.personnelId.trim(),
      );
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
      this.vehiclesService.assign(vehicleId, {
        personnelId: input.personnelId.trim(),
        workOrderId: workOrder.id,
      });
    }
    return workOrder;
  }

  decline(id: string, actor: AuthenticatedUser): WorkOrder {
    if (actor.role !== 'personnel' || !actor.personnelId) {
      throw new ForbiddenException(
        'Only a linked personnel account can decline a work order.',
      );
    }
    const workOrder = this.findOne(id, actor);
    if (workOrder.status !== 'pending') {
      throw new ConflictException('Only pending work orders can be declined.');
    }
    if (!workOrder.declinedPersonnelIds.includes(actor.personnelId)) {
      workOrder.declinedPersonnelIds.push(actor.personnelId);
      workOrder.updatedAt = new Date().toISOString();
      this.appendAudit(workOrder, 'declined', actor);
    }
    return workOrder;
  }

  update(
    id: string,
    input: UpdateWorkOrderInput,
    actor: AuthenticatedUser,
  ): WorkOrder {
    if (actor.role === 'personnel')
      throw new ForbiddenException('Personnel cannot edit a work order.');
    const rawInput = input as Record<string, unknown>;
    if ('operator' in rawInput || 'workType' in rawInput) {
      throw new BadRequestException(
        'Operator and work type cannot be changed after creation.',
      );
    }

    const workOrder = this.findOne(id, actor);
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
    this.appendAudit(workOrder, 'updated', actor, changes);
    return workOrder;
  }

  respondToReapproval(
    id: string,
    input: RespondToReapprovalInput,
    actor: AuthenticatedUser,
  ): WorkOrder {
    const workOrder = this.findOne(id, actor);
    if (!workOrder.requiresReapproval)
      throw new ConflictException(
        'This work order does not require reapproval.',
      );
    if (
      actor.role === 'personnel' &&
      actor.personnelId !== workOrder.currentPersonnelId
    ) {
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
    if (input.approved) {
      this.appendAudit(workOrder, 'reapproval_accepted', actor);
      return workOrder;
    }

    this.releaseCurrentPersonnel(workOrder, 'reapproval_rejected', now);
    workOrder.status = 'pending';
    this.appendAudit(workOrder, 'reapproval_rejected', actor);
    return workOrder;
  }

  updateStatus(
    id: string,
    input: UpdateWorkOrderStatusInput,
    actor: AuthenticatedUser,
  ): WorkOrder {
    const workOrder = this.findOne(id, actor);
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
    if (!WORK_ORDER_STATUSES.includes(input.status))
      throw new BadRequestException('Invalid work order status.');
    if (!ALLOWED_TRANSITIONS[workOrder.status].includes(input.status)) {
      throw new ConflictException(
        'The requested status transition is not allowed.',
      );
    }

    const previousStatus = workOrder.status;
    const now = new Date().toISOString();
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

  private canRead(workOrder: WorkOrder, actor: AuthenticatedUser): boolean {
    if (actor.role === 'personnel') {
      return (
        (workOrder.status === 'pending' &&
          !workOrder.declinedPersonnelIds.includes(actor.personnelId ?? '') &&
          canAccessGeographicScope(
            actor,
            workOrder.region,
            workOrder.province,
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
    if (!Number.isInteger(count) || count < 1)
      throw new BadRequestException(
        'requiredPersonnelCount must be at least 1.',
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
      if (!Number.isInteger(value) || (value as number) < 1)
        throw new BadRequestException(
          'requiredPersonnelCount must be at least 1.',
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
