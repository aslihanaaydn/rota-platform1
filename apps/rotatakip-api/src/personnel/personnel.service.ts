import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import { canAccessGeographicScope } from '../auth/geographic-scope';
import { PrismaService } from '../database/prisma.service';
import type {
  CreatePersonnelInput,
  Personnel,
  PersonnelAvailabilityStatus,
  PersonnelRole,
  UpdatePersonnelAvailabilityInput,
  UpdatePersonnelInput,
} from './personnel.types';
import {
  PERSONNEL_AVAILABILITY_STATUSES,
  PERSONNEL_ROLES,
} from './personnel.types';

@Injectable()
export class PersonnelService implements OnModuleInit {
  // This temporary store will be replaced by the persistence layer.
  private readonly personnel = new Map<string, Personnel>();
  private sequence = 0;

  constructor(
    private readonly authService: AuthService,
    private readonly prisma?: PrismaService,
  ) {}

  onModuleInit(): void {
    if (this.prisma?.enabled) return;
    const now = new Date().toISOString();
    this.personnel.set('bootstrap_personnel', {
      id: 'bootstrap_personnel',
      userId: 'bootstrap_personnel',
      fullName: 'Personel',
      email:
        process.env.AUTH_BOOTSTRAP_PERSONNEL_EMAIL?.trim().toLowerCase() ??
        'personel@example.com',
      role: 'personnel',
      region: 'Marmara',
      province: 'İstanbul',
      availabilityStatus: 'available',
      createdAt: now,
      updatedAt: now,
    });
  }

  async findAll(
    filters?: {
      region?: string;
      province?: string;
      availabilityStatus?: PersonnelAvailabilityStatus;
    },
    actor?: AuthenticatedUser,
  ): Promise<Personnel[]> {
    if (
      filters?.availabilityStatus &&
      !PERSONNEL_AVAILABILITY_STATUSES.includes(filters.availabilityStatus)
    ) {
      throw new BadRequestException('Invalid personnel availability status.');
    }
    if (this.prisma?.enabled) {
      const records = await this.prisma.rotaPersonnelProfile.findMany({
        where: {
          region: filters?.region ? { name: filters.region } : undefined,
          province: filters?.province ? { name: filters.province } : undefined,
          availabilityStatus: filters?.availabilityStatus,
        },
        include: {
          user: true,
          region: true,
          province: true,
          qualifications: true,
        },
        orderBy: { fullName: 'asc' },
      });
      return records
        .map((record) => this.toPersonnel(record))
        .filter((person) => !actor || this.canAccess(person, actor));
    }

    return [...this.personnel.values()]
      .filter((person) => !filters?.region || person.region === filters.region)
      .filter(
        (person) => !filters?.province || person.province === filters.province,
      )
      .filter(
        (person) =>
          !filters?.availabilityStatus ||
          person.availabilityStatus === filters.availabilityStatus,
      )
      .filter((person) => !actor || this.canAccess(person, actor))
      .sort((left, right) => left.fullName.localeCompare(right.fullName, 'tr'));
  }

  async findOne(id: string, actor?: AuthenticatedUser): Promise<Personnel> {
    if (this.prisma?.enabled) {
      const record = await this.prisma.rotaPersonnelProfile.findUnique({
        where: { id },
        include: {
          user: true,
          region: true,
          province: true,
          qualifications: true,
        },
      });
      if (!record) throw new NotFoundException('Personnel was not found.');
      const person = this.toPersonnel(record);
      this.assertCanAccess(person, actor);
      return person;
    }

    const person = this.personnel.get(id);
    if (!person) throw new NotFoundException('Personnel was not found.');
    this.assertCanAccess(person, actor);
    return person;
  }

  async create(input: CreatePersonnelInput): Promise<Personnel> {
    this.validateCreateInput(input);
    const now = new Date().toISOString();
    const personnelId = `personnel_${++this.sequence}`;
    const user = await this.authService.createPersonnelUser({
      personnelId: this.prisma?.enabled ? undefined : personnelId,
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      password: input.initialPassword,
      role: input.role,
      region: input.region.trim(),
      province: input.province?.trim() || undefined,
      siteId: input.siteId?.trim() || undefined,
    });
    if (this.prisma?.enabled && user.personnelId) {
      return this.findOne(user.personnelId);
    }
    const person: Personnel = {
      id: personnelId,
      userId: user.id,
      fullName: input.fullName.trim(),
      phone: input.phone?.trim() || undefined,
      email: user.email,
      role: input.role,
      region: input.region.trim(),
      province: input.province?.trim() || undefined,
      siteId: input.siteId?.trim() || undefined,
      availabilityStatus: 'available',
      createdAt: now,
      updatedAt: now,
    };
    this.personnel.set(person.id, person);
    return person;
  }

