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
  ChecklistEvidenceDownload,
  CreateWorkOrderInput,
  RespondToReapprovalInput,
  UpdateWorkOrderChecklistItemInput,
  UpdateWorkOrderInput,
  UpdateWorkOrderStatusInput,
  UploadedChecklistEvidenceFile,
  WorkOrder,
  WorkOrderAuditEntry,
  WorkOrderQualification,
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
const MAX_CHECKLIST_EVIDENCE_BYTES = 10 * 1024 * 1024;
const CHECKLIST_EVIDENCE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
]);
const WORK_ORDER_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
const AUTOMATIC_QUALIFICATIONS = {
  safety: {
    code: 'ISG-TEMEL',
    title: 'Temel ISG',
    scope: 'every_member' as const,
  },
  driver: {
    code: 'EHLIYET-B',
    title: 'B sinifi surucu belgesi',
    scope: 'at_least_one' as const,
  },
  fuel_supply: {
    code: 'YANICI-MADDE-GUVENLIK',
    title: 'Yanici madde guvenligi',
    scope: 'at_least_one' as const,
  },
  fault_response: {
    code: 'ELEKTRIK-GUVENLIK',
    title: 'Elektrik guvenligi',
    scope: 'at_least_one' as const,
  },
  periodic_maintenance: {
    code: 'BAKIM-TEKNIK',
    title: 'Teknik bakim yetkinligi',
    scope: 'at_least_one' as const,
  },
} as const;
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
  candidates: {
    orderBy: { createdAt: 'asc' as const },
    include: { personnel: { select: { fullName: true } } },
  },
  eligibleVehicles: {
    select: { vehicleId: true },
  },
  checklistItems: {
    orderBy: { position: 'asc' as const },
    select: {
      id: true,
      workOrderId: true,
      title: true,
      description: true,
      position: true,
      required: true,
      evidenceRequired: true,
      stage: true,
      evidenceNote: true,
      evidenceFileName: true,
      evidenceMimeType: true,
      evidenceFileSize: true,
      evidenceUploadedAt: true,
      evidenceUploadedById: true,
      completedAt: true,
      completedById: true,
      createdAt: true,
      updatedAt: true,
      completedBy: { select: { username: true } },
    },
  },
  qualificationRequirements: {
    orderBy: { code: 'asc' as const },
  },
  materials: {
    orderBy: { createdAt: 'asc' as const },
  },
  artifacts: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      kind: true,
      title: true,
      note: true,
      fileName: true,
      mimeType: true,
      fileSize: true,
      uploadedById: true,
      createdAt: true,
      uploadedBy: { select: { username: true } },
    },
  },
  handovers: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      fromPersonnel: { select: { fullName: true } },
      toPersonnel: { select: { fullName: true } },
    },
  },
  dependencies: {
    select: {
      dependsOnWorkOrderId: true,
      dependsOnWorkOrder: { select: { status: true } },
    },
  },
  declines: true,
  audits: {
    orderBy: { createdAt: 'asc' as const },
    include: { actor: { select: { username: true } } },
  },
} satisfies Prisma.RotaWorkOrderInclude;

type PersistedWorkOrder = Prisma.RotaWorkOrderGetPayload<{
  include: typeof WORK_ORDER_INCLUDE;
}>;

