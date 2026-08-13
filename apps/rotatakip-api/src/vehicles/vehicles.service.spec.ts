import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { VehiclesService } from './vehicles.service';

const createInput = () => ({
  plate: '34 ABC 123',
  model: 'Ford Transit',
  region: 'Marmara',
  province: 'İstanbul',
  latitude: 40.9927,
  longitude: 29.0277,
});

describe('VehiclesService', () => {
  let service: VehiclesService;

  beforeEach(() => {
    service = new VehiclesService();
  });

  it('creates an available vehicle', async () => {
    const vehicle = await service.create(createInput());

    expect(vehicle.plate).toBe('34 ABC 123');
    expect(vehicle.status).toBe('available');
  });

  it('assigns and releases a vehicle', async () => {
    const vehicle = await service.create(createInput());
    await service.assign(
      vehicle.id,
      { workOrderId: 'wo_1' },
      undefined,
      'personnel_1',
    );
    const released = await service.release(vehicle.id);

    expect(released.status).toBe('available');
    expect(released.claimedByPersonnelId).toBeUndefined();
  });

  it('allows a person to attach multiple vehicles to work orders', async () => {
    const first = await service.create(createInput());
    const second = await service.create({
      ...createInput(),
      plate: '34 ABC 124',
    });
    await service.assign(
      first.id,
      { workOrderId: 'wo_1' },
      undefined,
      'personnel_1',
    );

    await expect(
      service.assign(
        second.id,
        { workOrderId: 'wo_2' },
        undefined,
        'personnel_1',
      ),
    ).resolves.toMatchObject({ currentWorkOrderId: 'wo_2' });
  });

  it('limits vehicle visibility to the authenticated geographic scope', async () => {
    const istanbul = await service.create(createInput());
    const izmir = await service.create({
      ...createInput(),
      plate: '35 ABC 123',
      region: 'Aegean',
      province: 'Izmir',
    });
    const actor = {
      id: 'worker',
      email: 'worker@example.com',
      role: 'personnel' as const,
      personnelId: 'worker',
      region: 'Marmara',
      province: createInput().province,
    };

    await expect(service.findAll(undefined, actor)).resolves.toEqual([
      istanbul,
    ]);
    await expect(service.findOne(izmir.id, actor)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('prevents personnel from releasing another personnel vehicle', async () => {
    const vehicle = await service.create(createInput());
    await service.assign(
      vehicle.id,
      { workOrderId: 'wo_1' },
      undefined,
      'personnel_1',
    );

    await expect(
      service.release(vehicle.id, {
        id: 'personnel_2',
        email: 'personnel-2@example.com',
        role: 'personnel',
        personnelId: 'personnel_2',
        region: 'Marmara',
        province: 'Istanbul',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('lets personnel release their own vehicle and records the audit', async () => {
    const vehicle = await service.create(createInput());
    await service.assign(
      vehicle.id,
      { workOrderId: 'wo_1' },
      undefined,
      'personnel_1',
    );
    const personnel = {
      id: 'personnel_user_1',
      email: 'personnel-1@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
      region: 'Marmara',
      province: 'İstanbul',
    };

    await expect(service.release(vehicle.id, personnel)).resolves.toMatchObject(
      { status: 'available' },
    );
    await expect(
      service.findAssignmentHistory(vehicle.id, personnel),
    ).resolves.toEqual([
      expect.objectContaining({
        releaseReason: 'manual',
        releasedById: personnel.id,
        releasedByRole: personnel.role,
      }),
    ]);
  });

  it('prevents personnel from releasing a vehicle required by active work', async () => {
    const vehicle = await service.create(createInput());
    await service.assign(
      vehicle.id,
      { workOrderId: 'required_work' },
      undefined,
      'personnel_1',
      true,
    );
    const personnel = {
      id: 'personnel_user_1',
      email: 'personnel-1@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
      region: 'Marmara',
      province: 'İstanbul',
    };

    await expect(service.release(vehicle.id, personnel)).rejects.toThrow(
      'Araç zorunlu iş emri tamamlanmadan araç bırakılamaz.',
    );
    await expect(service.findOne(vehicle.id, personnel)).resolves.toMatchObject(
      { status: 'assigned', currentWorkOrderId: 'required_work' },
    );
  });

  it('keeps manager force release available for required work', async () => {
    const vehicle = await service.create(createInput());
    await service.assign(
      vehicle.id,
      { workOrderId: 'required_work' },
      undefined,
      'personnel_1',
      true,
    );

    await expect(
      service.release(
        vehicle.id,
        {
          id: 'manager_1',
          email: 'manager@example.com',
          role: 'province_manager',
          region: 'Marmara',
          province: 'İstanbul',
        },
        { reason: 'Araç güvenlik nedeniyle geri çağrıldı.' },
      ),
    ).resolves.toMatchObject({ status: 'available' });
  });

  it('requires and records a reason when a manager forces a release', async () => {
    const vehicle = await service.create(createInput());
    await service.assign(
      vehicle.id,
      { workOrderId: 'wo_1' },
      undefined,
      'personnel_1',
    );
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: 'Marmara',
      province: 'İstanbul',
    };

    await expect(service.release(vehicle.id, manager)).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.release(vehicle.id, manager, {
        reason: 'Araç acil saha görevine aktarılacak.',
      }),
    ).resolves.toMatchObject({ status: 'available' });
    await expect(
      service.findAssignmentHistory(vehicle.id, manager),
    ).resolves.toEqual([
      expect.objectContaining({
        releaseReason: 'forced',
        releaseNote: 'Araç acil saha görevine aktarılacak.',
        releasedById: manager.id,
        releasedByRole: manager.role,
      }),
    ]);
  });

  it('prevents region managers from creating vehicles outside their region', async () => {
    await expect(
      service.create(
        { ...createInput(), region: 'Aegean', province: 'Izmir' },
        {
          id: 'region-manager',
          email: 'region-manager@example.com',
          role: 'region_manager',
          region: 'Marmara',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('updates a vehicle inside the manager scope', async () => {
    const vehicle = await service.create(createInput());
    const updated = await service.update(
      vehicle.id,
      { model: 'Ford Transit Custom' },
      {
        id: 'region-manager',
        email: 'region-manager@example.com',
        role: 'region_manager',
        region: 'Marmara',
      },
    );

    expect(updated.model).toBe('Ford Transit Custom');
  });

  it('prevents a region manager from moving a vehicle outside their scope', async () => {
    const vehicle = await service.create(createInput());

    await expect(
      service.update(
        vehicle.id,
        { region: 'Aegean', province: 'Izmir' },
        {
          id: 'region-manager',
          email: 'region-manager@example.com',
          role: 'region_manager',
          region: 'Marmara',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('limits field managers to vehicles assigned to their site', async () => {
    const ownSite = await service.create({
      ...createInput(),
      siteId: 'site-1',
    });
    await service.create({
      ...createInput(),
      plate: '34 ABC 125',
      siteId: 'site-2',
    });

    const visible = await service.findAll(undefined, {
      id: 'field-manager',
      email: 'field-manager@example.com',
      role: 'field_manager',
      region: 'Marmara',
      province: 'İstanbul',
      siteId: 'site-1',
    });

    expect(visible).toEqual([ownSite]);

    await service.assign(
      ownSite.id,
      { workOrderId: 'work-1' },
      undefined,
      'personnel-1',
    );
    await expect(
      service.release(ownSite.id, {
        id: 'field-manager',
        email: 'field-manager@example.com',
        role: 'field_manager',
        region: 'Marmara',
        province: 'İstanbul',
        siteId: 'site-1',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
