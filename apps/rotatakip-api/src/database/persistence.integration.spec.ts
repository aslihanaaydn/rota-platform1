import { ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { AuthService } from '../auth/auth.service';
import { PersonnelService } from '../personnel/personnel.service';
import { RotaChatIntegrationService } from '../rotachat-integration/rotachat-integration.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { WorkOrdersService } from '../work-orders/work-orders.service';
import { PrismaService } from './prisma.service';

const describePersistence =
  process.env.ROTATAKIP_PERSISTENCE_TEST === 'true' ? describe : describe.skip;

describePersistence('RotaTakip PostgreSQL persistence', () => {
  let prisma: PrismaService;
  let authService: AuthService;
  let personnelService: PersonnelService;
  let vehiclesService: VehiclesService;
  let workOrdersService: WorkOrdersService;
  let persistedWorkOrderId: string;
  let persistedVehicleId: string;
  let personnelSession: Awaited<ReturnType<AuthService['login']>>;

  beforeAll(async () => {
    process.env.AUTH_BOOTSTRAP_EMAIL = 'persistence-admin@example.com';
    process.env.AUTH_BOOTSTRAP_PASSWORD = 'Persistence-admin-123!';
    process.env.AUTH_BOOTSTRAP_PERSONNEL_EMAIL =
      'persistence-personnel@example.com';
    process.env.AUTH_BOOTSTRAP_PERSONNEL_PASSWORD = 'Persistence-user-123!';

    prisma = new PrismaService();
    await prisma.onModuleInit();
    await cleanupFixtures(prisma);
    authService = new AuthService(
      new JwtService({ secret: 'persistence-test-secret' }),
      prisma,
    );
    await authService.onModuleInit();
    personnelService = new PersonnelService(authService, prisma);
    vehiclesService = new VehiclesService(prisma);
    workOrdersService = new WorkOrdersService(vehiclesService, prisma);
  });

  afterAll(async () => {
    await cleanupFixtures(prisma);
    await prisma.onModuleDestroy();
  });

  it('persists auth, personnel, vehicle, work order and assignment state', async () => {
    const admin = await authService.login({
      email: 'persistence-admin@example.com',
      password: 'Persistence-admin-123!',
    });
    const personnelLogin = await authService.login({
      email: 'persistence-personnel@example.com',
      password: 'Persistence-user-123!',
    });
    const personnel = await personnelService.findOne(
      personnelLogin.user.personnelId!,
    );
    const vehicle = await vehiclesService.create({
      plate: 'PERSIST-34-001',
      model: 'Persistence Test Vehicle',
      region: 'Marmara',
      province: 'İstanbul',
    });
    const workOrder = await workOrdersService.create(
      {
        code: 'PERSIST-WO-001',
        title: 'Persistence test',
        description: 'PostgreSQL restart-style persistence verification.',
        operator: 'turkcell_mobile',
        workType: 'site_inspection',
        region: 'Marmara',
        province: 'Istanbul',
        siteId: 'PERSIST-SITE-001',
        mapPinCode: 'PERSIST-PIN-001',
        address: 'Istanbul',
        latitude: 41.0082,
        longitude: 28.9784,
        requiredPersonnelCount: 1,
        vehicleRequired: true,
        createdBy: admin.user.id,
      },
      admin.user,
    );
    persistedWorkOrderId = workOrder.id;
    persistedVehicleId = vehicle.id;
    personnelSession = personnelLogin;

    await workOrdersService.claim(
      workOrder.id,
      { personnelId: personnel.id, vehicleId: vehicle.id },
      personnelLogin.user,
    );

    const reloadedVehicles = new VehiclesService(prisma);
    const reloadedWorkOrders = new WorkOrdersService(reloadedVehicles, prisma);
    const persistedWorkOrder = await reloadedWorkOrders.findOne(workOrder.id);
    const persistedVehicle = await reloadedVehicles.findOne(vehicle.id);

    expect(persistedWorkOrder).toMatchObject({
      status: 'accepted',
      currentPersonnelId: personnel.id,
    });
    expect(persistedWorkOrder.auditTrail[0]?.action).toBe('created');
    expect(persistedVehicle).toMatchObject({
      status: 'assigned',
      currentPersonnelId: personnel.id,
      currentWorkOrderId: workOrder.id,
    });
    expect(
      await prisma.rotaIntegrationEvent.count({
        where: { workOrderId: workOrder.id, status: 'pending' },
      }),
    ).toBe(2);
  });

  it('uses the persisted platform role as the claim authority', async () => {
    const admin = await authService.login({
      email: 'persistence-admin@example.com',
      password: 'Persistence-admin-123!',
    });
    const manager = await personnelService.create({
      fullName: 'Persistence Region Manager',
      email: 'persistence-manager@example.com',
      initialPassword: 'Persistence-manager-123!',
      role: 'region_manager',
      region: 'Marmara',
    });
    const managerSession = await authService.login({
      email: manager.email,
      password: 'Persistence-manager-123!',
    });
    const workOrder = await workOrdersService.create(
      {
        code: 'PERSIST-WO-MANAGER-GUARD',
        title: 'Manager claim guard',
        description: 'Managers can observe but cannot claim personnel work.',
        operator: 'turkcell_mobile',
        workType: 'site_inspection',
        region: 'Marmara',
        province: 'İstanbul',
        siteId: 'PERSIST-SITE-001',
        mapPinCode: 'PERSIST-PIN-001',
        address: 'İstanbul',
        latitude: 41.0082,
        longitude: 28.9784,
        createdBy: admin.user.id,
      },
      admin.user,
    );

    await expect(
      workOrdersService.claim(
        workOrder.id,
        { personnelId: manager.id },
        managerSession.user,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('delivers the persisted outbox lifecycle to RotaChat', async () => {
    const groups = new Map<
      string,
      { id: string; status: string; participantIds: string[] }
    >();
    const syncRequests: Array<{
      externalRef: string;
      status: string;
      participantIds: string[];
    }> = [];
    const messages: Array<{ content: string; clientMessageId: string }> = [];
    const server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      request.on('end', () => {
        const path = request.url ?? '';
        let data: unknown = {};
        if (request.method === 'PUT' && path === '/api/bot/groups/sync') {
          const body = JSON.parse(Buffer.concat(chunks).toString()) as {
            externalRef: string;
            participantIds: string[];
            status: string;
          };
          syncRequests.push(body);
          const current = groups.get(body.externalRef);
          const group = {
            id: current?.id ?? randomUUID(),
            status: body.status,
            participantIds: body.participantIds,
          };
          groups.set(body.externalRef, group);
          data = {
            conversation: group,
            created: !current,
            addedParticipantIds: [],
            removedParticipantIds: [],
            roleUpdatedParticipantIds: [],
            updatedFields: [],
          };
        } else if (request.method === 'GET') {
          const id = path.split('/')[4];
          data = [...groups.values()].find((group) => group.id === id);
        } else if (path.endsWith('/messages')) {
          const body = JSON.parse(Buffer.concat(chunks).toString()) as {
            content: string;
            clientMessageId: string;
          };
          messages.push(body);
          data = { id: randomUUID(), ...body };
        }
        response.writeHead(200, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ success: true, data }));
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );

    try {
      const port = (server.address() as AddressInfo).port;
      process.env.ROTACHAT_API_URL = `http://127.0.0.1:${port}/api`;
      process.env.ROTACHAT_WEB_URL = 'http://localhost:5173';
      process.env.ROTACHAT_BOT_SECRET = 'persistence-bot-secret';
      const integration = new RotaChatIntegrationService(prisma);
      await integration.processPendingEvents();

      const adminSession = await authService.login({
        email: 'persistence-admin@example.com',
        password: 'Persistence-admin-123!',
      });
      await workOrdersService.update(
        persistedWorkOrderId,
        { title: 'Persistence test updated' },
        adminSession.user,
      );
      await workOrdersService.respondToReapproval(
        persistedWorkOrderId,
        { approved: true },
        personnelSession.user,
      );

      for (const status of [
        'en_route',
        'on_site',
        'completed_pending_approval',
      ] as const) {
        await workOrdersService.updateStatus(
          persistedWorkOrderId,
          { status },
          personnelSession.user,
        );
      }
      await expect(
        workOrdersService.updateStatus(
          persistedWorkOrderId,
          { status: 'completed' },
          personnelSession.user,
        ),
      ).rejects.toThrow(ForbiddenException);
      await workOrdersService.updateStatus(
        persistedWorkOrderId,
        { status: 'completed' },
        adminSession.user,
      );
      await integration.processPendingEvents();

      const persisted = await prisma.rotaWorkOrder.findUniqueOrThrow({
        where: { id: persistedWorkOrderId },
      });
      expect(persisted.rotaChatGroupId).toBeDefined();
      expect(
        await prisma.rotaIntegrationEvent.count({
          where: { workOrderId: persistedWorkOrderId, status: 'completed' },
        }),
      ).toBe(8);
      const workOrderGroup = groups.get(
        `rotatakip:work-order:${persistedWorkOrderId}`,
      );
      expect(workOrderGroup).toMatchObject({ status: 'archived' });
      expect(workOrderGroup?.participantIds).toContain(
        personnelSession.user.id,
      );
      expect(syncRequests.some((sync) => sync.status === 'archived')).toBe(
        true,
      );
      expect(messages.map((message) => message.content)).toEqual(
        expect.arrayContaining([
          expect.stringContaining('isi kabul etti'),
          expect.stringContaining('Is emri guncellendi'),
          expect.stringContaining('degisikliklerini onayladi'),
          expect.stringContaining('sohbet arsivlendi'),
        ]),
      );
      expect(await vehiclesService.findOne(persistedVehicleId)).toMatchObject({
        status: 'available',
        currentPersonnelId: undefined,
        currentWorkOrderId: undefined,
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});

async function cleanupFixtures(prisma: PrismaService): Promise<void> {
  await prisma.rotaVehicleAssignment.deleteMany({
    where: { workOrder: { code: { startsWith: 'PERSIST-' } } },
  });
  await prisma.rotaWorkOrder.deleteMany({
    where: { code: { startsWith: 'PERSIST-' } },
  });
  await prisma.rotaVehicle.deleteMany({
    where: { plate: { startsWith: 'PERSIST-' } },
  });
  const testUsers = await prisma.user.findMany({
    where: { email: { startsWith: 'persistence-' } },
    select: { id: true },
  });
  await prisma.user.deleteMany({
    where: { id: { in: testUsers.map((user) => user.id) } },
  });
}
