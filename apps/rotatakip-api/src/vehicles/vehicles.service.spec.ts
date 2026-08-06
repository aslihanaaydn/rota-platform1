import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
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
    await service.assign(vehicle.id, {
      personnelId: 'personnel_1',
      workOrderId: 'wo_1',
    });
    const released = await service.release(vehicle.id);

    expect(released.status).toBe('available');
    expect(released.currentPersonnelId).toBeUndefined();
  });

  it('prevents a person from holding two vehicles', async () => {
    const first = await service.create(createInput());
    const second = await service.create({
      ...createInput(),
      plate: '34 ABC 124',
    });
    await service.assign(first.id, {
      personnelId: 'personnel_1',
      workOrderId: 'wo_1',
    });

    await expect(
      service.assign(second.id, {
        personnelId: 'personnel_1',
        workOrderId: 'wo_2',
      }),
    ).rejects.toThrow(ConflictException);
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
      province: 'Istanbul',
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
    await service.assign(vehicle.id, {
      personnelId: 'personnel_1',
      workOrderId: 'wo_1',
    });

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

  it('requires and records a reason when a manager forces a release', async () => {
    const vehicle = await service.create(createInput());
    await service.assign(vehicle.id, {
      personnelId: 'personnel_1',
      workOrderId: 'wo_1',
    });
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

    await service.assign(ownSite.id, {
      personnelId: 'personnel-1',
      workOrderId: 'work-1',
    });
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
