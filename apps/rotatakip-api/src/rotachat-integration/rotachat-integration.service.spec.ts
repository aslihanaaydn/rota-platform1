import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../database/prisma.service';
import { RotaChatIntegrationService } from './rotachat-integration.service';

describe('RotaChatIntegrationService outbox operations', () => {
  const originalApiUrl = process.env.ROTACHAT_API_URL;
  const originalBotSecret = process.env.ROTACHAT_BOT_SECRET;

  beforeEach(() => {
    delete process.env.ROTACHAT_API_URL;
    delete process.env.ROTACHAT_BOT_SECRET;
  });

  afterAll(() => {
    if (originalApiUrl === undefined) delete process.env.ROTACHAT_API_URL;
    else process.env.ROTACHAT_API_URL = originalApiUrl;
    if (originalBotSecret === undefined) delete process.env.ROTACHAT_BOT_SECRET;
    else process.env.ROTACHAT_BOT_SECRET = originalBotSecret;
  });

  const createService = (events: Record<string, jest.Mock>) =>
    new RotaChatIntegrationService({
      enabled: true,
      rotaIntegrationEvent: events,
    } as unknown as PrismaService);

  it('returns status counts and recent event details', async () => {
    const events = {
      groupBy: jest.fn().mockResolvedValue([
        { status: 'completed', _count: { _all: 7 } },
        { status: 'failed', _count: { _all: 2 } },
        { status: 'pending', _count: { _all: 1 } },
      ]),
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'event-1',
          status: 'failed',
          workOrder: { id: 'work-1', code: 'TM-EF-1', title: 'Demo' },
        },
      ]),
    };
    const service = createService(events);

    await expect(service.findOutboxEvents('failed', 20)).resolves.toEqual({
      summary: {
        total: 10,
        pending: 1,
        processing: 0,
        completed: 7,
        failed: 2,
      },
      items: [
        {
          id: 'event-1',
          status: 'failed',
          workOrder: { id: 'work-1', code: 'TM-EF-1', title: 'Demo' },
        },
      ],
    });
    expect(events.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'failed' }, take: 20 }),
    );
  });

  it('rejects an unknown event status', async () => {
    const service = createService({});
    await expect(service.findOutboxEvents('stuck')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('queues a failed event for immediate retry', async () => {
    const retried = {
      id: 'event-1',
      type: 'work_order_created',
      status: 'pending',
      attempts: 3,
      lastError: 'RotaChat unavailable',
      availableAt: new Date(),
      workOrder: { id: 'work-1', code: 'TM-EF-1', title: 'Demo' },
    };
    const events = {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: jest.fn().mockResolvedValue(retried),
    };
    const service = createService(events);

    await expect(service.retryOutboxEvent('event-1')).resolves.toBe(retried);
    expect(events.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'event-1', status: 'failed' },
        data: expect.objectContaining({ status: 'pending', processedAt: null }),
      }),
    );
  });

  it('distinguishes missing events from events that are not failed', async () => {
    const missingService = createService({
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findUnique: jest.fn().mockResolvedValue(null),
    });
    await expect(
      missingService.retryOutboxEvent('missing'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const completedService = createService({
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findUnique: jest.fn().mockResolvedValue({ status: 'completed' }),
    });
    await expect(
      completedService.retryOutboxEvent('completed'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('RotaChatIntegrationService group managers', () => {
  const event = {
    id: 'event-1',
    workOrderId: 'work-1',
    type: 'work_order_created',
    payload: {},
    status: 'pending',
    attempts: 0,
    lastError: null,
    availableAt: new Date(),
    processedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const createService = (
    creatorRole: string,
    assignments: Array<{ personnel: { userId: string } }> = [],
  ) => {
    const syncWorkOrderGroup = jest.fn().mockResolvedValue({
      conversation: { id: 'group-1', status: 'active' },
    });
    const findManagers = jest
      .fn()
      .mockImplementation(({ where }) =>
        Promise.resolve(
          where.user.role === 'province_manager'
            ? [
                { userId: 'province-manager-1' },
                { userId: 'province-manager-2' },
              ]
            : [{ userId: 'field-manager-1' }],
        ),
      );
    const countEarlierEvents = jest.fn().mockResolvedValue(0);
    const prisma = {
      enabled: true,
      rotaIntegrationEvent: {
        findMany: jest.fn().mockResolvedValue([event]),
        count: countEarlierEvents,
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue(event),
      },
      rotaWorkOrder: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'work-1',
          code: 'TM-EF-1',
          title: 'Demo work',
          operator: 'Turkcell Mobil',
          provinceId: 'province-1',
          siteId: 'site-1',
          createdById: 'creator-1',
          createdBy: { role: creatorRole },
          site: { name: 'Demo site' },
          assignments,
          rotaChatGroupId: null,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      rotaPersonnelProfile: { findMany: findManagers },
    } as unknown as PrismaService;
    const service = new RotaChatIntegrationService(prisma);
    Object.defineProperty(service, 'client', {
      value: { syncWorkOrderGroup },
    });
    return {
      service,
      syncWorkOrderGroup,
      findManagers,
      countEarlierEvents,
    };
  };

  it('adds matching province managers when a region manager creates the work', async () => {
    const { service, syncWorkOrderGroup, findManagers } =
      createService('region_manager');

    await service.processPendingEvents();

    expect(findManagers).toHaveBeenCalledWith({
      where: {
        provinceId: 'province-1',
        user: { role: 'province_manager' },
      },
      select: { userId: true },
    });
    expect(syncWorkOrderGroup).toHaveBeenCalledWith(
      expect.objectContaining({
        participantIds: [
          'creator-1',
          'province-manager-1',
          'province-manager-2',
          'field-manager-1',
        ],
        managerIds: [
          'creator-1',
          'province-manager-1',
          'province-manager-2',
          'field-manager-1',
        ],
      }),
    );
  });

  it('does not add region managers when a province manager creates the work', async () => {
    const { service, syncWorkOrderGroup, findManagers } =
      createService('province_manager');

    await service.processPendingEvents();

    expect(findManagers).not.toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user: { role: 'province_manager' },
        }),
      }),
    );
    expect(syncWorkOrderGroup).toHaveBeenCalledWith(
      expect.objectContaining({
        participantIds: ['creator-1', 'field-manager-1'],
        managerIds: ['creator-1', 'field-manager-1'],
      }),
    );
  });

  it('keeps current and released assignment users in the desired chat membership', async () => {
    const { service, syncWorkOrderGroup } = createService('province_manager', [
      { personnel: { userId: 'current-worker' } },
      { personnel: { userId: 'released-worker' } },
    ]);

    await service.processPendingEvents();

    expect(syncWorkOrderGroup).toHaveBeenCalledWith(
      expect.objectContaining({
        participantIds: [
          'creator-1',
          'field-manager-1',
          'current-worker',
          'released-worker',
        ],
      }),
    );
  });

  it('waits for an earlier unfinished event from the same work order', async () => {
    const { service, syncWorkOrderGroup, countEarlierEvents } =
      createService('province_manager');
    countEarlierEvents.mockResolvedValue(1);

    await service.processPendingEvents();

    expect(syncWorkOrderGroup).not.toHaveBeenCalled();
  });
});
