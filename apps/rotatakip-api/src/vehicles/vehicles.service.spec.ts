import { ConflictException } from '@nestjs/common';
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

  it('creates an available vehicle', () => {
    const vehicle = service.create(createInput());

    expect(vehicle.plate).toBe('34 ABC 123');
    expect(vehicle.status).toBe('available');
  });

  it('assigns and releases a vehicle', () => {
    const vehicle = service.create(createInput());
    service.assign(vehicle.id, { personnelId: 'personnel_1', workOrderId: 'wo_1' });
    const released = service.release(vehicle.id);

    expect(released.status).toBe('available');
    expect(released.currentPersonnelId).toBeUndefined();
  });

  it('prevents a person from holding two vehicles', () => {
    const first = service.create(createInput());
    const second = service.create({ ...createInput(), plate: '34 ABC 124' });
    service.assign(first.id, { personnelId: 'personnel_1', workOrderId: 'wo_1' });

    expect(() =>
      service.assign(second.id, { personnelId: 'personnel_1', workOrderId: 'wo_2' }),
    ).toThrow(ConflictException);
  });
});
