import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import { canAccessGeographicScope } from '../auth/geographic-scope';
import { PrismaService } from '../database/prisma.service';
import type {
  CreateHandoverInput,
  CreateWorkOrderTemplateInput,
  EscalateWorkOrderInput,
  ResolveHandoverInput,
  UpdateMaterialUsageInput,
  UpdateWorkOrderOperationsInput,
  UploadedOperationFile,
  UpsertQualificationInput,
  ArtifactKind,
} from './work-order-operations.types';
import { ARTIFACT_KINDS } from './work-order-operations.types';
import { WorkOrdersService } from './work-orders.service';

const MANAGER_ROLES = new Set([
  'province_manager',
  'region_manager',
  'superadmin',
]);
const FILE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

@Injectable()
export class WorkOrderOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workOrders: WorkOrdersService,
  ) {}

  async updateOperations(
    workOrderId: string,
    input: UpdateWorkOrderOperationsInput,
    actor: AuthenticatedUser,
  ) {
    this.assertManager(actor);
    const workOrder = await this.workOrders.findOne(workOrderId, actor);
    const qualifications = input.qualificationRequirements
      ? this.workOrders.normalizeQualificationRequirements(
          input.qualificationRequirements.map((item) => ({
            code: this.required(item.code, 'qualification code').toUpperCase(),
            title: this.required(item.title, 'qualification title'),
            scope: item.scope ?? 'every_member',
          })),
          workOrder.workType,
          workOrder.vehicleRequired,
        )
      : undefined;
    const materials = input.materials?.map((item) => ({
      name: this.required(item.name, 'material name'),
      unit: this.required(item.unit, 'material unit'),
      plannedAmount: this.positiveNumber(
        item.plannedAmount,
        'planned material amount',
      ),
    }));
    const dependencyIds = input.dependencyIds
      ? [...new Set(input.dependencyIds.map((id) => id.trim()).filter(Boolean))]
      : undefined;
    if (dependencyIds?.includes(workOrderId))
      throw new BadRequestException('A work order cannot depend on itself.');
    if (dependencyIds?.length) {
      const dependencies = await this.prisma.rotaWorkOrder.findMany({
        where: { id: { in: dependencyIds } },
        include: { region: true, province: true, site: true },
      });
      if (dependencies.length !== dependencyIds.length)
        throw new BadRequestException(
          'One or more dependencies were not found.',
        );
      if (
        dependencies.some(
          (dependency) =>
            !canAccessGeographicScope(
              actor,
              dependency.region.name,
              dependency.province.name,
              dependency.site.id,
            ),
        )
      )
        throw new ForbiddenException(
          'A dependency is outside your geographic scope.',
        );
    }
    if (input.postponedUntil && Number.isNaN(Date.parse(input.postponedUntil)))
      throw new BadRequestException('postponedUntil must be a valid date.');

    this.requireDatabase();
    await this.prisma.$transaction(async (transaction) => {
      await transaction.rotaWorkOrder.update({
        where: { id: workOrderId },
        data: {
          delayCategory: input.delayCategory?.trim() || null,
          delayReason: input.delayReason?.trim() || null,
          postponedUntil: input.postponedUntil
            ? new Date(input.postponedUntil)
            : null,
          customerApprovalRequired: input.customerApprovalRequired ?? undefined,
          qualificationRequirements: qualifications
            ? {
                deleteMany: {},
                create: qualifications,
              }
            : undefined,
          materials: materials
            ? {
                deleteMany: {},
                create: materials,
              }
            : undefined,
          dependencies: dependencyIds
            ? {
                deleteMany: {},
                create: dependencyIds.map((dependsOnWorkOrderId) => ({
                  dependsOnWorkOrderId,
                })),
              }
            : undefined,
        },
      });
      await transaction.rotaWorkOrderAudit.create({
        data: {
          workOrderId,
          action: 'operations_updated',
          actorId: actor.id,
          actorRole: actor.role,
          changes: {
            delayCategory: {
              previous: workOrder.delayCategory ?? null,
              next: input.delayCategory ?? null,
            },
            postponedUntil: {
              previous: workOrder.postponedUntil ?? null,
              next: input.postponedUntil ?? null,
            },
            customerApprovalRequired: {
              previous: workOrder.customerApprovalRequired ?? false,
              next:
                input.customerApprovalRequired ??
                workOrder.customerApprovalRequired ??
                false,
            },
          },
        },
      });
    });
    return this.workOrders.findOne(workOrderId, actor);
  }

  async updateMaterialUsage(
    workOrderId: string,
    materialId: string,
    input: UpdateMaterialUsageInput,
    actor: AuthenticatedUser,
  ) {
    const workOrder = await this.workOrders.findOne(workOrderId, actor);
    this.assertActivePersonnelOrManager(workOrder.activePersonnelIds, actor);
    const usedAmount = this.nonNegativeNumber(input.usedAmount, 'usedAmount');
    const material = await this.prisma.rotaWorkOrderMaterial.findFirst({
      where: { id: materialId, workOrderId },
    });
    if (!material) throw new NotFoundException('Material line was not found.');
    await this.prisma.rotaWorkOrderMaterial.update({
      where: { id: materialId },
      data: {
        usedAmount,
        shortageNote: input.shortageNote?.trim() || null,
      },
    });
    return this.workOrders.findOne(workOrderId, actor);
  }

  async requestHandover(
    workOrderId: string,
    input: CreateHandoverInput,
    actor: AuthenticatedUser,
  ) {
    if (!actor.personnelId)
      throw new ForbiddenException('Only personnel can request a handover.');
    const workOrder = await this.workOrders.findOne(workOrderId, actor);
    if (!workOrder.activePersonnelIds.includes(actor.personnelId))
      throw new ForbiddenException(
        'Only active work-order personnel can request a handover.',
      );
    const toPersonnelId = this.required(
      input.toPersonnelId,
      'target personnel',
    );
    const reason = this.required(input.reason, 'handover reason');
    if (toPersonnelId === actor.personnelId)
      throw new BadRequestException(
        'A handover target must be another person.',
      );
    await this.assertHandoverTarget(
      workOrderId,
      toPersonnelId,
      actor.personnelId,
      workOrder,
    );
    const pending = await this.prisma.rotaWorkOrderHandover.findFirst({
      where: {
        workOrderId,
        fromPersonnelId: actor.personnelId,
        status: 'pending',
      },
    });
    if (pending)
      throw new ConflictException('A pending handover request already exists.');
    const handover = await this.prisma.rotaWorkOrderHandover.create({
      data: {
        workOrderId,
        fromPersonnelId: actor.personnelId,
        toPersonnelId,
        reason,
        requestedById: actor.id,
      },
    });
    await this.createAudit(workOrderId, 'handover_requested', actor, {
      handoverId: { previous: null, next: handover.id },
    });
    return this.workOrders.findOne(workOrderId, actor);
  }

  async resolveHandover(
    workOrderId: string,
    handoverId: string,
    input: ResolveHandoverInput,
    actor: AuthenticatedUser,
  ) {
    this.assertManager(actor);
    await this.workOrders.findOne(workOrderId, actor);
    const handover = await this.prisma.rotaWorkOrderHandover.findFirst({
      where: { id: handoverId, workOrderId },
    });
    if (!handover)
      throw new NotFoundException('Handover request was not found.');
    if (handover.status !== 'pending')
      throw new ConflictException('Handover request was already resolved.');
    if (input.approved)
      await this.assertHandoverTarget(
        workOrderId,
        handover.toPersonnelId,
        handover.fromPersonnelId,
      );

    await this.prisma.$transaction(async (transaction) => {
      const now = new Date();
      await transaction.rotaWorkOrderHandover.update({
        where: { id: handoverId },
        data: {
          status: input.approved ? 'accepted' : 'rejected',
          resolvedById: actor.id,
          resolvedAt: now,
        },
      });
      if (input.approved) {
        await transaction.rotaWorkOrderAssignment.updateMany({
          where: {
            workOrderId,
            personnelId: handover.fromPersonnelId,
            releasedAt: null,
          },
          data: { releasedAt: now, releaseReason: 'withdrawn' },
        });
        await transaction.rotaWorkOrderAssignment.create({
          data: {
            workOrderId,
            personnelId: handover.toPersonnelId,
            progressStatus: 'accepted',
          },
        });
        await transaction.rotaPersonnelProfile.update({
          where: { id: handover.fromPersonnelId },
          data: { availabilityStatus: 'available' },
        });
        await transaction.rotaPersonnelProfile.update({
          where: { id: handover.toPersonnelId },
          data: { availabilityStatus: 'busy' },
        });
        await transaction.rotaWorkOrder.update({
          where: { id: workOrderId },
          data: {
            currentPersonnelId:
              handover.fromPersonnelId ===
              (
                await transaction.rotaWorkOrder.findUnique({
                  where: { id: workOrderId },
                  select: { currentPersonnelId: true },
                })
              )?.currentPersonnelId
                ? handover.toPersonnelId
                : undefined,
          },
        });
      }
      await transaction.rotaWorkOrderAudit.create({
        data: {
          workOrderId,
          action: 'handover_resolved',
          actorId: actor.id,
          actorRole: actor.role,
          changes: {
            handoverId: {
              previous: 'pending',
              next: input.approved ? 'accepted' : 'rejected',
            },
          },
        },
      });
    });
    return this.workOrders.findOne(workOrderId, actor);
  }

  async escalate(
    workOrderId: string,
    input: EscalateWorkOrderInput,
    actor: AuthenticatedUser,
  ) {
    const workOrder = await this.workOrders.findOne(workOrderId, actor);
    this.assertActivePersonnelOrManager(workOrder.activePersonnelIds, actor);
    if (!['manager', 'critical'].includes(input.level))
      throw new BadRequestException('Invalid escalation level.');
    const reason = this.required(input.reason, 'escalation reason');
    await this.prisma.rotaWorkOrder.update({
      where: { id: workOrderId },
      data: {
        escalationLevel: input.level,
        escalationReason: reason,
        escalatedAt: new Date(),
      },
    });
    await this.createAudit(workOrderId, 'escalated', actor, {
      escalationLevel: {
        previous: workOrder.escalationLevel ?? null,
        next: input.level,
      },
    });
    return this.workOrders.findOne(workOrderId, actor);
  }

  async uploadArtifact(
    workOrderId: string,
    kind: ArtifactKind,
    title: string,
    note: string | undefined,
    approvalName: string | undefined,
    file: UploadedOperationFile | undefined,
    actor: AuthenticatedUser,
  ) {
    if (!ARTIFACT_KINDS.includes(kind))
      throw new BadRequestException('Invalid artifact kind.');
    if (!file) throw new BadRequestException('A file is required.');
    if (file.size > MAX_FILE_BYTES)
      throw new BadRequestException('Files cannot exceed 10 MB.');
    if (!FILE_MIME_TYPES.has(file.mimetype))
      throw new BadRequestException('Unsupported file type.');
    if (
      !['document', 'completion_report'].includes(kind) &&
      !file.mimetype.startsWith('image/')
    )
      throw new BadRequestException('This evidence type must be an image.');
    const workOrder = await this.workOrders.findOne(workOrderId, actor);
    this.assertActivePersonnelOrManager(workOrder.activePersonnelIds, actor);
    const artifact = await this.prisma.rotaWorkOrderArtifact.create({
      data: {
        workOrderId,
        kind,
        title: this.required(title, 'artifact title'),
        note: note?.trim() || null,
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        data: Uint8Array.from(file.buffer),
        uploadedById: actor.id,
      },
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
      },
    });
    if (['customer_signature', 'customer_approval_photo'].includes(kind)) {
      await this.prisma.rotaWorkOrder.update({
        where: { id: workOrderId },
        data: {
          customerApprovalName:
            approvalName?.trim() || workOrder.customerApprovalName || null,
          customerApprovalAt: new Date(),
        },
      });
    }
    return { ...artifact, note: artifact.note ?? undefined };
  }

  async downloadArtifact(
    workOrderId: string,
    artifactId: string,
    actor: AuthenticatedUser,
  ) {
    await this.workOrders.findOne(workOrderId, actor);
    const artifact = await this.prisma.rotaWorkOrderArtifact.findFirst({
      where: { id: artifactId, workOrderId },
      select: { fileName: true, mimeType: true, data: true },
    });
    if (!artifact)
      throw new NotFoundException('Work-order file was not found.');
    return {
      fileName: artifact.fileName,
      mimeType: artifact.mimeType,
      data: Buffer.from(artifact.data),
    };
  }

  async listQualifications(personnelId: string, actor: AuthenticatedUser) {
    const personnel = await this.assertPersonnelScope(personnelId, actor);
    if (actor.role === 'personnel' && actor.personnelId !== personnelId)
      throw new ForbiddenException(
        'Personnel can only view their own qualifications.',
      );
    return this.prisma.rotaPersonnelQualification.findMany({
      where: { personnelId: personnel.id },
      orderBy: { code: 'asc' },
    });
  }

  async upsertQualification(
    personnelId: string,
    input: UpsertQualificationInput,
    actor: AuthenticatedUser,
  ) {
    this.assertManager(actor);
    await this.assertPersonnelScope(personnelId, actor);
    const code = this.required(input.code, 'qualification code').toUpperCase();
    const title = this.required(input.title, 'qualification title');
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime()))
      throw new BadRequestException('expiresAt must be a valid date.');
    return this.prisma.rotaPersonnelQualification.upsert({
      where: { personnelId_code: { personnelId, code } },
      create: {
        personnelId,
        code,
        title,
        expiresAt,
        verifiedAt: input.verified === false ? null : new Date(),
        verifiedById: input.verified === false ? null : actor.id,
      },
      update: {
        title,
        expiresAt,
        verifiedAt: input.verified === false ? null : new Date(),
        verifiedById: input.verified === false ? null : actor.id,
      },
    });
  }

  listTemplates(actor: AuthenticatedUser) {
    this.assertManager(actor);
    return this.prisma.rotaWorkOrderTemplate.findMany({
      where: { createdById: actor.id },
      orderBy: { updatedAt: 'desc' },
    });
  }

  createTemplate(
    input: CreateWorkOrderTemplateInput,
    actor: AuthenticatedUser,
  ) {
    this.assertManager(actor);
    const config = input.config;
    if (!config || Array.isArray(config) || typeof config !== 'object')
      throw new BadRequestException('Template config must be an object.');
    return this.prisma.rotaWorkOrderTemplate.create({
      data: {
        name: this.required(input.name, 'template name'),
        description: input.description?.trim() || null,
        config: config as Prisma.InputJsonObject,
        createdById: actor.id,
      },
    });
  }

  async exportCsv(actor: AuthenticatedUser): Promise<string> {
    const workOrders = await this.workOrders.findAll(undefined, actor);
    const lines = [
      [
        'code',
        'title',
        'status',
        'priority',
        'region',
        'province',
        'address',
        'plannedStartAt',
        'targetCompletionAt',
        'delayCategory',
      ],
      ...workOrders.map((workOrder) => [
        workOrder.code,
        workOrder.title,
        workOrder.status,
        workOrder.priority,
        workOrder.region,
        workOrder.province,
        workOrder.address,
        workOrder.plannedStartAt ?? '',
        workOrder.targetCompletionAt ?? '',
        workOrder.delayCategory ?? '',
      ]),
    ];
    return lines.map((line) => line.map(this.csvCell).join(',')).join('\r\n');
  }

  private async assertHandoverTarget(
    workOrderId: string,
    personnelId: string,
    replacedPersonnelId: string,
    cachedWorkOrder?: Awaited<ReturnType<WorkOrdersService['findOne']>>,
  ): Promise<void> {
    const workOrder =
      cachedWorkOrder ?? (await this.workOrders.findOne(workOrderId));
    const target = await this.prisma.rotaPersonnelProfile.findUnique({
      where: { id: personnelId },
      include: {
        region: true,
        province: true,
        site: true,
        qualifications: true,
      },
    });
    if (!target) throw new NotFoundException('Target personnel was not found.');
    if (target.availabilityStatus !== 'available')
      throw new ConflictException('Target personnel is not available.');
    if (
      !target.isGlobalScope &&
      (target.region.name !== workOrder.region ||
        (target.province && target.province.name !== workOrder.province) ||
        (target.siteId && target.siteId !== workOrder.siteId))
    )
      throw new ForbiddenException(
        'Target personnel is outside the work-order scope.',
      );
    const now = Date.now();
    const validCodes = new Set(
      target.qualifications
        .filter(
          (item) =>
            item.verifiedAt &&
            (!item.expiresAt || item.expiresAt.getTime() > now),
        )
        .map((item) => item.code),
    );
    const missing = (workOrder.qualificationRequirements ?? [])
      .filter(({ scope }) => (scope ?? 'every_member') === 'every_member')
      .map(({ code }) => code)
      .filter((code) => !validCodes.has(code));
    if (missing.length)
      throw new ForbiddenException(
        `Target personnel is missing qualifications: ${missing.join(', ')}.`,
      );
    await this.workOrders.assertTeamQualifications(
      [
        ...workOrder.activePersonnelIds.filter(
          (activePersonnelId) => activePersonnelId !== replacedPersonnelId,
        ),
        personnelId,
      ],
      workOrder.qualificationRequirements ?? [],
    );
    const activeAssignment =
      await this.prisma.rotaWorkOrderAssignment.findFirst({
        where: { personnelId, releasedAt: null },
      });
    if (activeAssignment)
      throw new ConflictException(
        'Target personnel already has an active work order.',
      );
  }

  private async assertPersonnelScope(
    personnelId: string,
    actor: AuthenticatedUser,
  ) {
    const personnel = await this.prisma.rotaPersonnelProfile.findUnique({
      where: { id: personnelId },
      include: { region: true, province: true, site: true },
    });
    if (!personnel) throw new NotFoundException('Personnel was not found.');
    if (
      !canAccessGeographicScope(
        actor,
        personnel.region.name,
        personnel.province?.name ?? '',
        personnel.siteId ?? undefined,
      )
    )
      throw new ForbiddenException(
        'Personnel is outside your geographic scope.',
      );
    return personnel;
  }

  private assertActivePersonnelOrManager(
    activePersonnelIds: string[],
    actor: AuthenticatedUser,
  ): void {
    if (MANAGER_ROLES.has(actor.role)) return;
    if (!actor.personnelId || !activePersonnelIds.includes(actor.personnelId))
      throw new ForbiddenException(
        'Only active work-order personnel can perform this action.',
      );
  }

  private assertManager(actor: AuthenticatedUser): void {
    if (!MANAGER_ROLES.has(actor.role))
      throw new ForbiddenException(
        'This operation requires management authority.',
      );
  }

  private async createAudit(
    workOrderId: string,
    action: 'handover_requested' | 'handover_resolved' | 'escalated',
    actor: AuthenticatedUser,
    changes: Prisma.InputJsonObject,
  ): Promise<void> {
    await this.prisma.rotaWorkOrderAudit.create({
      data: {
        workOrderId,
        action,
        actorId: actor.id,
        actorRole: actor.role,
        changes,
      },
    });
  }

  private required(value: string | undefined, field: string): string {
    const normalized = value?.trim();
    if (!normalized) throw new BadRequestException(`${field} is required.`);
    return normalized;
  }

  private positiveNumber(value: number, field: string): number {
    if (!Number.isFinite(value) || value <= 0)
      throw new BadRequestException(`${field} must be greater than zero.`);
    return value;
  }

  private nonNegativeNumber(value: number, field: string): number {
    if (!Number.isFinite(value) || value < 0)
      throw new BadRequestException(`${field} cannot be negative.`);
    return value;
  }

  private requireDatabase(): void {
    if (!this.prisma.enabled)
      throw new ServiceUnavailableException(
        'Field operations require the persistent database.',
      );
  }

  private readonly csvCell = (value: unknown): string => {
    const text =
      value === null || value === undefined
        ? ''
        : typeof value === 'string'
          ? value
          : typeof value === 'number' ||
              typeof value === 'boolean' ||
              typeof value === 'bigint'
            ? value.toString()
            : value instanceof Date
              ? value.toISOString()
              : (JSON.stringify(value) ?? '');
    return `"${text.replace(/"/g, '""')}"`;
  };
}
