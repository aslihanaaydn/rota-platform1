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
import { RotaChatClient } from '@rota/rotachat-client';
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
    const claimed = await this.prisma.rotaIntegrationEvent.updateMany({
      where: { id: event.id, status: { in: ['pending', 'failed'] } },
      data: { status: 'processing', attempts: { increment: 1 } },
    });
    if (claimed.count !== 1) return;

    try {
      if (event.type === 'work_order_created') {
        await this.createWorkOrderGroup(event);
      } else if (event.type === 'work_order_claimed') {
        await this.synchronizeClaim(event);
      } else {
        await this.synchronizeStatus(event);
      }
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

  private async createWorkOrderGroup(event: RotaIntegrationEvent) {
    if (!this.client) return;
    const workOrder = await this.prisma.rotaWorkOrder.findUnique({
      where: { id: event.workOrderId },
      include: { createdBy: true, site: true },
    });
    if (!workOrder) return;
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
    const uniqueManagerIds = [...new Set(managerIds)];
    const group = await this.client.createWorkOrderGroup({
      workOrderId: workOrder.id,
      workOrderCode: workOrder.code,
      title: workOrder.title,
      participantIds: uniqueManagerIds,
      managerIds: uniqueManagerIds,
      description: `${workOrder.operator} / ${workOrder.site.name}`,
      initialBotMessage: 'İş emri açıldı ve personel kabulü bekleniyor.',
    });
    await this.prisma.rotaWorkOrder.update({
      where: { id: workOrder.id },
      data: { rotaChatGroupId: group.id },
    });
  }

  private async synchronizeClaim(event: RotaIntegrationEvent) {
    if (!this.client) return;
    const payload = this.asPayload(event.payload);
    const personnelId = this.requiredPayloadString(payload, 'personnelId');
    const [workOrder, personnel] = await Promise.all([
      this.prisma.rotaWorkOrder.findUnique({
        where: { id: event.workOrderId },
        select: { rotaChatGroupId: true },
      }),
      this.prisma.rotaPersonnelProfile.findUnique({
        where: { id: personnelId },
        include: { user: true },
      }),
    ]);
    if (!workOrder?.rotaChatGroupId)
      throw new Error('RotaChat group is not ready yet.');
    if (!personnel) throw new Error('Claimed personnel no longer exists.');
    await this.client.addParticipants(workOrder.rotaChatGroupId, {
      participantIds: [personnel.userId],
    });
    await this.client.sendMessage(workOrder.rotaChatGroupId, {
      content: `${personnel.fullName} işi kabul etti.`,
      clientMessageId: event.id,
    });
  }

  private async synchronizeStatus(event: RotaIntegrationEvent) {
    if (!this.client) return;
    const payload = this.asPayload(event.payload);
    const previous = this.requiredPayloadString(payload, 'previous');
    const next = this.requiredPayloadString(payload, 'next');
    const workOrder = await this.prisma.rotaWorkOrder.findUnique({
      where: { id: event.workOrderId },
      select: { rotaChatGroupId: true },
    });
    if (!workOrder?.rotaChatGroupId)
      throw new Error('RotaChat group is not ready yet.');

    if (next === 'completed' || next === 'cancelled') {
      await this.client.completeWorkOrderChat(workOrder.rotaChatGroupId, {
        message:
          next === 'completed'
            ? 'İş sorumlu tarafından tamamlandı ve sohbet arşivlendi.'
            : 'İş iptal edildi ve sohbet arşivlendi.',
        clientMessageId: event.id,
      });
      return;
    }
    await this.client.sendMessage(workOrder.rotaChatGroupId, {
      content: `İş durumu değişti: ${previous} -> ${next}`,
      clientMessageId: event.id,
    });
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

  private assertPersistenceEnabled(): void {
    if (!this.prisma.enabled) {
      throw new ServiceUnavailableException(
        'Integration event operations require the PostgreSQL database.',
      );
    }
  }
}
