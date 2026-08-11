import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RotaChatClient, RotaChatClientError } from '@rota/rotachat-client';
import type {
  Prisma,
  RotaIntegrationEvent,
  RotaIntegrationEventStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class RotaChatIntegrationService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RotaChatIntegrationService.name);
  private readonly client: RotaChatClient | null;
  private timer?: NodeJS.Timeout;
  private processing = false;

  constructor(private readonly prisma: PrismaService) {
    const apiBaseUrl = process.env.ROTACHAT_API_URL?.trim();
    const botSecret = process.env.ROTACHAT_BOT_SECRET?.trim();
    this.client =
      apiBaseUrl && botSecret
        ? new RotaChatClient({
            apiBaseUrl,
            botSecret,
            webBaseUrl: process.env.ROTACHAT_WEB_URL?.trim() || undefined,
          })
        : null;
  }

  async onModuleInit(): Promise<void> {
    if (!this.prisma.enabled || !this.client) {
      this.logger.warn(
        'RotaChat integration worker is disabled because database or RotaChat variables are unavailable.',
      );
      return;
    }

    await this.prisma.rotaIntegrationEvent.updateMany({
      where: {
        status: 'processing',
        updatedAt: { lt: new Date(Date.now() - 5 * 60_000) },
      },
      data: { status: 'failed', availableAt: new Date() },
    });
    this.timer = setInterval(() => void this.processPendingEvents(), 5_000);
    this.timer.unref();
    void this.processPendingEvents();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async createEmbedUrl(workOrderId: string, userId: string) {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'RotaChat integration is not configured.',
      );
    }
    const workOrder = await this.prisma.rotaWorkOrder.findUnique({
      where: { id: workOrderId },
      select: { rotaChatGroupId: true },
    });
    if (!workOrder?.rotaChatGroupId) {
      throw new ConflictException('RotaChat group is still being prepared.');
    }
    return this.client.createEmbedUrl(workOrder.rotaChatGroupId, userId);
  }

  async findOutboxEvents(status?: string, limit = 50) {
    this.assertPersistenceEnabled();
    const allowedStatuses: RotaIntegrationEventStatus[] = [
      'pending',
      'processing',
      'completed',
      'failed',
    ];
    const normalizedStatus = status?.trim() || undefined;
    if (
      normalizedStatus &&
      !allowedStatuses.includes(normalizedStatus as RotaIntegrationEventStatus)
    ) {
      throw new BadRequestException('Unknown integration event status.');
    }
    const take = Math.min(
      100,
      Math.max(1, Number.isFinite(limit) ? limit : 50),
    );
    const [groupedCounts, events] = await Promise.all([
      this.prisma.rotaIntegrationEvent.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.rotaIntegrationEvent.findMany({
        where: normalizedStatus
          ? { status: normalizedStatus as RotaIntegrationEventStatus }
          : undefined,
        orderBy: { createdAt: 'desc' },
        take,
        select: {
          id: true,
          type: true,
          status: true,
          attempts: true,
          lastError: true,
          availableAt: true,
          processedAt: true,
          createdAt: true,
          updatedAt: true,
          workOrder: { select: { id: true, code: true, title: true } },
        },
      }),
    ]);
    const summary = {
      total: 0,
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0,
    };
    for (const row of groupedCounts) {
      summary[row.status] = row._count._all;
      summary.total += row._count._all;
    }
    return { summary, items: events };
  }

  async retryOutboxEvent(id: string) {
    this.assertPersistenceEnabled();
    const queued = await this.prisma.rotaIntegrationEvent.updateMany({
      where: { id, status: 'failed' },
      data: {
        status: 'pending',
        availableAt: new Date(),
        processedAt: null,
      },
    });
    if (queued.count !== 1) {
      const current = await this.prisma.rotaIntegrationEvent.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!current) throw new NotFoundException('Integration event not found.');
      throw new ConflictException(
        `Only failed integration events can be retried; current status is ${current.status}.`,
      );
    }
    const event = await this.prisma.rotaIntegrationEvent.findUniqueOrThrow({
      where: { id },
      select: {
        id: true,
        type: true,
        status: true,
        attempts: true,
        lastError: true,
        availableAt: true,
        workOrder: { select: { id: true, code: true, title: true } },
      },
    });
    void this.processPendingEvents();
    return event;
  }

  async processPendingEvents(): Promise<void> {
    if (this.processing || !this.client || !this.prisma.enabled) return;
    this.processing = true;
    try {
      const events = await this.prisma.rotaIntegrationEvent.findMany({
        where: {
          status: { in: ['pending', 'failed'] },
          availableAt: { lte: new Date() },
        },
        orderBy: { createdAt: 'asc' },
        take: 20,
      });
      for (const event of events) await this.processEvent(event);
    } finally {
      this.processing = false;
    }
  }

  private async processEvent(event: RotaIntegrationEvent): Promise<void> {
    if (!this.client) return;
    const earlierUnfinishedEvent = await this.prisma.rotaIntegrationEvent.count(
      {
        where: {
          workOrderId: event.workOrderId,
          status: { not: 'completed' },
          OR: [
            { createdAt: { lt: event.createdAt } },
            { createdAt: event.createdAt, id: { lt: event.id } },
          ],
        },
      },
    );
    if (earlierUnfinishedEvent > 0) return;

    const claimed = await this.prisma.rotaIntegrationEvent.updateMany({
      where: { id: event.id, status: { in: ['pending', 'failed'] } },
      data: { status: 'processing', attempts: { increment: 1 } },
    });
    if (claimed.count !== 1) return;

    try {
      await this.deliverEvent(event);
      await this.prisma.rotaIntegrationEvent.update({
        where: { id: event.id },
        data: {
          status: 'completed',
          processedAt: new Date(),
          lastError: null,
        },
      });
    } catch (error) {
      const delaySeconds = Math.min(300, 5 * 2 ** Math.min(event.attempts, 6));
      const message =
        error instanceof Error ? error.message.slice(0, 1_000) : String(error);
      await this.prisma.rotaIntegrationEvent.update({
        where: { id: event.id },
        data: {
          status: 'failed',
          lastError: message,
          availableAt: new Date(Date.now() + delaySeconds * 1_000),
        },
      });
      this.logger.warn(
        `RotaChat event ${event.id} will be retried: ${message}`,
      );
    }
  }

  private async deliverEvent(event: RotaIntegrationEvent) {
    switch (event.type) {
      case 'work_order_created':
        await this.synchronizeWorkOrderGroup(
          event,
          'active',
          'Is emri acildi ve personel kabulu bekleniyor.',
        );
        return;
      case 'work_order_claimed':
        await this.synchronizeClaim(event);
        return;
      case 'work_order_assignment_withdrawn':
        await this.synchronizeWithdrawal(event);
        return;
      case 'work_order_updated':
        await this.synchronizeUpdate(event);
        return;
      case 'work_order_reapproval_responded':
        await this.synchronizeReapproval(event);
        return;
      case 'work_order_status_changed':
        await this.synchronizeStatus(event);
        return;
    }
  }

  private async synchronizeWorkOrderGroup(
    event: RotaIntegrationEvent,
    requestedStatus: 'active' | 'archived',
    initialBotMessage?: string,
  ) {
    if (!this.client) throw new Error('RotaChat client is unavailable.');
    const workOrder = await this.prisma.rotaWorkOrder.findUnique({
      where: { id: event.workOrderId },
      include: {
        createdBy: true,
        site: true,
        assignments: {
          include: { personnel: { select: { userId: true } } },
          orderBy: { claimedAt: 'asc' },
        },
      },
    });
    if (!workOrder) throw new Error('Work order no longer exists.');

    let status = requestedStatus;
    let staleAfterArchive = false;
    if (workOrder.rotaChatGroupId && requestedStatus === 'active') {
      try {
        const current = await this.client.getGroup(workOrder.rotaChatGroupId);
        if (current.status === 'archived') {
          status = 'archived';
          staleAfterArchive = true;
        }
      } catch (error) {
        if (!(error instanceof RotaChatClientError && error.statusCode === 404))
          throw error;
      }
    }

    const managerIds = await this.findManagerIds(workOrder);
    const assignedUserIds = workOrder.assignments
      .filter(
        (assignment) =>
          status === 'archived' ||
          !assignment.releasedAt ||
          assignment.releaseReason === 'completion_reported',
      )
      .map((assignment) => assignment.personnel.userId);
    const participantIds = [...new Set([...managerIds, ...assignedUserIds])];
    const result = await this.client.syncWorkOrderGroup({
      workOrderId: workOrder.id,
      workOrderCode: workOrder.code,
      title: workOrder.title,
      participantIds,
      managerIds,
      description: `${workOrder.operator} / ${workOrder.site.name}`,
      status,
      initialBotMessage,
    });

    if (workOrder.rotaChatGroupId !== result.conversation.id) {
      await this.prisma.rotaWorkOrder.update({
        where: { id: workOrder.id },
        data: { rotaChatGroupId: result.conversation.id },
      });
    }

    return {
      canSendMessages:
        !staleAfterArchive && result.conversation.status === 'active',
      conversation: result.conversation,
    };
  }

  private async findManagerIds(workOrder: {
    createdById: string;
    provinceId: string;
    siteId: string;
    createdBy: { role: string };
  }) {
    const managerIds = [
      'province_manager',
      'region_manager',
      'superadmin',
      'admin',
    ].includes(workOrder.createdBy.role)
      ? [workOrder.createdById]
      : [];
    if (workOrder.createdBy.role === 'region_manager') {
      const provinceManagers = await this.prisma.rotaPersonnelProfile.findMany({
        where: {
          provinceId: workOrder.provinceId,
          user: { role: 'province_manager' },
        },
        select: { userId: true },
      });
      managerIds.push(...provinceManagers.map((manager) => manager.userId));
    }
    const fieldManagers = await this.prisma.rotaPersonnelProfile.findMany({
      where: {
        siteId: workOrder.siteId,
        user: { role: 'field_manager' },
      },
      select: { userId: true },
    });
    managerIds.push(...fieldManagers.map((manager) => manager.userId));
    return [...new Set(managerIds)];
  }

  private async synchronizeClaim(event: RotaIntegrationEvent) {
    if (!this.client) throw new Error('RotaChat client is unavailable.');
    const payload = this.asPayload(event.payload);
    const personnelId = this.requiredPayloadString(payload, 'personnelId');
    const vehicleId = this.optionalPayloadString(payload, 'vehicleId');
    const [synchronized, personnel, vehicle] = await Promise.all([
      this.synchronizeWorkOrderGroup(event, 'active'),
      this.prisma.rotaPersonnelProfile.findUnique({
        where: { id: personnelId },
        include: { user: true },
      }),
      vehicleId
        ? this.prisma.rotaVehicle.findUnique({
            where: { id: vehicleId },
            select: { plate: true },
          })
        : null,
    ]);
    if (!personnel) throw new Error('Claimed personnel no longer exists.');
    if (!synchronized.canSendMessages) return;
    const assignedPersonnelCount = payload.assignedPersonnelCount;
    const requiredPersonnelCount = payload.requiredPersonnelCount;
    const staffingDetail =
      typeof assignedPersonnelCount === 'number' &&
      typeof requiredPersonnelCount === 'number'
        ? ` Ekip: ${assignedPersonnelCount}/${requiredPersonnelCount}.`
        : '';
    const vehicleDetail = vehicle ? ` Arac: ${vehicle.plate}.` : '';
    await this.client.sendMessage(synchronized.conversation.id, {
      content: `${personnel.fullName} isi kabul etti ve ekibe katildi.${staffingDetail}${vehicleDetail}`,
      clientMessageId: event.id,
    });
  }

  private async synchronizeWithdrawal(event: RotaIntegrationEvent) {
    if (!this.client) throw new Error('RotaChat client is unavailable.');
    const payload = this.asPayload(event.payload);
    const personnelId = this.requiredPayloadString(payload, 'personnelId');
    const [synchronized, personnel] = await Promise.all([
      this.synchronizeWorkOrderGroup(event, 'active'),
      this.prisma.rotaPersonnelProfile.findUnique({
        where: { id: personnelId },
        select: { fullName: true },
      }),
    ]);
    if (!personnel || !synchronized.canSendMessages) return;
    await this.client.sendMessage(synchronized.conversation.id, {
      content: `${personnel.fullName} ekip tamamlanmadan isten cekildi.`,
      clientMessageId: event.id,
    });
  }

  private async synchronizeUpdate(event: RotaIntegrationEvent) {
    if (!this.client) throw new Error('RotaChat client is unavailable.');
    const payload = this.asPayload(event.payload);
    const status = this.statusFromPayload(payload, 'status');
    const synchronized = await this.synchronizeWorkOrderGroup(event, status);
    if (!synchronized.canSendMessages) return;
    await this.client.sendMessage(synchronized.conversation.id, {
      content: this.formatWorkOrderChanges(payload.changes),
      clientMessageId: event.id,
    });
  }

  private async synchronizeReapproval(event: RotaIntegrationEvent) {
    if (!this.client) throw new Error('RotaChat client is unavailable.');
    const payload = this.asPayload(event.payload);
    const approved = payload.approved;
    if (typeof approved !== 'boolean') {
      throw new Error('Integration event payload is missing approved.');
    }
    const status = this.statusFromPayload(payload, 'next');
    const synchronized = await this.synchronizeWorkOrderGroup(event, status);
    if (!synchronized.canSendMessages) return;
    await this.client.sendMessage(synchronized.conversation.id, {
      content: approved
        ? 'Personel is emri degisikliklerini onayladi.'
        : 'Personel is emri degisikliklerini reddetti; is yeniden bekleyenler havuzuna alindi.',
      clientMessageId: event.id,
    });
  }

  private async synchronizeStatus(event: RotaIntegrationEvent) {
    if (!this.client) throw new Error('RotaChat client is unavailable.');
    const payload = this.asPayload(event.payload);
    const previous = this.requiredPayloadString(payload, 'previous');
    const next = this.requiredPayloadString(payload, 'next');

    if (next === 'completed' || next === 'cancelled') {
      const synchronized = await this.synchronizeWorkOrderGroup(
        event,
        'active',
      );
      if (!synchronized.canSendMessages) return;
      await this.client.sendMessage(synchronized.conversation.id, {
        content:
          next === 'completed'
            ? 'Is sorumlu tarafindan tamamlandi ve sohbet arsivlendi.'
            : 'Is iptal edildi ve sohbet arsivlendi.',
        clientMessageId: event.id,
      });
      await this.synchronizeWorkOrderGroup(event, 'archived');
      return;
    }

    const synchronized = await this.synchronizeWorkOrderGroup(event, 'active');
    if (!synchronized.canSendMessages) return;
    await this.client.sendMessage(synchronized.conversation.id, {
      content: `Is durumu degisti: ${previous} -> ${next}`,
      clientMessageId: event.id,
    });
  }

  private statusFromPayload(
    payload: Prisma.JsonObject,
    field: string,
  ): 'active' | 'archived' {
    const status = this.requiredPayloadString(payload, field);
    return status === 'completed' || status === 'cancelled'
      ? 'archived'
      : 'active';
  }

  private formatWorkOrderChanges(value: Prisma.JsonValue | undefined) {
    if (!value || Array.isArray(value) || typeof value !== 'object') {
      return 'Is emri ayrintilari guncellendi ve yeniden onay bekleniyor.';
    }
    const details = Object.entries(value)
      .map(([field, change]) => {
        if (!change || Array.isArray(change) || typeof change !== 'object')
          return null;
        const previous = this.formatPayloadValue(change.previous);
        const next = this.formatPayloadValue(change.next);
        return `${field}: ${previous} -> ${next}`;
      })
      .filter((detail): detail is string => Boolean(detail));
    const message = details.length
      ? `Is emri guncellendi. ${details.join('; ')}`
      : 'Is emri ayrintilari guncellendi ve yeniden onay bekleniyor.';
    return message.slice(0, 2_000);
  }

  private formatPayloadValue(value: Prisma.JsonValue | undefined) {
    if (value === null || value === undefined) return 'bos';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  private asPayload(value: Prisma.JsonValue): Prisma.JsonObject {
    if (!value || Array.isArray(value) || typeof value !== 'object') {
      throw new Error('Integration event payload is invalid.');
    }
    return value;
  }

  private requiredPayloadString(
    payload: Prisma.JsonObject,
    field: string,
  ): string {
    const value = payload[field];
    if (typeof value !== 'string' || !value.trim()) {
      throw new Error(`Integration event payload is missing ${field}.`);
    }
    return value;
  }

  private optionalPayloadString(
    payload: Prisma.JsonObject,
    field: string,
  ): string | undefined {
    const value = payload[field];
    return typeof value === 'string' && value.trim() ? value : undefined;
  }

  private assertPersistenceEnabled(): void {
    if (!this.prisma.enabled) {
      throw new ServiceUnavailableException(
        'Integration event operations require the PostgreSQL database.',
      );
    }
  }
}
