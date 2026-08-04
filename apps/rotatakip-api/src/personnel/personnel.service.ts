import { BadRequestException, ForbiddenException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import type {
  CreatePersonnelInput,
  Personnel,
  PersonnelAvailabilityStatus,
  PersonnelRole,
  UpdatePersonnelAvailabilityInput,
  UpdatePersonnelInput,
} from './personnel.types';
import { PERSONNEL_AVAILABILITY_STATUSES, PERSONNEL_ROLES } from './personnel.types';

@Injectable()
export class PersonnelService implements OnModuleInit {
  // This temporary store will be replaced by the persistence layer.
  private readonly personnel = new Map<string, Personnel>();
  private sequence = 0;

  constructor(private readonly authService: AuthService) {}

  onModuleInit(): void {
    const now = new Date().toISOString();
    this.personnel.set('bootstrap_personnel', {
      id: 'bootstrap_personnel',
      userId: 'bootstrap_personnel',
      fullName: 'Personel',
      email: process.env.AUTH_BOOTSTRAP_PERSONNEL_EMAIL?.trim().toLowerCase() ?? 'personel@example.com',
      role: 'personnel',
      region: 'Marmara',
      province: 'İstanbul',
      availabilityStatus: 'available',
      createdAt: now,
      updatedAt: now,
    });
  }

  findAll(filters?: {
    region?: string;
    province?: string;
    availabilityStatus?: PersonnelAvailabilityStatus;
  }): Personnel[] {
    if (filters?.availabilityStatus && !PERSONNEL_AVAILABILITY_STATUSES.includes(filters.availabilityStatus)) {
      throw new BadRequestException('Invalid personnel availability status.');
    }
    return [...this.personnel.values()]
      .filter((person) => !filters?.region || person.region === filters.region)
      .filter((person) => !filters?.province || person.province === filters.province)
      .filter((person) => !filters?.availabilityStatus || person.availabilityStatus === filters.availabilityStatus)
      .sort((left, right) => left.fullName.localeCompare(right.fullName, 'tr'));
  }

  findOne(id: string): Personnel {
    const person = this.personnel.get(id);
    if (!person) throw new NotFoundException('Personnel was not found.');
    return person;
  }

  async create(input: CreatePersonnelInput): Promise<Personnel> {
    this.validateCreateInput(input);
    const now = new Date().toISOString();
    const personnelId = `personnel_${++this.sequence}`;
    const user = await this.authService.createPersonnelUser({
      personnelId,
      email: input.email,
      password: input.initialPassword,
      role: input.role,
      region: input.region.trim(),
      province: input.province?.trim() || undefined,
    });
    const person: Personnel = {
      id: personnelId,
      userId: user.id,
      fullName: input.fullName.trim(),
      phone: input.phone?.trim() || undefined,
      email: user.email,
      role: input.role,
      region: input.region.trim(),
      province: input.province?.trim() || undefined,
      availabilityStatus: 'available',
      createdAt: now,
      updatedAt: now,
    };
    this.personnel.set(person.id, person);
    return person;
  }

  async update(id: string, input: UpdatePersonnelInput): Promise<Personnel> {
    const person = this.findOne(id);
    if (input.role && !PERSONNEL_ROLES.includes(input.role)) throw new BadRequestException('Invalid personnel role.');

    if (input.fullName !== undefined) person.fullName = this.requiredText(input.fullName, 'fullName');
    if (input.phone !== undefined) person.phone = this.requiredText(input.phone, 'phone');
    if (
      input.email !== undefined ||
      input.role !== undefined ||
      input.region !== undefined ||
      input.province !== undefined
    ) {
      const user = await this.authService.updatePersonnelUser(person.userId, {
        email: input.email,
        role: input.role,
        region: input.region,
        province: input.province,
      });
      person.email = user.email;
    }
    if (input.role !== undefined) person.role = input.role;
    if (input.region !== undefined) person.region = this.requiredText(input.region, 'region');
    if (input.province !== undefined) person.province = input.province.trim() || undefined;
    person.updatedAt = new Date().toISOString();
    return person;
  }

  updateAvailability(
    id: string,
    input: UpdatePersonnelAvailabilityInput,
    actor: AuthenticatedUser,
  ): Personnel {
    if (!PERSONNEL_AVAILABILITY_STATUSES.includes(input.availabilityStatus)) {
      throw new BadRequestException('Invalid personnel availability status.');
    }
    const person = this.findOne(id);
    if (actor.role === 'personnel' && actor.personnelId !== person.id) {
      throw new ForbiddenException('Personnel can only update their own availability.');
    }
    person.availabilityStatus = input.availabilityStatus;
    person.updatedAt = new Date().toISOString();
    return person;
  }

  private validateCreateInput(input: CreatePersonnelInput): void {
    this.requiredText(input.fullName, 'fullName');
    this.requiredText(input.email, 'email');
    this.requiredText(input.initialPassword, 'initialPassword');
    this.requiredText(input.region, 'region');
    if (!PERSONNEL_ROLES.includes(input.role)) throw new BadRequestException('Invalid personnel role.');
  }

  private requiredText(value: string, fieldName: string): string {
    if (!value?.trim()) throw new BadRequestException(`${fieldName} is required.`);
    return value.trim();
  }
}
