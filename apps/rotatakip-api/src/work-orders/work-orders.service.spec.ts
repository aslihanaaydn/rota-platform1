import { ConflictException, ForbiddenException } from '@nestjs/common';
import { VehiclesService } from '../vehicles/vehicles.service';
import { WorkOrdersService } from './work-orders.service';

const createInput = () => ({
  code: 'TM-EF-132201',
  title: 'Saha kontrolÃ¼',
  description: 'Rutin saha kontrolÃ¼ yapÄ±lacak.',
  operator: 'turkcell_mobile' as const,
  workType: 'site_inspection' as const,
  region: 'Marmara',
  province: 'Ä°stanbul',
  siteId: 'site_1',
  mapPinCode: 'PIN-132201',
  address: 'KadÄ±kÃ¶y, Ä°stanbul',
  latitude: 40.9927,
  longitude: 29.0277,
  createdBy: 'manager_1',
});

describe('WorkOrdersService', () => {
  let service: WorkOrdersService;
  let vehiclesService: VehiclesService;

  beforeEach(() => {
    vehiclesService = new VehiclesService();
    service = new WorkOrdersService(vehiclesService);
  });

  it('creates a pending work order', async () => {
    const workOrder = await service.create(createInput());

    expect(workOrder.status).toBe('pending');
    expect(workOrder.requiredPersonnelCount).toBe(1);
  });

  it('allows a pending work order to be claimed', async () => {
    const workOrder = await service.create(createInput());
    const claimed = await service.claim(workOrder.id, {
      personnelId: 'personnel_1',
    });

    expect(claimed.status).toBe('accepted');
    expect(claimed.currentPersonnelId).toBe('personnel_1');
  });

  it('claims a vehicle together with a vehicle-required work order', async () => {
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: true,
    });
    const vehicle = await vehiclesService.create({
      plate: '34 RTA 101',
      model: 'Ford Transit',
      region: 'Marmara',
      province: 'Ä°stanbul',
    });

    await service.claim(workOrder.id, {
      personnelId: 'personnel_1',
      vehicleId: vehicle.id,
    });

    expect(await vehiclesService.findOne(vehicle.id)).toMatchObject({
      status: 'assigned',
      currentPersonnelId: 'personnel_1',
      currentWorkOrderId: workOrder.id,
    });
  });

  it('rejects a vehicle-required work order without a vehicle', async () => {
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: true,
    });

    await expect(
      service.claim(workOrder.id, { personnelId: 'personnel_1' }),
    ).rejects.toThrow('This work order requires an available vehicle.');
  });

  it('prevents a person from claiming two active work orders', async () => {
    const first = await service.create(createInput());
    const second = await service.create({
      ...createInput(),
      code: 'TM-EF-132202',
    });
    await service.claim(first.id, { personnelId: 'personnel_1' });

    await expect(
      service.claim(second.id, { personnelId: 'personnel_1' }),
    ).rejects.toThrow(ConflictException);
  });

  it('returns a paused job to the pending pool and releases its person', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const paused = await service.updateStatus(
      workOrder.id,
      { status: 'paused' },
      {
        id: 'user_1',
        email: 'personnel@example.com',
        role: 'personnel',
        personnelId: 'personnel_1',
      },
    );

    expect(paused.status).toBe('paused');
    expect(paused.currentPersonnelId).toBeUndefined();
    expect(paused.assignments[0].releaseReason).toBe('paused');
  });

  it('releases the assigned vehicle when a work order is completed', async () => {
    const first = await service.create({
      ...createInput(),
      vehicleRequired: true,
    });
    const second = await service.create({
      ...createInput(),
      code: 'TM-EF-132202',
      vehicleRequired: true,
    });
    const vehicle = await vehiclesService.create({
      plate: '34 RTA 102',
      model: 'Renault Master',
      region: 'Marmara',
      province: createInput().province,
    });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };

    await service.claim(first.id, {
      personnelId: personnel.personnelId,
      vehicleId: vehicle.id,
    });
    for (const status of [
      'en_route',
      'on_site',
      'completed_pending_approval',
    ] as const) {
      await service.updateStatus(first.id, { status }, personnel);
    }
    await service.updateStatus(
      first.id,
      { status: 'completed' },
      {
        id: 'manager_1',
        email: 'manager@example.com',
        role: 'province_manager',
        region: 'Marmara',
        province: createInput().province,
      },
    );

    expect(await vehiclesService.findOne(vehicle.id)).toMatchObject({
      status: 'available',
      currentPersonnelId: undefined,
      currentWorkOrderId: undefined,
    });
    await expect(
      service.claim(second.id, {
        personnelId: personnel.personnelId,
        vehicleId: vehicle.id,
      }),
    ).resolves.toMatchObject({ status: 'accepted' });
  });

  it('prevents personnel from updating another persons work order', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });

    await expect(
      service.updateStatus(
        workOrder.id,
        { status: 'en_route' },
        {
          id: 'user_2',
          email: 'other@example.com',
          role: 'personnel',
          personnelId: 'personnel_2',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('requires a manager to close a completed work order', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };

    await service.updateStatus(workOrder.id, { status: 'en_route' }, personnel);
    await service.updateStatus(workOrder.id, { status: 'on_site' }, personnel);
    const awaitingApproval = await service.updateStatus(
      workOrder.id,
      { status: 'completed_pending_approval' },
      personnel,
    );

    expect(awaitingApproval.status).toBe('completed_pending_approval');
    await expect(
      service.updateStatus(workOrder.id, { status: 'completed' }, personnel),
    ).rejects.toThrow(ForbiddenException);

    const completed = await service.updateStatus(
      workOrder.id,
      { status: 'completed' },
      {
        id: 'manager_1',
        email: 'manager@example.com',
        role: 'province_manager',
        region: 'Marmara',
        province: 'Ä°stanbul',
      },
    );
    expect(completed.status).toBe('completed');
  });

  it('requires an active person to reapprove an edited work order', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: 'Marmara',
      province: 'Ä°stanbul',
    };

    const updated = await service.update(
      workOrder.id,
      { title: 'GÃ¼ncellenmiÅŸ saha kontrolÃ¼' },
      manager,
    );

    expect(updated.requiresReapproval).toBe(true);
    expect(updated.auditTrail.at(-1)?.action).toBe('updated');
    const resolved = await service.respondToReapproval(
      workOrder.id,
      { approved: false },
      {
        id: 'user_1',
        email: 'personnel@example.com',
        role: 'personnel',
        personnelId: 'personnel_1',
      },
    );
    expect(resolved.status).toBe('pending');
    expect(resolved.currentPersonnelId).toBeUndefined();
    expect(resolved.auditTrail.at(-1)?.action).toBe('reapproval_rejected');
  });

  it('releases the assigned vehicle when reapproval is rejected', async () => {
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: true,
    });
    const vehicle = await vehiclesService.create({
      plate: '34 RTA 103',
      model: 'Ford Transit',
      region: 'Marmara',
      province: createInput().province,
    });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: 'Marmara',
      province: createInput().province,
    };

    await service.claim(workOrder.id, {
      personnelId: personnel.personnelId,
      vehicleId: vehicle.id,
    });
    await service.update(workOrder.id, { title: 'Updated title' }, manager);
    await service.respondToReapproval(
      workOrder.id,
      { approved: false },
      personnel,
    );

    expect(await vehiclesService.findOne(vehicle.id)).toMatchObject({
      status: 'available',
      currentPersonnelId: undefined,
      currentWorkOrderId: undefined,
    });
  });

  it('does not expose a work order outside the users geographic scope', async () => {
    const workOrder = await service.create(createInput());

    await expect(
      service.findOne(workOrder.id, {
        id: 'manager_2',
        email: 'outside@example.com',
        role: 'province_manager',
        region: 'Ege',
        province: 'Ä°zmir',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('limits field managers to work orders assigned to their site', async () => {
    const ownSite = await service.create(createInput());
    await service.create({
      ...createInput(),
      code: 'TM-EF-002',
      siteId: 'site_2',
    });

    const visible = await service.findAll(undefined, {
      id: 'field-manager',
      email: 'field-manager@example.com',
      role: 'field_manager',
      region: 'Marmara',
      province: 'Ä°stanbul',
      siteId: 'site_1',
    });

    expect(visible).toEqual([ownSite]);
    await expect(
      service.updateStatus(
        ownSite.id,
        { status: 'accepted' },
        {
          id: 'field-manager',
          email: 'field-manager@example.com',
          role: 'field_manager',
          region: 'Marmara',
          province: 'Ä°stanbul',
          siteId: 'site_1',
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    const fieldManager = {
      id: 'field-manager',
      email: 'field-manager@example.com',
      role: 'field_manager' as const,
      region: 'Marmara',
      province: 'Ã„Â°stanbul',
      siteId: 'site_1',
      personnelId: 'field-manager-profile',
    };
    await expect(
      service.claim(
        ownSite.id,
        { personnelId: fieldManager.personnelId },
        fieldManager,
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.update(
        ownSite.id,
        { title: 'Yetkisiz deÄŸiÅŸiklik' },
        fieldManager,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('only lets assigned personnel respond to reapproval', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    await service.update(
      workOrder.id,
      { title: 'GÃ¼ncellenmiÅŸ saha kontrolÃ¼' },
      {
        id: 'manager_1',
        email: 'manager@example.com',
        role: 'province_manager',
        region: 'Marmara',
        province: createInput().province,
      },
    );

    await expect(
      service.respondToReapproval(
        workOrder.id,
        { approved: true },
        {
          id: 'field-manager',
          email: 'field-manager@example.com',
          role: 'field_manager',
          personnelId: 'field-manager-profile',
          region: 'Marmara',
          province: createInput().province,
          siteId: 'site_1',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
