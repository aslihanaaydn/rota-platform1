import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignVehicleInput,
  CreateVehicleInput,
  UpdateVehicleInput,
  Vehicle,
  VehicleStatus,
  VEHICLE_STATUSES,
} from './vehicle.types';

@Injectable()
export class VehiclesService {
  // Geçici bellek deposu, veri erişim katmanı tamamlandığında repository ile değiştirilecektir.
  private readonly vehicles = new Map<string, Vehicle>();
  private sequence = 0;

  findAll(filters?: {
    region?: string;
    province?: string;
    status?: VehicleStatus;
  }): Vehicle[] {
    if (filters?.status && !VEHICLE_STATUSES.includes(filters.status)) {
      throw new BadRequestException('Geçersiz araç durumu.');
    }

    return [...this.vehicles.values()]
      .filter(
        (vehicle) => !filters?.region || vehicle.region === filters.region,
      )
      .filter(
        (vehicle) =>
          !filters?.province || vehicle.province === filters.province,
      )
      .filter(
        (vehicle) => !filters?.status || vehicle.status === filters.status,
      )
      .sort((left, right) => left.plate.localeCompare(right.plate, 'tr'));
  }

  findOne(id: string): Vehicle {
    const vehicle = this.vehicles.get(id);

    if (!vehicle) {
      throw new NotFoundException('Araç bulunamadı.');
    }

    return vehicle;
  }

  create(input: CreateVehicleInput): Vehicle {
    this.validateCreateInput(input);
    const plate = input.plate.trim().toLocaleUpperCase('tr-TR');
    if (
      [...this.vehicles.values()].some((vehicle) => vehicle.plate === plate)
    ) {
      throw new ConflictException('Bu plakayla kayıtlı bir araç zaten var.');
    }

    const now = new Date().toISOString();
    const vehicle: Vehicle = {
      id: `vehicle_${++this.sequence}`,
      plate,
      model: input.model.trim(),
      region: input.region.trim(),
      province: input.province?.trim() || undefined,
      status: 'available',
      latitude: input.latitude,
      longitude: input.longitude,
      createdAt: now,
      updatedAt: now,
    };

    this.vehicles.set(vehicle.id, vehicle);
    return vehicle;
  }

  update(id: string, input: UpdateVehicleInput): Vehicle {
    const vehicle = this.findOne(id);
    if (input.status && !VEHICLE_STATUSES.includes(input.status)) {
      throw new BadRequestException('Geçersiz araç durumu.');
    }
    if (
      input.status &&
      vehicle.currentPersonnelId &&
      input.status !== 'assigned'
    ) {
      throw new ConflictException('Atanmış araç önce serbest bırakılmalıdır.');
    }
    if (input.plate !== undefined) {
      const plate = this.requiredText(input.plate, 'plate').toLocaleUpperCase(
        'tr-TR',
      );
      if (
        [...this.vehicles.values()].some(
          (candidate) => candidate.id !== id && candidate.plate === plate,
        )
      ) {
        throw new ConflictException('Bu plakayla kayıtlı bir araç zaten var.');
      }
      vehicle.plate = plate;
    }
    if (input.model !== undefined)
      vehicle.model = this.requiredText(input.model, 'model');
    if (input.region !== undefined)
      vehicle.region = this.requiredText(input.region, 'region');
    if (input.province !== undefined)
      vehicle.province = input.province.trim() || undefined;
    if (input.latitude !== undefined)
      this.assertCoordinate(input.latitude, 'latitude');
    if (input.longitude !== undefined)
      this.assertCoordinate(input.longitude, 'longitude');
    if (input.latitude !== undefined) vehicle.latitude = input.latitude;
    if (input.longitude !== undefined) vehicle.longitude = input.longitude;
    if (input.status !== undefined) vehicle.status = input.status;
    vehicle.updatedAt = new Date().toISOString();
    return vehicle;
  }

  assign(id: string, input: AssignVehicleInput): Vehicle {
    const personnelId = input.personnelId?.trim();
    const workOrderId = this.requiredText(
      input.workOrderId ?? '',
      'workOrderId',
    );
    const vehicle = this.assertAssignable(id, personnelId);

    vehicle.status = 'assigned';
    vehicle.currentPersonnelId = personnelId || undefined;
    vehicle.currentWorkOrderId = workOrderId;
    vehicle.assignedAt = new Date().toISOString();
    vehicle.updatedAt = vehicle.assignedAt;
    return vehicle;
  }

  assertAssignable(id: string, personnelId?: string): Vehicle {
    const vehicle = this.findOne(id);

    if (vehicle.status !== 'available') {
      throw new ConflictException(
        'Yalnızca uygun durumdaki araçlar atanabilir.',
      );
    }
    if (
      personnelId &&
      [...this.vehicles.values()].some(
        (candidate) => candidate.currentPersonnelId === personnelId,
      )
    ) {
      throw new ConflictException(
        'Personelin halihazırda atanmış bir aracı var.',
      );
    }

    return vehicle;
  }

  release(id: string): Vehicle {
    const vehicle = this.findOne(id);
    if (!vehicle.currentPersonnelId && !vehicle.currentWorkOrderId) {
      throw new ConflictException(
        'Araçta aktif bir iş emri ataması bulunmuyor.',
      );
    }

    vehicle.status = 'available';
    vehicle.currentPersonnelId = undefined;
    vehicle.currentWorkOrderId = undefined;
    vehicle.assignedAt = undefined;
    vehicle.updatedAt = new Date().toISOString();
    return vehicle;
  }

  private validateCreateInput(input: CreateVehicleInput): void {
    this.requiredText(input.plate, 'plate');
    this.requiredText(input.model, 'model');
    this.requiredText(input.region, 'region');
    if (input.latitude !== undefined)
      this.assertCoordinate(input.latitude, 'latitude');
    if (input.longitude !== undefined)
      this.assertCoordinate(input.longitude, 'longitude');
  }

  private assertCoordinate(value: number, fieldName: string): void {
    if (!Number.isFinite(value)) {
      throw new BadRequestException(`${fieldName} geçerli bir sayı olmalıdır.`);
    }
  }

  private requiredText(value: string, fieldName: string): string {
    if (!value?.trim()) {
      throw new BadRequestException(`${fieldName} zorunludur.`);
    }
    return value.trim();
  }
}