  async update(id: string, input: UpdatePersonnelInput): Promise<Personnel> {
    const person = await this.findOne(id);
    if (input.role && !PERSONNEL_ROLES.includes(input.role))
      throw new BadRequestException('Invalid personnel role.');

    if (this.prisma?.enabled) {
      if (
        input.email !== undefined ||
        input.role !== undefined ||
        input.region !== undefined ||
        input.province !== undefined ||
        input.siteId !== undefined
      ) {
        await this.authService.updatePersonnelUser(person.userId, {
          email: input.email,
          role: input.role,
          region: input.region,
          province: input.province,
          siteId: input.siteId,
        });
      }
      await this.prisma.rotaPersonnelProfile.update({
        where: { id },
        data: {
          fullName:
            input.fullName === undefined
              ? undefined
              : this.requiredText(input.fullName, 'fullName'),
          phone:
            input.phone === undefined
              ? undefined
              : this.requiredText(input.phone, 'phone'),
        },
      });
      return this.findOne(id);
    }

    if (input.fullName !== undefined)
      person.fullName = this.requiredText(input.fullName, 'fullName');
    if (input.phone !== undefined)
      person.phone = this.requiredText(input.phone, 'phone');
    if (
      input.email !== undefined ||
      input.role !== undefined ||
      input.region !== undefined ||
      input.province !== undefined ||
      input.siteId !== undefined
    ) {
      const user = await this.authService.updatePersonnelUser(person.userId, {
        email: input.email,
        role: input.role,
        region: input.region,
        province: input.province,
        siteId: input.siteId,
      });
      person.email = user.email;
    }
    if (input.role !== undefined) person.role = input.role;
    if (input.region !== undefined)
      person.region = this.requiredText(input.region, 'region');
    if (input.province !== undefined)
      person.province = input.province.trim() || undefined;
    if (input.siteId !== undefined)
      person.siteId = input.siteId.trim() || undefined;
    person.updatedAt = new Date().toISOString();
    return person;
  }

  async updateAvailability(
    id: string,
    input: UpdatePersonnelAvailabilityInput,
    actor: AuthenticatedUser,
  ): Promise<Personnel> {
    if (actor.role === 'field_manager') {
      throw new ForbiddenException(
        'Field managers have read-only personnel access.',
      );
    }
    if (!PERSONNEL_AVAILABILITY_STATUSES.includes(input.availabilityStatus)) {
      throw new BadRequestException('Invalid personnel availability status.');
    }
    const person = await this.findOne(id);
    if (actor.role === 'personnel' && actor.personnelId !== person.id) {
      throw new ForbiddenException(
        'Personnel can only update their own availability.',
      );
    }
    if (actor.role !== 'personnel') this.assertCanAccess(person, actor);
    if (this.prisma?.enabled) {
      await this.prisma.rotaPersonnelProfile.update({
        where: { id },
        data: { availabilityStatus: input.availabilityStatus },
      });
      return this.findOne(id);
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
    if (!PERSONNEL_ROLES.includes(input.role))
      throw new BadRequestException('Invalid personnel role.');
  }

  private canAccess(person: Personnel, actor: AuthenticatedUser): boolean {
    if (actor.role === 'personnel') {
      return Boolean(actor.personnelId && actor.personnelId === person.id);
    }
    return canAccessGeographicScope(
      actor,
      person.region,
      person.province ?? '',
      person.siteId,
    );
  }

  private assertCanAccess(person: Personnel, actor?: AuthenticatedUser): void {
    if (actor && !this.canAccess(person, actor)) {
      throw new ForbiddenException(
        'Personnel is outside the authenticated geographic scope.',
      );
    }
  }

  private requiredText(value: string, fieldName: string): string {
    if (!value?.trim())
      throw new BadRequestException(`${fieldName} is required.`);
    return value.trim();
  }

  private toPersonnel(record: {
    id: string;
    userId: string;
    fullName: string;
    phone: string | null;
    availabilityStatus: string;
    isGlobalScope: boolean;
    createdAt: Date;
    updatedAt: Date;
    user: { email: string; role: string };
    region: { name: string };
    province: { name: string } | null;
    siteId: string | null;
    qualifications?: Array<{
      code: string;
      title: string;
      expiresAt: Date | null;
      verifiedAt: Date | null;
    }>;
  }): Personnel {
    const role: PersonnelRole =
      record.user.role === 'user'
        ? 'personnel'
        : record.user.role === 'admin'
          ? 'superadmin'
          : (record.user.role as PersonnelRole);
    return {
      id: record.id,
      userId: record.userId,
      fullName: record.fullName,
      phone: record.phone ?? undefined,
      email: record.user.email,
      role,
      region: record.region.name,
      province: record.province?.name,
      siteId: record.siteId ?? undefined,
      globalScope: record.isGlobalScope,
      availabilityStatus:
        record.availabilityStatus as PersonnelAvailabilityStatus,
      qualifications: record.qualifications?.map((qualification) => ({
        code: qualification.code,
        title: qualification.title,
        expiresAt: qualification.expiresAt?.toISOString(),
        verifiedAt: qualification.verifiedAt?.toISOString(),
      })),
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }
}
