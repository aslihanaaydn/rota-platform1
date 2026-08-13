import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import type { PrismaService } from '../database/prisma.service';
import type { WorkOrder, WorkOrderQualification } from './work-order.types';
import { WorkOrderOperationsService } from './work-order-operations.service';
import type { WorkOrdersService } from './work-orders.service';

const manager: AuthenticatedUser = {
  id: 'manager_1',
  email: 'manager@example.com',
  role: 'province_manager',
  region: 'Marmara',
  province: 'Istanbul',
};

const personnel: AuthenticatedUser = {
  id: 'user_1',
  email: 'personnel@example.com',
  role: 'personnel',
  personnelId: 'personnel_1',
  region: 'Marmara',
  province: 'Istanbul',
  siteId: 'site_1',
};

const workOrder = {
  id: 'work_order_1',
  region: 'Marmara',
  province: 'Istanbul',
  siteId: 'site_1',
  activePersonnelIds: ['personnel_1'],
  qualificationRequirements: [{ code: 'ISG-TEMEL', title: 'Temel ISG' }],
  customerApprovalRequired: false,
} as WorkOrder;

describe('WorkOrderOperationsService', () => {
  const createService = () => {
    const prisma = {
      enabled: true,
      rotaWorkOrder: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      rotaWorkOrderAudit: { create: jest.fn() },
      rotaPersonnelProfile: { findUnique: jest.fn(), update: jest.fn() },
      rotaPersonnelQualification: {
        upsert: jest.fn(),
        findMany: jest.fn(),
      },
      rotaWorkOrderTemplate: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      rotaWorkOrderAssignment: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      rotaWorkOrderHandover: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    const workOrders = {
      findOne: jest.fn().mockResolvedValue(workOrder),
      findAll: jest.fn(),
      normalizeQualificationRequirements: jest.fn(
        (items: WorkOrderQualification[]) => items,
      ),
      assertTeamQualifications: jest.fn().mockResolvedValue(undefined),
    };
    const service = new WorkOrderOperationsService(
      prisma as unknown as PrismaService,
      workOrders as unknown as WorkOrdersService,
    );
    return { service, prisma, workOrders };
  };

  it('normalizes and verifies a qualification granted by an in-scope manager', async () => {
    const { service, prisma } = createService();
    prisma.rotaPersonnelProfile.findUnique.mockResolvedValue({
      id: 'personnel_1',
      region: { name: 'Marmara' },
      province: { name: 'Istanbul' },
      site: { id: 'site_1' },
      siteId: 'site_1',
    });
    prisma.rotaPersonnelQualification.upsert.mockImplementation(
      async ({ create }: { create: Record<string, unknown> }) => ({
        id: 'qualification_1',
        ...create,
      }),
    );

    const result = await service.upsertQualification(
      'personnel_1',
      { code: ' isg-temel ', title: 'Temel ISG' },
      manager,
    );

    expect(result).toMatchObject({
      code: 'ISG-TEMEL',
      verifiedById: manager.id,
    });
    expect(prisma.rotaPersonnelQualification.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          personnelId_code: {
            personnelId: 'personnel_1',
            code: 'ISG-TEMEL',
          },
        },
      }),
    );
  });

  it('rejects a handover target that lacks a required qualification', async () => {
    const { service, prisma } = createService();
    prisma.rotaPersonnelProfile.findUnique.mockResolvedValue({
      id: 'personnel_2',
      availabilityStatus: 'available',
      isGlobalScope: false,
      region: { name: 'Marmara' },
      province: { name: 'Istanbul' },
      site: { id: 'site_1' },
      siteId: 'site_1',
      qualifications: [],
    });

    await expect(
      service.requestHandover(
        workOrder.id,
        { toPersonnelId: 'personnel_2', reason: 'Vardiya degisimi' },
        personnel,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.rotaWorkOrderHandover.create).not.toHaveBeenCalled();
  });

  it('creates an auditable handover request for a qualified available target', async () => {
    const { service, prisma, workOrders } = createService();
    prisma.rotaPersonnelProfile.findUnique.mockResolvedValue({
      id: 'personnel_2',
      availabilityStatus: 'available',
      isGlobalScope: false,
      region: { name: 'Marmara' },
      province: { name: 'Istanbul' },
      site: { id: 'site_1' },
      siteId: 'site_1',
      qualifications: [
        { code: 'ISG-TEMEL', verifiedAt: new Date(), expiresAt: null },
      ],
    });
    prisma.rotaWorkOrderAssignment.findFirst.mockResolvedValue(null);
    prisma.rotaWorkOrderHandover.findFirst.mockResolvedValue(null);
    prisma.rotaWorkOrderHandover.create.mockResolvedValue({ id: 'handover_1' });
    prisma.rotaWorkOrderAudit.create.mockResolvedValue({ id: 'audit_1' });

    await service.requestHandover(
      workOrder.id,
      { toPersonnelId: 'personnel_2', reason: 'Vardiya degisimi' },
      personnel,
    );

    expect(prisma.rotaWorkOrderHandover.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workOrderId: workOrder.id,
        fromPersonnelId: 'personnel_1',
        toPersonnelId: 'personnel_2',
      }),
    });
    expect(prisma.rotaWorkOrderAudit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'handover_requested' }),
    });
    expect(workOrders.findOne).toHaveBeenCalledTimes(2);
    expect(workOrders.assertTeamQualifications).toHaveBeenCalledWith(
      ['personnel_2'],
      workOrder.qualificationRequirements,
    );
  });

  it('replaces dependency rules and writes an operations audit entry', async () => {
    const { service, prisma } = createService();
    prisma.rotaWorkOrder.findMany.mockResolvedValue([
      {
        id: 'dependency_1',
        region: { name: 'Marmara' },
        province: { name: 'Istanbul' },
        site: { id: 'site_1' },
      },
    ]);
    const transaction = {
      rotaWorkOrder: { update: jest.fn() },
      rotaWorkOrderAudit: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      async (callback: (client: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    await service.updateOperations(
      workOrder.id,
      { dependencyIds: ['dependency_1', 'dependency_1'] },
      manager,
    );

    expect(transaction.rotaWorkOrder.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          dependencies: {
            deleteMany: {},
            create: [{ dependsOnWorkOrderId: 'dependency_1' }],
          },
        }),
      }),
    );
    expect(transaction.rotaWorkOrderAudit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'operations_updated' }),
    });
  });

  it('lists only templates created by the signed-in manager', async () => {
    const { service, prisma } = createService();
    prisma.rotaWorkOrderTemplate.findMany.mockResolvedValue([]);

    await service.listTemplates(manager);

    expect(prisma.rotaWorkOrderTemplate.findMany).toHaveBeenCalledWith({
      where: { createdById: manager.id },
      orderBy: { updatedAt: 'desc' },
    });
  });
});