@Injectable()
export class WorkOrdersService {
  // This temporary store will be replaced by the persistence layer.
  private readonly workOrders = new Map<string, WorkOrder>();
  private readonly checklistEvidence = new Map<
    string,
    ChecklistEvidenceDownload
  >();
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
      .map((workOrder) => this.refreshSla(workOrder))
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
    return this.refreshSla(workOrder);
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
    const qualificationRequirements = this.normalizeQualificationRequirements(
      input.qualificationRequirements ?? [],
      input.workType,
      input.vehicleRequired ?? false,
    );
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
      const candidatePersonnelIds = this.uniqueIds(input.candidatePersonnelIds);
      const eligibleVehicleIds = this.uniqueIds(input.eligibleVehicleIds);
      if (
        candidatePersonnelIds.length > 0 &&
        candidatePersonnelIds.length < (input.requiredPersonnelCount ?? 1)
      ) {
        throw new BadRequestException(
          'Candidate personnel count cannot be lower than the required team size.',
        );
      }
      await this.assertCandidatePersonnelScope(candidatePersonnelIds, scope);
      await this.assertCandidateQualifications(
        candidatePersonnelIds,
        qualificationRequirements,
      );
      await this.assertEligibleVehicleScope(eligibleVehicleIds, scope);
      if ((input.vehicleRequired ?? false) && !eligibleVehicleIds.length) {
        throw new BadRequestException(
          'Vehicle-required work orders need at least one eligible vehicle.',
        );
      }
      const record = await this.prisma.rotaWorkOrder.create({
        data: {
          code: input.code.trim(),
          title: input.title.trim(),
          description: input.description.trim(),
          operator: input.operator,
          workType: input.workType,
          priority: input.priority ?? 'medium',
          regionId: scope.regionId,
          provinceId: scope.provinceId,
          siteId: scope.siteId,
          mapPinCode: input.mapPinCode.trim(),
          address: input.address.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          requiredPersonnelCount: input.requiredPersonnelCount ?? 1,
          vehicleRequired: input.vehicleRequired ?? false,
          plannedStartAt: input.plannedStartAt
            ? new Date(input.plannedStartAt)
            : null,
          targetCompletionAt: input.targetCompletionAt
            ? new Date(input.targetCompletionAt)
            : null,
          templateId: input.templateId || null,
          customerApprovalRequired: input.customerApprovalRequired ?? false,
          createdById,
          candidates: candidatePersonnelIds.length
            ? {
                create: candidatePersonnelIds.map((personnelId) => ({
                  personnelId,
                  assignedById: createdById,
                })),
              }
            : undefined,
          eligibleVehicles: eligibleVehicleIds.length
            ? {
                create: eligibleVehicleIds.map((vehicleId) => ({
                  vehicleId,
                  addedById: createdById,
                })),
              }
            : undefined,
          checklistItems: input.checklistItems?.length
            ? {
                create: input.checklistItems.map((item, position) => ({
                  title: item.title.trim(),
                  description: item.description?.trim() || null,
                  position,
                  required: item.required ?? true,
                  evidenceRequired: item.evidenceRequired ?? false,
                  stage: item.stage ?? 'operational',
                })),
              }
            : undefined,
          qualificationRequirements: qualificationRequirements.length
            ? {
                create: qualificationRequirements.map((item) => ({
                  code: item.code,
                  title: item.title,
                  scope: item.scope,
                })),
              }
            : undefined,
          materials: input.materials?.length
            ? {
                create: input.materials.map((item) => ({
                  name: item.name.trim(),
                  unit: item.unit.trim(),
                  plannedAmount: item.plannedAmount,
                })),
              }
            : undefined,
          dependencies: input.dependencyIds?.length
            ? {
                create: this.uniqueIds(input.dependencyIds).map(
                  (dependsOnWorkOrderId) => ({ dependsOnWorkOrderId }),
                ),
              }
            : undefined,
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
      priority: input.priority ?? 'medium',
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
      plannedStartAt: input.plannedStartAt,
      targetCompletionAt: input.targetCompletionAt,
      ...this.calculateSla(
        input.plannedStartAt,
        input.targetCompletionAt,
        'pending',
      ),
      createdBy: input.createdBy.trim(),
      createdByRole: actor?.role ?? 'system',
      activePersonnelIds: [],
      assignedPersonnelCount: 0,
      staffingComplete: false,
      hasActiveVehicle: false,
      activeVehicleIds: [],
      eligibleVehicleIds: this.uniqueIds(input.eligibleVehicleIds),
      candidates: this.uniqueIds(input.candidatePersonnelIds).map(
        (personnelId) => ({
          personnelId,
          status: 'pending',
          createdAt: now,
        }),
      ),
      assignments: [],
      checklistItems: (input.checklistItems ?? []).map((item, position) => ({
        id: `checklist_${this.sequence}_${position}`,
        title: item.title.trim(),
        description: item.description?.trim() || undefined,
        position,
        required: item.required ?? true,
        evidenceRequired: item.evidenceRequired ?? false,
        stage: item.stage ?? 'operational',
      })),
      qualificationRequirements,
      materials: (input.materials ?? []).map((item, index) => ({
        id: `material_${this.sequence}_${index}`,
        ...item,
        usedAmount: 0,
      })),
      artifacts: [],
      handovers: [],
      dependencyIds: this.uniqueIds(input.dependencyIds),
      blockedByDependency: false,
      templateId: input.templateId,
      customerApprovalRequired: input.customerApprovalRequired ?? false,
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
    if (workOrder.blockedByDependency) {
      throw new ConflictException(
        'This work order is blocked by an incomplete dependency.',
      );
    }
    await this.assertPersonnelQualifications(
      input.personnelId.trim(),
      (workOrder.qualificationRequirements ?? [])
        .filter(({ scope }) => (scope ?? 'every_member') === 'every_member')
        .map(({ code }) => code),
    );
    if (this.prisma?.enabled) {
      return this.claimPersistedWorkOrder(id, input);
    }

    const personnelId = input.personnelId.trim();
    const candidate = workOrder.candidates.find(
      (entry) => entry.personnelId === personnelId,
    );
    if (workOrder.candidates.length && candidate?.status !== 'pending') {
      throw new ForbiddenException(
        'This work order is not pending in the personnel candidate list.',
      );
    }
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
    if (activeAssignments.length + 1 >= workOrder.requiredPersonnelCount) {
      await this.assertTeamQualifications(
        [
          ...activeAssignments.map(({ personnelId }) => personnelId),
          personnelId,
        ],
        workOrder.qualificationRequirements ?? [],
      );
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
      if (!workOrder.eligibleVehicleIds.includes(vehicleId)) {
        throw new ForbiddenException(
          'The selected vehicle is not eligible for this work order.',
        );
      }
      if (existingWorkVehicle) {
        throw new ConflictException(
          'A work order can have only one active vehicle.',
        );
      }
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
    if (candidate) {
      candidate.status = 'accepted';
      candidate.respondedAt = now;
    }
    if (workOrder.staffingComplete) {
      workOrder.candidates.forEach((entry) => {
        if (entry.status === 'pending') entry.status = 'expired';
      });
    }
    workOrder.updatedAt = now;
    if (vehicleId && vehicleId !== existingWorkVehicle?.id) {
      await this.vehiclesService.assign(
        vehicleId,
        { workOrderId: workOrder.id },
        undefined,
        personnelId,
        workOrder.vehicleRequired,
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
                in: workVehicleAssignments.map(({ vehicleId }) => vehicleId),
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
    workOrder.status = workOrder.assignedPersonnelCount
      ? 'staffing'
      : 'pending';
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
      await this.prisma.$transaction(async (transaction) => {
        await transaction.rotaWorkOrderDecline.upsert({
          where: { workOrderId_personnelId: { workOrderId: id, personnelId } },
          create: { workOrderId: id, personnelId },
          update: {},
        });
        await transaction.rotaWorkOrderCandidate.updateMany({
          where: { workOrderId: id, personnelId, status: 'pending' },
          data: { status: 'declined', respondedAt: new Date() },
        });
      });
      await this.createAudit(id, 'declined', actor);
      return this.findOne(id);
    }

    if (!workOrder.declinedPersonnelIds.includes(actor.personnelId)) {
      workOrder.declinedPersonnelIds.push(actor.personnelId);
      workOrder.updatedAt = new Date().toISOString();
      this.appendAudit(workOrder, 'declined', actor);
      const candidate = workOrder.candidates.find(
        (entry) => entry.personnelId === actor.personnelId,
      );
      if (candidate?.status === 'pending') {
        candidate.status = 'declined';
        candidate.respondedAt = workOrder.updatedAt;
      }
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

    const workOrder = await this.findOne(id, actor);
    this.assertCreatorOrHigherAuthority(workOrder, actor, 'edit');
    this.validateSchedule(
      input.plannedStartAt === null
        ? undefined
        : (input.plannedStartAt ?? workOrder.plannedStartAt),
      input.targetCompletionAt === null
        ? undefined
        : (input.targetCompletionAt ?? workOrder.targetCompletionAt),
    );
    const activePersonnelIds = this.activeAssignments(workOrder).map(
      ({ personnelId }) => personnelId,
    );
    const previousRequiredPersonnelCount = workOrder.requiredPersonnelCount;
    const nextRequiredPersonnelCount =
      input.requiredPersonnelCount ?? workOrder.requiredPersonnelCount;
    if (nextRequiredPersonnelCount < activePersonnelIds.length) {
      throw new ConflictException(
        'Required personnel count cannot be lower than the active team size.',
      );
    }
    if (
      input.checklistItems !== undefined &&
      this.activeAssignments(workOrder).length
    ) {
      throw new ConflictException(
        'The checklist cannot be replaced after personnel have joined.',
      );
    }
    if (input.checklistItems !== undefined) {
      this.validateChecklistItems(input.checklistItems);
    }
    const changes: NonNullable<WorkOrderAuditEntry['changes']> = {};
    const editableFields: Array<keyof UpdateWorkOrderInput> = [
      'code',
      'title',
      'description',
      'operator',
      'workType',
      'region',
      'province',
      'siteId',
      'mapPinCode',
      'address',
      'latitude',
      'longitude',
      'requiredPersonnelCount',
      'vehicleRequired',
      'plannedStartAt',
      'targetCompletionAt',
      'priority',
      'customerApprovalRequired',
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

    if (input.candidatePersonnelIds !== undefined) {
      const nextIds = this.uniqueIds(input.candidatePersonnelIds);
      if (nextIds.length < nextRequiredPersonnelCount) {
        throw new BadRequestException(
          'Candidate personnel count cannot be lower than the required team size.',
        );
      }
      const removedActivePersonnelIds = activePersonnelIds.filter(
        (personnelId) => !nextIds.includes(personnelId),
      );
      if (removedActivePersonnelIds.length) {
        throw new ConflictException(
          'Active personnel must remain selected. Use the handover or withdrawal flow before removing them.',
        );
      }
      changes.candidatePersonnelIds = {
        previous: workOrder.candidates.map(
          (candidate) => candidate.personnelId,
        ),
        next: nextIds,
      };
    }
    if (input.eligibleVehicleIds !== undefined) {
      const nextIds = this.uniqueIds(input.eligibleVehicleIds);
      const removedActiveVehicleIds = workOrder.activeVehicleIds.filter(
        (vehicleId) => !nextIds.includes(vehicleId),
      );
      if (removedActiveVehicleIds.length) {
        throw new ConflictException(
          'The active vehicle must remain selected. Release or force-release it before removing it from the eligible list.',
        );
      }
      const nextVehicleRequired =
        input.vehicleRequired ?? workOrder.vehicleRequired;
      if (nextVehicleRequired && !nextIds.length) {
        throw new BadRequestException(
          'Vehicle-required work orders need at least one eligible vehicle.',
        );
      }
      changes.eligibleVehicleIds = {
        previous: workOrder.eligibleVehicleIds,
        next: nextIds,
      };
    }
    const finalCandidatePersonnelIds =
      input.candidatePersonnelIds === undefined
        ? workOrder.candidates
            .filter(
              ({ status }) => status !== 'cancelled' && status !== 'declined',
            )
            .map(({ personnelId }) => personnelId)
        : this.uniqueIds(input.candidatePersonnelIds);
    const finalEligibleVehicleIds =
      input.eligibleVehicleIds === undefined
        ? workOrder.eligibleVehicleIds
        : this.uniqueIds(input.eligibleVehicleIds);
    const finalVehicleRequired =
      input.vehicleRequired ?? workOrder.vehicleRequired;
    if (finalVehicleRequired && !finalEligibleVehicleIds.length) {
      throw new BadRequestException(
        'Vehicle-required work orders need at least one eligible vehicle.',
      );
    }
    if (
      finalCandidatePersonnelIds.length > 0 &&
      finalCandidatePersonnelIds.length < nextRequiredPersonnelCount
    ) {
      throw new BadRequestException(
        'Candidate personnel count cannot be lower than the required team size.',
      );
    }
    const automaticQualificationCodes = new Set<string>(
      Object.values(AUTOMATIC_QUALIFICATIONS).map(({ code }) => code),
    );
    const qualificationRequirementsChanged =
      input.qualificationRequirements !== undefined ||
      input.workType !== undefined ||
      input.vehicleRequired !== undefined;
    const nextQualificationRequirements =
      this.normalizeQualificationRequirements(
        input.qualificationRequirements ??
          (workOrder.qualificationRequirements ?? []).filter(
            ({ code }) => !automaticQualificationCodes.has(code),
          ),
        input.workType ?? workOrder.workType,
        finalVehicleRequired,
      );
    if (qualificationRequirementsChanged) {
      this.validateOperationsInput(nextQualificationRequirements, []);
      await this.assertCandidateQualifications(
        finalCandidatePersonnelIds,
        nextQualificationRequirements,
      );
      changes.qualificationRequirements = {
        previous: workOrder.qualificationRequirements ?? [],
        next: nextQualificationRequirements,
      };
    }
    if (input.checklistItems !== undefined) {
      changes.checklistItems = {
        previous: workOrder.checklistItems.map((item) => item.title),
        next: input.checklistItems.map((item) => item.title.trim()),
      };
    }
    if (
      input.requiredPersonnelCount !== undefined &&
      input.requiredPersonnelCount !== previousRequiredPersonnelCount
    ) {
      const previousStatus = workOrder.status;
      if (activePersonnelIds.length === 0) {
        workOrder.status = 'pending';
      } else if (activePersonnelIds.length < nextRequiredPersonnelCount) {
        workOrder.status = 'staffing';
      } else if (workOrder.status === 'staffing') {
        workOrder.status = 'accepted';
      }
      if (previousStatus !== workOrder.status) {
        changes.status = { previous: previousStatus, next: workOrder.status };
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
      const candidatePersonnelIds =
        input.candidatePersonnelIds === undefined
          ? undefined
          : this.uniqueIds(input.candidatePersonnelIds);
      const eligibleVehicleIds =
        input.eligibleVehicleIds === undefined
          ? undefined
          : this.uniqueIds(input.eligibleVehicleIds);
      await this.assertCandidatePersonnelScope(
        candidatePersonnelIds ?? [],
        scope,
      );
      await this.assertEligibleVehicleScope(eligibleVehicleIds ?? [], scope);
      await this.prisma.rotaWorkOrder.update({
        where: { id },
        data: {
          code: workOrder.code,
          title: workOrder.title,
          description: workOrder.description,
          operator: workOrder.operator,
          workType: workOrder.workType,
          regionId: scope.regionId,
          provinceId: scope.provinceId,
          siteId: scope.siteId,
          mapPinCode: workOrder.mapPinCode,
          address: workOrder.address,
          latitude: workOrder.latitude,
          longitude: workOrder.longitude,
          requiredPersonnelCount: workOrder.requiredPersonnelCount,
          vehicleRequired: workOrder.vehicleRequired,
          plannedStartAt: workOrder.plannedStartAt
            ? new Date(workOrder.plannedStartAt)
            : null,
          targetCompletionAt: workOrder.targetCompletionAt
            ? new Date(workOrder.targetCompletionAt)
            : null,
          priority: workOrder.priority,
          customerApprovalRequired: workOrder.customerApprovalRequired ?? false,
          status: workOrder.status,
          requiresReapproval: workOrder.requiresReapproval,
          reapprovalRequestedAt: workOrder.reapprovalRequestedAt
            ? new Date(workOrder.reapprovalRequestedAt)
            : null,
          candidates: candidatePersonnelIds
            ? {
                deleteMany: {
                  personnelId: { notIn: candidatePersonnelIds },
                },
                upsert: candidatePersonnelIds.map((personnelId) => ({
                  where: {
                    workOrderId_personnelId: {
                      workOrderId: id,
                      personnelId,
                    },
                  },
                  update: activePersonnelIds.includes(personnelId)
                    ? { status: 'accepted' as const }
                    : { status: 'pending' as const, respondedAt: null },
                  create: {
                    personnelId,
                    assignedById: actor.id,
                    status: activePersonnelIds.includes(personnelId)
                      ? ('accepted' as const)
                      : ('pending' as const),
                  },
                })),
              }
            : undefined,
          eligibleVehicles: eligibleVehicleIds
            ? {
                deleteMany: {
                  vehicleId: { notIn: eligibleVehicleIds },
                },
                upsert: eligibleVehicleIds.map((vehicleId) => ({
                  where: {
                    workOrderId_vehicleId: {
                      workOrderId: id,
                      vehicleId,
                    },
                  },
                  update: {},
                  create: { vehicleId, addedById: actor.id },
                })),
              }
            : undefined,
          checklistItems: input.checklistItems
            ? {
                deleteMany: {},
                create: input.checklistItems.map((item, position) => ({
                  title: item.title.trim(),
                  description: item.description?.trim() || null,
                  position,
                  required: item.required ?? true,
                  evidenceRequired: item.evidenceRequired ?? false,
                  stage: item.stage ?? 'operational',
                })),
              }
            : undefined,
          qualificationRequirements: qualificationRequirementsChanged
            ? {
                deleteMany: {},
                create: nextQualificationRequirements.map((item) => ({
                  code: item.code,
                  title: item.title,
                  scope: item.scope,
                })),
              }
            : undefined,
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

    if (input.candidatePersonnelIds !== undefined) {
      const existingCandidates = new Map(
        workOrder.candidates.map((candidate) => [
          candidate.personnelId,
          candidate,
        ]),
      );
      workOrder.candidates = this.uniqueIds(input.candidatePersonnelIds).map(
        (personnelId) => {
          const existing = existingCandidates.get(personnelId);
          return {
            personnelId,
            personnelName: existing?.personnelName,
            status: activePersonnelIds.includes(personnelId)
              ? ('accepted' as const)
              : ('pending' as const),
            createdAt: existing?.createdAt ?? now,
            respondedAt: activePersonnelIds.includes(personnelId)
              ? (existing?.respondedAt ?? now)
              : undefined,
          };
        },
      );
    }
    if (input.eligibleVehicleIds !== undefined) {
      workOrder.eligibleVehicleIds = this.uniqueIds(input.eligibleVehicleIds);
    }
    if (input.checklistItems !== undefined) {
      workOrder.checklistItems = input.checklistItems.map((item, position) => ({
        id: `checklist_${workOrder.id}_${position}`,
        title: item.title.trim(),
        description: item.description?.trim() || undefined,
        position,
        required: item.required ?? true,
        evidenceRequired: item.evidenceRequired ?? false,
        stage: item.stage ?? 'operational',
      }));
    }
    if (qualificationRequirementsChanged) {
      workOrder.qualificationRequirements = nextQualificationRequirements;
    }
    this.refreshSla(workOrder);
    this.appendAudit(workOrder, 'updated', actor, changes);
    return this.refreshSla(workOrder);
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
                id: {
                  in: activeAssignments.map(({ personnelId }) => personnelId),
                },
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
      if ((input.reason?.trim().length ?? 0) > 1000)
        throw new BadRequestException(
          'Cancellation reason cannot exceed 1000 characters.',
        );
    }
    if (input.status === 'completed') {
      if (workOrder.customerApprovalRequired && !workOrder.customerApprovalAt) {
        throw new ConflictException(
          'Customer approval evidence is required before closing this work order.',
        );
      }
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
                id: {
                  in: activeAssignments.map(({ personnelId }) => personnelId),
                },
              },
              data: { availabilityStatus: 'available' },
            });
          }
          if (input.status === 'paused') {
            await transaction.rotaWorkOrderCandidate.updateMany({
              where: {
                workOrderId: id,
                status: { in: ['accepted', 'expired'] },
              },
              data: { status: 'pending', respondedAt: null },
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
            ...(input.status === 'cancelled'
              ? {
                  delayCategory: input.category?.trim() || 'cancelled',
                  delayReason: input.reason?.trim() || null,
                }
              : {}),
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
      if (input.status === 'paused') {
        workOrder.candidates.forEach((candidate) => {
          if (['accepted', 'expired'].includes(candidate.status)) {
            candidate.status = 'pending';
            candidate.respondedAt = undefined;
          }
        });
      }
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
    if (input.status === 'cancelled') {
      workOrder.delayCategory = input.category?.trim() || 'cancelled';
      workOrder.delayReason = input.reason?.trim() || undefined;
    }
    workOrder.updatedAt = now;
    this.appendAudit(workOrder, 'status_changed', actor, {
      status: { previous: previousStatus, next: input.status },
    });
    return this.refreshSla(workOrder);
  }

  async updateChecklistItem(
    id: string,
    itemId: string,
    input: UpdateWorkOrderChecklistItemInput,
    actor: AuthenticatedUser,
  ): Promise<WorkOrder> {
    if (actor.role !== 'personnel' || !actor.personnelId) {
      throw new ForbiddenException(
        'Only active work-order personnel can update the checklist.',
      );
    }
    if (typeof input.completed !== 'boolean') {
      throw new BadRequestException('completed must be a boolean.');
    }
    const workOrder = await this.findOne(id, actor);
    if (!this.isActiveAssignee(workOrder, actor.personnelId)) {
      throw new ForbiddenException(
        'Personnel can only update the checklist of their active work order.',
      );
    }
    if (!['accepted', 'en_route', 'on_site'].includes(workOrder.status)) {
      throw new ConflictException(
        'The checklist cannot be changed in the current work-order status.',
      );
    }
    const item = workOrder.checklistItems.find(
      (checklistItem) => checklistItem.id === itemId,
    );
    if (!item) throw new NotFoundException('Checklist item was not found.');
    const evidenceNote = input.evidenceNote?.trim();
    if (
      input.completed &&
      item.evidenceRequired &&
      !evidenceNote &&
      !item.evidenceFileName
    ) {
      throw new BadRequestException(
        'An evidence note or file is required to complete this checklist item.',
      );
    }
    const now = new Date();
    if (this.prisma?.enabled) {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.rotaWorkOrderChecklistItem.update({
          where: { id: itemId },
          data: input.completed
            ? {
                completedAt: now,
                completedById: actor.id,
                evidenceNote: evidenceNote || null,
              }
            : {
                completedAt: null,
                completedById: null,
                evidenceNote: null,
              },
        });
        await transaction.rotaWorkOrderAudit.create({
          data: {
            workOrderId: id,
            action: 'checklist_updated',
            actorId: await this.resolveAuditActorId(actor.id),
            actorRole: actor.role,
            changes: {
              checklistItem: {
                previous: Boolean(item.completedAt),
                next: input.completed,
              },
              checklistTitle: { previous: item.title, next: item.title },
            },
          },
        });
      });
      return this.findOne(id, actor);
    }

    item.completedAt = input.completed ? now.toISOString() : undefined;
    item.completedById = input.completed ? actor.id : undefined;
    item.completedByName = input.completed ? actor.email : undefined;
    item.evidenceNote = input.completed ? evidenceNote : undefined;
    workOrder.updatedAt = now.toISOString();
    this.appendAudit(workOrder, 'checklist_updated', actor, {
      checklistItem: {
        previous: !input.completed,
        next: input.completed,
      },
    });
    return workOrder;
  }

  async uploadChecklistEvidence(
    id: string,
    itemId: string,
    file: UploadedChecklistEvidenceFile | undefined,
    actor: AuthenticatedUser,
  ): Promise<WorkOrder> {
    if (actor.role !== 'personnel' || !actor.personnelId) {
      throw new ForbiddenException(
        'Only active work-order personnel can upload checklist evidence.',
      );
    }
    if (!file?.buffer?.length) {
      throw new BadRequestException('An evidence file is required.');
    }
    if (
      file.size > MAX_CHECKLIST_EVIDENCE_BYTES ||
      file.buffer.length > MAX_CHECKLIST_EVIDENCE_BYTES
    ) {
      throw new BadRequestException('Evidence files cannot exceed 10 MB.');
    }
    if (!CHECKLIST_EVIDENCE_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Evidence files must be JPEG, PNG, WebP, PDF or plain text.',
      );
    }
    const workOrder = await this.findOne(id, actor);
    if (!this.isActiveAssignee(workOrder, actor.personnelId)) {
      throw new ForbiddenException(
        'Personnel can only upload evidence for their active work order.',
      );
    }
    if (!['accepted', 'en_route', 'on_site'].includes(workOrder.status)) {
      throw new ConflictException(
        'Checklist evidence cannot be changed in the current work-order status.',
      );
    }
    const item = workOrder.checklistItems.find(
      (checklistItem) => checklistItem.id === itemId,
    );
    if (!item) throw new NotFoundException('Checklist item was not found.');
    const fileName = file.originalname.trim().slice(0, 255) || 'evidence-file';
    const now = new Date();

    if (this.prisma?.enabled) {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.rotaWorkOrderChecklistItem.update({
          where: { id: itemId },
          data: {
            evidenceFileName: fileName,
            evidenceMimeType: file.mimetype,
            evidenceFileSize: file.buffer.length,
            evidenceData: Uint8Array.from(file.buffer),
            evidenceUploadedAt: now,
            evidenceUploadedById: actor.id,
          },
        });
        await transaction.rotaWorkOrderAudit.create({
          data: {
            workOrderId: id,
            action: 'checklist_updated',
            actorId: await this.resolveAuditActorId(actor.id),
            actorRole: actor.role,
            changes: {
              evidenceFile: {
                previous: item.evidenceFileName ?? null,
                next: fileName,
              },
            },
          },
        });
      });
      return this.findOne(id, actor);
    }

    this.checklistEvidence.set(itemId, {
      fileName,
      mimeType: file.mimetype,
      data: Buffer.from(file.buffer),
    });
    item.evidenceFileName = fileName;
    item.evidenceMimeType = file.mimetype;
    item.evidenceFileSize = file.buffer.length;
    item.evidenceUploadedAt = now.toISOString();
    item.evidenceUploadedById = actor.id;
    workOrder.updatedAt = now.toISOString();
    this.appendAudit(workOrder, 'checklist_updated', actor, {
      evidenceFile: { previous: null, next: fileName },
    });
    return workOrder;
  }

  async downloadChecklistEvidence(
    id: string,
    itemId: string,
    actor: AuthenticatedUser,
  ): Promise<ChecklistEvidenceDownload> {
    const workOrder = await this.findOne(id, actor);
    if (!workOrder.checklistItems.some((item) => item.id === itemId)) {
      throw new NotFoundException('Checklist item was not found.');
    }
    if (this.prisma?.enabled) {
      const evidence = await this.prisma.rotaWorkOrderChecklistItem.findUnique({
        where: { id: itemId },
        select: {
          evidenceFileName: true,
          evidenceMimeType: true,
          evidenceData: true,
        },
      });
      if (
        !evidence?.evidenceFileName ||
        !evidence.evidenceMimeType ||
        !evidence.evidenceData
      ) {
        throw new NotFoundException('Checklist evidence was not found.');
      }
      return {
        fileName: evidence.evidenceFileName,
        mimeType: evidence.evidenceMimeType,
        data: Buffer.from(evidence.evidenceData),
      };
    }
    const evidence = this.checklistEvidence.get(itemId);
    if (!evidence) {
      throw new NotFoundException('Checklist evidence was not found.');
    }
    return evidence;
  }

  private async updatePersonnelProgress(
    workOrder: WorkOrder,
    nextStatus: WorkOrderStatus,
    actor: AuthenticatedUser,
  ): Promise<WorkOrder> {
    if (!workOrder.staffingComplete || workOrder.status === 'staffing') {
      throw new ConflictException(
        'Field progress is locked until the required team is complete.',
      );
    }
    if (!ALLOWED_TRANSITIONS[workOrder.status].includes(nextStatus)) {
      throw new ConflictException(
        'The requested shared work-order transition is not allowed.',
      );
    }
    if (
      nextStatus === 'completed_pending_approval' &&
      workOrder.checklistItems.some(
        (item) => item.required && !item.completedAt,
      )
    ) {
      throw new ConflictException(
        'All required checklist items must be completed before reporting completion.',
      );
    }
    if (
      nextStatus === 'completed_pending_approval' &&
      !workOrder.artifacts?.some(
        (artifact) => artifact.kind === 'completion_report',
      )
    ) {
      throw new ConflictException(
        'A completion file must be uploaded before reporting completion.',
      );
    }
    if (
      nextStatus === 'completed_pending_approval' &&
      workOrder.customerApprovalRequired &&
      !workOrder.artifacts?.some((artifact) =>
        ['customer_signature', 'customer_approval_photo'].includes(
          artifact.kind,
        ),
      )
    ) {
      throw new ConflictException(
        'Customer approval evidence must be uploaded before reporting completion.',
      );
    }
    if (
      nextStatus === 'on_site' &&
      workOrder.checklistItems.some(
        (item) =>
          item.stage === 'pre_start_safety' &&
          item.required &&
          !item.completedAt,
      )
    ) {
      throw new ConflictException(
        'All required pre-start safety checks must be completed before entering the site.',
      );
    }

    const previousWorkStatus = workOrder.status;
    const now = new Date();
    const billableSeconds =
      nextStatus === 'completed_pending_approval' && workOrder.onSiteAt
        ? Math.max(
            0,
            Math.floor(
              (now.getTime() - new Date(workOrder.onSiteAt).getTime()) / 1000,
            ),
          )
        : undefined;
    const progressTiming = {
      ...(nextStatus === 'en_route' ? { enRouteAt: now } : {}),
      ...(nextStatus === 'on_site' ? { onSiteAt: now } : {}),
      ...(nextStatus === 'completed_pending_approval'
        ? { completionReportedAt: now, billableSeconds }
        : {}),
    };

    if (this.prisma?.enabled) {
      await this.prisma.$transaction(async (transaction) => {
        const updated = await transaction.rotaWorkOrder.updateMany({
          where: { id: workOrder.id, status: previousWorkStatus },
          data: {
            status: nextStatus,
            ...progressTiming,
            ...(nextStatus === 'on_site'
              ? {
                  safetyApprovedAt: now,
                  safetyApprovedById: await this.resolveAuditActorId(actor.id),
                }
              : {}),
          },
        });
        if (updated.count !== 1)
          throw new ConflictException(
            'Work-order progress changed concurrently. Refresh and try again.',
          );

        // Keep assignment timing synchronized during the compatibility window.
        await transaction.rotaWorkOrderAssignment.updateMany({
          where: { workOrderId: workOrder.id, releasedAt: null },
          data: {
            progressStatus: nextStatus as
              | 'accepted'
              | 'en_route'
              | 'on_site'
              | 'completed_pending_approval',
            progressUpdatedAt: now,
            ...progressTiming,
            ...(nextStatus === 'completed_pending_approval'
              ? {
                  releasedAt: now,
                  releaseReason: 'completion_reported',
                }
              : {}),
          },
        });
        if (nextStatus === 'completed_pending_approval') {
          const personnelIds = workOrder.activePersonnelIds;
          if (personnelIds.length) {
            await transaction.rotaPersonnelProfile.updateMany({
              where: { id: { in: personnelIds } },
              data: { availabilityStatus: 'available' },
            });
          }
          const activeVehicleAssignments =
            await transaction.rotaVehicleAssignment.findMany({
              where: { workOrderId: workOrder.id, releasedAt: null },
              select: { vehicleId: true },
            });
          if (activeVehicleAssignments.length) {
            await transaction.rotaVehicleAssignment.updateMany({
              where: { workOrderId: workOrder.id, releasedAt: null },
              data: {
                releasedAt: now,
                releaseReason: 'completion_reported',
                releasedById: await this.resolveAuditActorId(actor.id),
                releasedByRole: actor.role,
              },
            });
            await transaction.rotaVehicle.updateMany({
              where: {
                id: {
                  in: activeVehicleAssignments.map(
                    ({ vehicleId }) => vehicleId,
                  ),
                },
              },
              data: { status: 'available' },
            });
          }
          await transaction.rotaWorkOrder.update({
            where: { id: workOrder.id },
            data: { currentPersonnelId: null },
          });
        }
        await transaction.rotaWorkOrderAudit.create({
          data: {
            workOrderId: workOrder.id,
            action: 'status_changed',
            actorId: await this.resolveAuditActorId(actor.id),
            actorRole: actor.role,
            changes: {
              status: { previous: previousWorkStatus, next: nextStatus },
            },
          },
        });
        await transaction.rotaIntegrationEvent.create({
          data: {
            workOrderId: workOrder.id,
            type: 'work_order_status_changed',
            payload: { previous: previousWorkStatus, next: nextStatus },
          },
        });
      });
      return this.findOne(workOrder.id, actor);
    }

    workOrder.status = nextStatus;
    if (nextStatus === 'en_route') workOrder.enRouteAt = now.toISOString();
    if (nextStatus === 'on_site') workOrder.onSiteAt = now.toISOString();
    if (nextStatus === 'on_site') {
      workOrder.safetyApprovedAt = now.toISOString();
      workOrder.safetyApprovedById = actor.id;
    }
    for (const assignment of this.activeAssignments(workOrder)) {
      assignment.progressStatus = nextStatus as
        'accepted' | 'en_route' | 'on_site' | 'completed_pending_approval';
      assignment.progressUpdatedAt = now.toISOString();
      if (nextStatus === 'en_route') assignment.enRouteAt = now.toISOString();
      if (nextStatus === 'on_site') assignment.onSiteAt = now.toISOString();
      if (nextStatus === 'completed_pending_approval') {
        assignment.completionReportedAt = now.toISOString();
        assignment.billableSeconds = billableSeconds;
        assignment.releasedAt = now.toISOString();
        assignment.releaseReason = 'completion_reported';
      }
    }

    if (nextStatus === 'completed_pending_approval') {
      workOrder.completionReportedAt = now.toISOString();
      workOrder.billableSeconds = billableSeconds;
      workOrder.currentPersonnelId = undefined;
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
    this.refreshStaffingFields(workOrder);
    workOrder.updatedAt = now.toISOString();
    this.appendAudit(workOrder, 'status_changed', actor, {
      status: { previous: previousWorkStatus, next: nextStatus },
    });
    return this.refreshSla(workOrder);
  }

  private async claimPersistedWorkOrder(
    id: string,
    input: ClaimWorkOrderInput,
  ): Promise<WorkOrder> {
    if (!this.prisma) throw new Error('Database is unavailable.');
    const personnelId = await this.resolvePersonnelId(input.personnelId, true);
    const claimedVehicleId = input.vehicleId?.trim();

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
              candidates: true,
              eligibleVehicles: true,
              qualificationRequirements: true,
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
          const candidate = workOrder.candidates.find(
            (entry) => entry.personnelId === personnelId,
          );
          if (workOrder.candidates.length && candidate?.status !== 'pending') {
            throw new ForbiddenException(
              'This work order is not pending in the personnel candidate list.',
            );
          }
          if (
            workOrder.assignments.length >= workOrder.requiredPersonnelCount
          ) {
            throw new ConflictException(
              'Work order personnel capacity is full.',
            );
          }
          if (
            workOrder.assignments.length + 1 >=
            workOrder.requiredPersonnelCount
          ) {
            await this.assertTeamQualifications(
              [
                ...workOrder.assignments.map(({ personnelId }) => personnelId),
                personnelId,
              ],
              workOrder.qualificationRequirements,
            );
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
            claimedVehicleId &&
            !workOrder.eligibleVehicles.some(
              (eligible) => eligible.vehicleId === claimedVehicleId,
            )
          ) {
            throw new ForbiddenException(
              'The selected vehicle is not eligible for this work order.',
            );
          }
          if (
            existingWorkVehicle &&
            claimedVehicleId &&
            existingWorkVehicle.vehicleId !== claimedVehicleId
          ) {
            throw new ConflictException(
              'A work order can have only one active vehicle.',
            );
          }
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
          if (candidate) {
            await transaction.rotaWorkOrderCandidate.update({
              where: { id: candidate.id },
              data: { status: 'accepted', respondedAt: new Date() },
            });
          }
          if (staffingComplete) {
            await transaction.rotaWorkOrderCandidate.updateMany({
              where: { workOrderId: id, status: 'pending' },
              data: { status: 'expired', respondedAt: new Date() },
            });
          }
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
        regionId_name: {
          regionId: region.id,
          name: provinceName,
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
      priority: record.priority,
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
      plannedStartAt: record.plannedStartAt?.toISOString(),
      targetCompletionAt: record.targetCompletionAt?.toISOString(),
      ...this.calculateSla(
        record.plannedStartAt?.toISOString(),
        record.targetCompletionAt?.toISOString(),
        record.status,
        record.completionReportedAt?.toISOString(),
      ),
      enRouteAt: record.enRouteAt?.toISOString(),
      onSiteAt: record.onSiteAt?.toISOString(),
      completionReportedAt: record.completionReportedAt?.toISOString(),
      billableSeconds: record.billableSeconds ?? undefined,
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
      activeVehicleId: record.vehicleAssignments[0]?.vehicleId,
      eligibleVehicleIds: record.eligibleVehicles.map(
        (eligibleVehicle) => eligibleVehicle.vehicleId,
      ),
      candidates: record.candidates.map((candidate) => ({
        personnelId: candidate.personnelId,
        personnelName: candidate.personnel.fullName,
        status: candidate.status,
        createdAt: candidate.createdAt.toISOString(),
        respondedAt: candidate.respondedAt?.toISOString(),
      })),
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
        completionReportedAt: assignment.completionReportedAt?.toISOString(),
        billableSeconds: assignment.billableSeconds ?? undefined,
        releasedAt: assignment.releasedAt?.toISOString(),
        releaseReason: assignment.releaseReason ?? undefined,
      })),
      checklistItems: record.checklistItems.map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description ?? undefined,
        position: item.position,
        required: item.required,
        evidenceRequired: item.evidenceRequired,
        stage: item.stage,
        evidenceNote: item.evidenceNote ?? undefined,
        evidenceFileName: item.evidenceFileName ?? undefined,
        evidenceMimeType: item.evidenceMimeType ?? undefined,
        evidenceFileSize: item.evidenceFileSize ?? undefined,
        evidenceUploadedAt: item.evidenceUploadedAt?.toISOString(),
        evidenceUploadedById: item.evidenceUploadedById ?? undefined,
        completedAt: item.completedAt?.toISOString(),
        completedById: item.completedById ?? undefined,
        completedByName: item.completedBy?.username,
      })),
      qualificationRequirements: record.qualificationRequirements.map(
        ({ code, title, scope }) => ({ code, title, scope }),
      ),
      materials: record.materials.map((material) => ({
        id: material.id,
        name: material.name,
        unit: material.unit,
        plannedAmount: material.plannedAmount.toNumber(),
        usedAmount: material.usedAmount.toNumber(),
        shortageNote: material.shortageNote ?? undefined,
      })),
      artifacts: record.artifacts.map((artifact) => ({
        id: artifact.id,
        kind: artifact.kind,
        title: artifact.title,
        note: artifact.note ?? undefined,
        fileName: artifact.fileName,
        mimeType: artifact.mimeType,
        fileSize: artifact.fileSize,
        uploadedById: artifact.uploadedById,
        uploadedByName: artifact.uploadedBy.username,
        createdAt: artifact.createdAt.toISOString(),
      })),
      handovers: record.handovers.map((handover) => ({
        id: handover.id,
        fromPersonnelId: handover.fromPersonnelId,
        fromPersonnelName: handover.fromPersonnel.fullName,
        toPersonnelId: handover.toPersonnelId,
        toPersonnelName: handover.toPersonnel.fullName,
        reason: handover.reason,
        status: handover.status,
        createdAt: handover.createdAt.toISOString(),
        resolvedAt: handover.resolvedAt?.toISOString(),
      })),
      dependencyIds: record.dependencies.map(
        (dependency) => dependency.dependsOnWorkOrderId,
      ),
      blockedByDependency: record.dependencies.some(
        (dependency) => dependency.dependsOnWorkOrder.status !== 'completed',
      ),
      templateId: record.templateId ?? undefined,
      safetyApprovedAt: record.safetyApprovedAt?.toISOString(),
      safetyApprovedById: record.safetyApprovedById ?? undefined,
      customerApprovalName: record.customerApprovalName ?? undefined,
      customerApprovalAt: record.customerApprovalAt?.toISOString(),
      customerApprovalRequired: record.customerApprovalRequired,
      delayCategory: record.delayCategory ?? undefined,
      delayReason: record.delayReason ?? undefined,
      postponedUntil: record.postponedUntil?.toISOString(),
      escalationLevel: record.escalationLevel ?? undefined,
      escalationReason: record.escalationReason ?? undefined,
      escalatedAt: record.escalatedAt?.toISOString(),
      requiresReapproval: record.requiresReapproval,
      reapprovalRequestedAt: record.reapprovalRequestedAt?.toISOString(),
      auditTrail: record.audits.map((audit) => ({
        id: audit.id,
        action: audit.action,
        actorId: audit.actorId ?? 'system',
        actorName: audit.actor?.username,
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
    if (actor.role === 'superadmin') return;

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
      const isCandidate = workOrder.candidates.some(
        (candidate) =>
          candidate.personnelId === actor.personnelId &&
          ['pending', 'accepted'].includes(candidate.status),
      );
      const isLegacyUnassignedWork = workOrder.candidates.length === 0;
      return (
        (['pending', 'staffing', 'paused'].includes(workOrder.status) &&
          !workOrder.declinedPersonnelIds.includes(actor.personnelId ?? '') &&
          (isCandidate || isLegacyUnassignedWork) &&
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

  private uniqueIds(values?: string[]): string[] {
    if (!values) return [];
    if (!Array.isArray(values)) {
      throw new BadRequestException('Identifier lists must be arrays.');
    }
    return [
      ...new Set(values.map((value) => value?.trim()).filter(Boolean)),
    ] as string[];
  }

  private async assertCandidatePersonnelScope(
    personnelIds: string[],
    scope: { regionId: string; provinceId: string; siteId: string },
  ): Promise<void> {
    if (!this.prisma || !personnelIds.length) return;
    const profiles = await this.prisma.rotaPersonnelProfile.findMany({
      where: { id: { in: personnelIds } },
      include: {
        user: { select: { email: true, role: true } },
        region: { select: { name: true } },
        province: { select: { name: true } },
      },
    });
    if (profiles.length !== personnelIds.length) {
      throw new BadRequestException(
        'One or more candidate personnel were not found.',
      );
    }
    const workScope = await this.prisma.rotaSite.findUniqueOrThrow({
      where: { id: scope.siteId },
      include: { region: true, province: true },
    });
    const invalid = profiles.find(
      (profile) =>
        profile.user.role !== 'user' ||
        !canAccessGeographicScope(
          {
            id: profile.userId,
            email: profile.user.email,
            role: 'personnel',
            personnelId: profile.id,
            region: profile.region.name,
            province: profile.province?.name,
            siteId: profile.siteId ?? undefined,
            globalScope: profile.isGlobalScope,
          },
          workScope.region.name,
          workScope.province.name,
          workScope.id,
        ),
    );
    if (invalid) {
      throw new ForbiddenException(
        'Candidate personnel must be a worker who can access the work-order scope.',
      );
    }
  }

  private async assertEligibleVehicleScope(
    vehicleIds: string[],
    scope: { regionId: string; provinceId: string; siteId: string },
  ): Promise<void> {
    if (!this.prisma || !vehicleIds.length) return;
    const vehicles = await this.prisma.rotaVehicle.findMany({
      where: { id: { in: vehicleIds } },
      select: { id: true, regionId: true, provinceId: true, siteId: true },
    });
    if (vehicles.length !== vehicleIds.length) {
      throw new BadRequestException(
        'One or more eligible vehicles were not found.',
      );
    }
    if (
      vehicles.some(
        (vehicle) =>
          vehicle.regionId !== scope.regionId ||
          (vehicle.provinceId !== null &&
            vehicle.provinceId !== scope.provinceId) ||
          (vehicle.siteId !== null && vehicle.siteId !== scope.siteId),
      )
    ) {
      throw new ForbiddenException(
        'Eligible vehicles must belong to the work-order scope.',
      );
    }
  }

  private async assertPersonnelQualifications(
    personnelId: string,
    requiredCodes: string[],
  ): Promise<void> {
    if (!this.prisma?.enabled || !requiredCodes.length) return;
    const now = new Date();
    const qualifications =
      await this.prisma.rotaPersonnelQualification.findMany({
        where: {
          personnelId,
          code: { in: requiredCodes },
          verifiedAt: { not: null },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { code: true },
      });
    const availableCodes = new Set(qualifications.map(({ code }) => code));
    const missing = requiredCodes.filter((code) => !availableCodes.has(code));
    if (missing.length) {
      throw new ForbiddenException(
        `Personnel is missing required qualifications: ${missing.join(', ')}.`,
      );
    }
  }

  async assertTeamQualifications(
    personnelIds: string[],
    requirements: NonNullable<WorkOrder['qualificationRequirements']>,
  ): Promise<void> {
    const teamRequirements = requirements.filter(
      ({ scope }) => scope === 'at_least_one',
    );
    if (!this.prisma?.enabled || !teamRequirements.length) return;
    const qualifications =
      await this.prisma.rotaPersonnelQualification.findMany({
        where: {
          personnelId: { in: personnelIds },
          code: { in: teamRequirements.map(({ code }) => code) },
          verifiedAt: { not: null },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { code: true },
      });
    const availableCodes = new Set(qualifications.map(({ code }) => code));
    const missing = teamRequirements
      .map(({ code }) => code)
      .filter((code) => !availableCodes.has(code));
    if (missing.length) {
      throw new ForbiddenException(
        `Team is missing required qualifications: ${missing.join(', ')}.`,
      );
    }
  }

  private async assertCandidateQualifications(
    personnelIds: string[],
    requirements: NonNullable<WorkOrder['qualificationRequirements']>,
  ): Promise<void> {
    if (!this.prisma?.enabled || !personnelIds.length || !requirements.length)
      return;
    const qualifications =
      await this.prisma.rotaPersonnelQualification.findMany({
        where: {
          personnelId: { in: personnelIds },
          code: { in: requirements.map(({ code }) => code) },
          verifiedAt: { not: null },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { personnelId: true, code: true },
      });
    const codesByPersonnel = new Map<string, Set<string>>();
    qualifications.forEach(({ personnelId, code }) => {
      const codes = codesByPersonnel.get(personnelId) ?? new Set<string>();
      codes.add(code);
      codesByPersonnel.set(personnelId, codes);
    });
    const everyMemberCodes = requirements
      .filter(({ scope }) => (scope ?? 'every_member') === 'every_member')
      .map(({ code }) => code);
    const invalidPersonnel = personnelIds.filter((personnelId) =>
      everyMemberCodes.some(
        (code) => !codesByPersonnel.get(personnelId)?.has(code),
      ),
    );
    if (invalidPersonnel.length) {
      throw new ForbiddenException(
        `Candidate personnel lack mandatory individual qualifications: ${invalidPersonnel.join(', ')}.`,
      );
    }
    const teamCodes = requirements
      .filter(({ scope }) => scope === 'at_least_one')
      .map(({ code }) => code);
    const uncovered = teamCodes.filter(
      (code) =>
        !personnelIds.some((personnelId) =>
          codesByPersonnel.get(personnelId)?.has(code),
        ),
    );
    if (uncovered.length) {
      throw new ForbiddenException(
        `Candidate team cannot cover required qualifications: ${uncovered.join(', ')}.`,
      );
    }
  }

  normalizeQualificationRequirements(
    requested: NonNullable<CreateWorkOrderInput['qualificationRequirements']>,
    workType: CreateWorkOrderInput['workType'],
    vehicleRequired: boolean,
  ): NonNullable<CreateWorkOrderInput['qualificationRequirements']> {
    const automatic: WorkOrderQualification[] = [
      AUTOMATIC_QUALIFICATIONS.safety,
    ];
    if (vehicleRequired) automatic.push(AUTOMATIC_QUALIFICATIONS.driver);
    const technical =
      workType === 'site_inspection'
        ? undefined
        : AUTOMATIC_QUALIFICATIONS[workType];
    if (technical) automatic.push(technical);
    const merged = new Map<string, WorkOrderQualification>();
    [...requested, ...automatic].forEach((item) => {
      const code = item.code.trim().toUpperCase();
      const existing = merged.get(code);
      merged.set(code, {
        code,
        title: item.title.trim(),
        scope:
          existing?.scope === 'every_member' || item.scope === 'every_member'
            ? 'every_member'
            : 'at_least_one',
      });
    });
    return [...merged.values()];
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
    if (
      input.priority !== undefined &&
      !WORK_ORDER_PRIORITIES.includes(input.priority)
    )
      throw new BadRequestException('Invalid work order priority.');
    if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude))
      throw new BadRequestException('Coordinates must be valid numbers.');
    const count = input.requiredPersonnelCount ?? 1;
    if (!Number.isInteger(count) || count < 1 || count > 20)
      throw new BadRequestException(
        'requiredPersonnelCount must be an integer between 1 and 20.',
      );
    this.validateChecklistItems(input.checklistItems ?? []);
    this.validateOperationsInput(
      input.qualificationRequirements ?? [],
      input.materials ?? [],
    );
    this.validateSchedule(input.plannedStartAt, input.targetCompletionAt);
  }

  private validateOperationsInput(
    qualifications: NonNullable<
      CreateWorkOrderInput['qualificationRequirements']
    >,
    materials: NonNullable<CreateWorkOrderInput['materials']>,
  ): void {
    if (qualifications.length > 20)
      throw new BadRequestException(
        'A work order can require at most 20 qualifications.',
      );
    const qualificationCodes = new Set<string>();
    qualifications.forEach((item, index) => {
      const code = this.assertNonEmpty(
        item.code,
        `qualificationRequirements[${index}].code`,
      ).toUpperCase();
      this.assertNonEmpty(
        item.title,
        `qualificationRequirements[${index}].title`,
      );
      if (!/^[A-Z0-9_-]{2,40}$/.test(code))
        throw new BadRequestException(
          `qualificationRequirements[${index}].code has an invalid format.`,
        );
      if (qualificationCodes.has(code))
        throw new BadRequestException('Qualification codes must be unique.');
      if (
        item.scope !== undefined &&
        !['every_member', 'at_least_one'].includes(item.scope)
      )
        throw new BadRequestException(
          `qualificationRequirements[${index}].scope is invalid.`,
        );
      qualificationCodes.add(code);
    });
    if (materials.length > 50)
      throw new BadRequestException(
        'A work order can contain at most 50 material lines.',
      );
    materials.forEach((item, index) => {
      this.assertNonEmpty(item.name, `materials[${index}].name`);
      this.assertNonEmpty(item.unit, `materials[${index}].unit`);
      if (!Number.isFinite(item.plannedAmount) || item.plannedAmount <= 0)
        throw new BadRequestException(
          `materials[${index}].plannedAmount must be greater than zero.`,
        );
    });
  }

  private validateChecklistItems(
    items: NonNullable<CreateWorkOrderInput['checklistItems']>,
  ): void {
    if (items.length > 50) {
      throw new BadRequestException(
        'A work order can contain at most 50 checklist items.',
      );
    }
    items.forEach((item, index) => {
      const title = this.assertNonEmpty(
        item.title,
        `checklistItems[${index}].title`,
      );
      if (title.length > 160) {
        throw new BadRequestException(
          `checklistItems[${index}].title cannot exceed 160 characters.`,
        );
      }
      if ((item.description?.trim().length ?? 0) > 1000) {
        throw new BadRequestException(
          `checklistItems[${index}].description cannot exceed 1000 characters.`,
        );
      }
      if (item.required !== undefined && typeof item.required !== 'boolean') {
        throw new BadRequestException(
          `checklistItems[${index}].required must be a boolean.`,
        );
      }
      if (
        item.evidenceRequired !== undefined &&
        typeof item.evidenceRequired !== 'boolean'
      ) {
        throw new BadRequestException(
          `checklistItems[${index}].evidenceRequired must be a boolean.`,
        );
      }
      if (
        item.stage !== undefined &&
        !['operational', 'pre_start_safety', 'completion'].includes(item.stage)
      ) {
        throw new BadRequestException(
          `checklistItems[${index}].stage is invalid.`,
        );
      }
    });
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
      if (typeof value !== 'string')
        throw new BadRequestException(`${field} must be a string.`);
      return this.assertNonEmpty(value, field);
    }
    if (field === 'latitude' || field === 'longitude') {
      if (!Number.isFinite(value))
        throw new BadRequestException(`${field} must be a valid number.`);
      return value;
    }
    if (field === 'operator') {
      if (
        !WORK_ORDER_OPERATORS.includes(
          value as (typeof WORK_ORDER_OPERATORS)[number],
        )
      )
        throw new BadRequestException('Invalid operator.');
      return value;
    }
    if (field === 'workType') {
      if (
        !WORK_ORDER_TYPES.includes(value as (typeof WORK_ORDER_TYPES)[number])
      )
        throw new BadRequestException('Invalid work type.');
      return value;
    }
    if (field === 'requiredPersonnelCount') {
      if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 20)
        throw new BadRequestException(
          'requiredPersonnelCount must be an integer between 1 and 20.',
        );
      return value;
    }
    if (field === 'vehicleRequired' || field === 'customerApprovalRequired') {
      if (typeof value !== 'boolean')
        throw new BadRequestException(`${field} must be a boolean.`);
      return value;
    }
    if (field === 'plannedStartAt' || field === 'targetCompletionAt') {
      if (value === null || value === '') return undefined;
      if (typeof value !== 'string')
        throw new BadRequestException(`${field} must be a valid date.`);
      return this.parseDateTime(value, field).toISOString();
    }
    if (field === 'priority') {
      if (
        !WORK_ORDER_PRIORITIES.includes(
          value as (typeof WORK_ORDER_PRIORITIES)[number],
        )
      )
        throw new BadRequestException('Invalid work order priority.');
      return value;
    }
    return value;
  }

  private validateSchedule(
    plannedStartAt?: string,
    targetCompletionAt?: string,
  ): void {
    if (Boolean(plannedStartAt) !== Boolean(targetCompletionAt)) {
      throw new BadRequestException(
        'plannedStartAt and targetCompletionAt must be provided together.',
      );
    }
    if (!plannedStartAt || !targetCompletionAt) return;
    const planned = this.parseDateTime(plannedStartAt, 'plannedStartAt');
    const target = this.parseDateTime(targetCompletionAt, 'targetCompletionAt');
    if (target <= planned) {
      throw new BadRequestException(
        'targetCompletionAt must be later than plannedStartAt.',
      );
    }
  }

  private parseDateTime(value: string, field: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`${field} must be a valid date-time.`);
    }
    return date;
  }

  private calculateSla(
    plannedStartAt: string | undefined,
    targetCompletionAt: string | undefined,
    status: WorkOrderStatus,
    completionReportedAt?: string,
  ): Pick<WorkOrder, 'slaStatus' | 'minutesUntilDeadline'> {
    if (!plannedStartAt || !targetCompletionAt) {
      return { slaStatus: 'unscheduled' };
    }
    if (status === 'cancelled') return { slaStatus: 'cancelled' };

    const now = Date.now();
    const planned = new Date(plannedStartAt).getTime();
    const target = new Date(targetCompletionAt).getTime();
    const completion = completionReportedAt
      ? new Date(completionReportedAt).getTime()
      : undefined;
    const minutesUntilDeadline = Math.ceil((target - now) / 60_000);

    if (completion !== undefined || status === 'completed') {
      return {
        slaStatus:
          completion !== undefined && completion <= target ? 'met' : 'breached',
        minutesUntilDeadline,
      };
    }
    if (now > target) return { slaStatus: 'breached', minutesUntilDeadline };
    if (now > planned && (status === 'pending' || status === 'staffing')) {
      return { slaStatus: 'overdue', minutesUntilDeadline };
    }
    if (target - now <= 4 * 60 * 60 * 1000) {
      return { slaStatus: 'approaching', minutesUntilDeadline };
    }
    return { slaStatus: 'on_track', minutesUntilDeadline };
  }

  private refreshSla(workOrder: WorkOrder): WorkOrder {
    Object.assign(
      workOrder,
      this.calculateSla(
        workOrder.plannedStartAt,
        workOrder.targetCompletionAt,
        workOrder.status,
        workOrder.completionReportedAt,
      ),
    );
    return workOrder;
  }

  private assertNonEmpty(value: string, fieldName: string): string {
    if (!value?.trim())
      throw new BadRequestException(`${fieldName} is required.`);
    return value.trim();
  }
}
