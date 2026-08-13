import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../database/prisma.service';
import type { PersonnelRole } from '../personnel/personnel.types';
import type {
  AuthenticatedUser,
  CreatePersonnelUserInput,
  LoginInput,
  LoginResponse,
} from './auth-user.interface';

interface StoredUser extends AuthenticatedUser {
  passwordHash: string;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private readonly users = new Map<string, StoredUser>();
  private sequence = 0;

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma?: PrismaService,
  ) {}

  async onModuleInit(): Promise<void> {
    const email = process.env.AUTH_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    const password = process.env.AUTH_BOOTSTRAP_PASSWORD;

    if (!email || !password) {
      this.logger.warn(
        'Bootstrap admin account is not configured; login is unavailable.',
      );
      return;
    }

    if (this.prisma?.enabled) {
      await this.bootstrapDatabaseUsers(email, password);
      return;
    }

    this.users.set(email, {
      id: 'bootstrap_superadmin',
      email,
      fullName: 'Rota Platform Superadmin',
      role: 'superadmin',
      passwordHash: await bcrypt.hash(password, 12),
    });

    const personnelEmail =
      process.env.AUTH_BOOTSTRAP_PERSONNEL_EMAIL?.trim().toLowerCase();
    const personnelPassword = process.env.AUTH_BOOTSTRAP_PERSONNEL_PASSWORD;

    if (personnelEmail && personnelPassword) {
      this.users.set(personnelEmail, {
        id: 'bootstrap_personnel',
        email: personnelEmail,
        fullName: 'Personel',
        role: 'personnel',
        personnelId: 'bootstrap_personnel',
        region: 'Marmara',
        province: 'İstanbul',
        passwordHash: await bcrypt.hash(personnelPassword, 12),
      });
    }
  }

  async login(input: LoginInput): Promise<LoginResponse> {
    const email = input.email?.trim().toLowerCase();
    if (this.prisma?.enabled) {
      const user = email
        ? await this.prisma.user.findUnique({
            where: { email },
            include: {
              rotaPersonnelProfile: {
                include: { region: true, province: true },
              },
            },
          })
        : null;
      if (
        !user ||
        !input.password ||
        !(await bcrypt.compare(input.password, user.passwordHash))
      ) {
        throw new UnauthorizedException('Email or password is invalid.');
      }

      const authenticatedUser = this.toDatabaseAuthenticatedUser(user);
      const accessToken = await this.jwtService.signAsync(authenticatedUser);
      return { accessToken, user: authenticatedUser };
    }

    const user = email ? this.users.get(email) : undefined;

    if (
      !user ||
      !input.password ||
      !(await bcrypt.compare(input.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Email or password is invalid.');
    }

    const authenticatedUser = this.toAuthenticatedUser(user);
    const accessToken = await this.jwtService.signAsync(authenticatedUser);
    return { accessToken, user: authenticatedUser };
  }

  async createPersonnelUser(
    input: CreatePersonnelUserInput,
  ): Promise<AuthenticatedUser> {
    const email = this.normalizeEmail(input.email);
    this.assertEmailAvailable(email);
    if (input.password.length < 8) {
      throw new UnauthorizedException(
        'Initial password must contain at least 8 characters.',
      );
    }

    if (this.prisma?.enabled) {
      const scope = await this.ensureScope(input.region, input.province);
      const siteId = await this.ensureSiteScope(
        input.siteId,
        scope,
        input.role,
      );
      const user = await this.prisma.user.create({
        data: {
          email,
          username: await this.availableUsername(email),
          passwordHash: await bcrypt.hash(input.password, 12),
          role: this.toDatabaseRole(input.role),
          rotaPersonnelProfile: {
            create: {
              fullName: input.fullName.trim(),
              phone: input.phone?.trim() || null,
              regionId: scope.regionId,
              provinceId: scope.provinceId,
              siteId,
            },
          },
        },
        include: {
          rotaPersonnelProfile: {
            include: { region: true, province: true },
          },
        },
      });
      return this.toDatabaseAuthenticatedUser(user);
    }

    const user: StoredUser = {
      id: `user_${++this.sequence}`,
      email,
      fullName: input.fullName.trim(),
      role: input.role,
      personnelId: input.personnelId,
      region: input.region,
      province: input.province,
      siteId: input.siteId,
      passwordHash: await bcrypt.hash(input.password, 12),
    };
    this.users.set(email, user);
    return this.toAuthenticatedUser(user);
  }

  async updatePersonnelUser(
    userId: string,
    input: {
      email?: string;
      role?: PersonnelRole;
      region?: string;
      province?: string;
      siteId?: string;
    },
  ): Promise<AuthenticatedUser> {
    if (this.prisma?.enabled) {
      const existing = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          rotaPersonnelProfile: {
            include: { region: true, province: true },
          },
        },
      });
      if (!existing?.rotaPersonnelProfile) {
        throw new UnauthorizedException('Linked user account was not found.');
      }

      const region = input.region ?? existing.rotaPersonnelProfile.region.name;
      const province =
        input.province === undefined
          ? existing.rotaPersonnelProfile.province?.name
          : input.province || undefined;
      const scope = await this.ensureScope(region, province);
      const role = input.role ?? this.fromDatabaseRole(existing.role);
      const requestedSiteId =
        input.siteId === undefined
          ? existing.rotaPersonnelProfile.siteId
          : input.siteId;
      const siteId = await this.ensureSiteScope(requestedSiteId, scope, role);
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          email: input.email ? this.normalizeEmail(input.email) : undefined,
          role: input.role ? this.toDatabaseRole(input.role) : undefined,
          rotaPersonnelProfile: {
            update: {
              regionId: scope.regionId,
              provinceId: scope.provinceId,
              siteId,
            },
          },
        },
        include: {
          rotaPersonnelProfile: {
            include: { region: true, province: true },
          },
        },
      });
      return this.toDatabaseAuthenticatedUser(user);
    }

    const user = [...this.users.values()].find(
      (candidate) => candidate.id === userId,
    );
    if (!user) {
      throw new UnauthorizedException('Linked user account was not found.');
    }

    if (input.email !== undefined) {
      const email = this.normalizeEmail(input.email);
      if (email !== user.email) {
        this.assertEmailAvailable(email);
        this.users.delete(user.email);
        user.email = email;
        this.users.set(email, user);
      }
    }
    if (input.role !== undefined) user.role = input.role;
    if (input.region !== undefined) user.region = input.region;
    if (input.province !== undefined) user.province = input.province;
    if (input.siteId !== undefined) user.siteId = input.siteId || undefined;
    return this.toAuthenticatedUser(user);
  }

  async verifyAccessToken(accessToken: string): Promise<AuthenticatedUser> {
    try {
      const user =
        await this.jwtService.verifyAsync<AuthenticatedUser>(accessToken);
      if (!user.id || !user.email || !user.role)
        throw new Error('Token payload is incomplete.');
      return user;
    } catch {
      throw new UnauthorizedException('Session is invalid or expired.');
    }
  }

  hasRequiredRole(
    userRole: PersonnelRole,
    requiredRoles: PersonnelRole[],
  ): boolean {
    const hierarchy: PersonnelRole[] = [
      'personnel',
      'field_manager',
      'province_manager',
      'region_manager',
      'superadmin',
    ];
    const userLevel = hierarchy.indexOf(userRole);
    return requiredRoles.some((role) => userLevel >= hierarchy.indexOf(role));
  }

  private assertEmailAvailable(email: string): void {
    if (this.users.has(email))
      throw new UnauthorizedException('This email is already in use.');
  }

  private normalizeEmail(email: string): string {
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      throw new UnauthorizedException('A valid email address is required.');
    }
    return normalizedEmail;
  }

  private toAuthenticatedUser(user: StoredUser): AuthenticatedUser {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      personnelId: user.personnelId,
      region: user.region,
      province: user.province,
      siteId: user.siteId,
    };
  }

  private async bootstrapDatabaseUsers(
    adminEmail: string,
    adminPassword: string,
  ): Promise<void> {
    await this.upsertBootstrapUser(
      adminEmail,
      adminPassword,
      'superadmin',
      'Rota Platform Superadmin',
    );

    const personnelEmail =
      process.env.AUTH_BOOTSTRAP_PERSONNEL_EMAIL?.trim().toLowerCase();
    const personnelPassword = process.env.AUTH_BOOTSTRAP_PERSONNEL_PASSWORD;
    if (personnelEmail && personnelPassword) {
      await this.upsertBootstrapUser(
        personnelEmail,
        personnelPassword,
        'personnel',
        'Personel',
        'Marmara',
        'İstanbul',
      );
    }
  }

  private async upsertBootstrapUser(
    email: string,
    password: string,
    role: PersonnelRole,
    fullName: string,
    region = 'Marmara',
    province?: string,
  ): Promise<void> {
    if (!this.prisma) return;
    const existing = await this.prisma.user.findUnique({ where: { email } });
    const passwordHash = await bcrypt.hash(password, 12);
    const user = existing
      ? await this.prisma.user.update({
          where: { id: existing.id },
          data: { passwordHash, role: this.toDatabaseRole(role) },
        })
      : await this.prisma.user.create({
          data: {
            email,
            username: await this.availableUsername(email),
            passwordHash,
            role: this.toDatabaseRole(role),
          },
        });

    if (role === 'superadmin') return;
    const scope = await this.ensureScope(region, province);
    await this.prisma.rotaPersonnelProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        fullName,
        regionId: scope.regionId,
        provinceId: scope.provinceId,
      },
      update: {
        fullName,
        regionId: scope.regionId,
        provinceId: scope.provinceId,
      },
    });
  }

  private async ensureScope(
    regionName: string,
    provinceName?: string,
  ): Promise<{ regionId: string; provinceId?: string }> {
    if (!this.prisma) throw new Error('Database is unavailable.');
    const normalizedRegion = regionName.trim();
    const regionCode = this.scopeCode(normalizedRegion);
    const region = await this.prisma.rotaRegion.upsert({
      where: { code: regionCode },
      create: {
        name: normalizedRegion,
        code: regionCode,
      },
      update: {},
    });
    if (!provinceName?.trim()) return { regionId: region.id };

    const normalizedProvince = provinceName.trim();
    const provinceCode = this.scopeCode(normalizedProvince);
    const province = await this.prisma.rotaProvince.upsert({
      where: {
        regionId_code: { regionId: region.id, code: provinceCode },
      },
      create: {
        regionId: region.id,
        name: normalizedProvince,
        code: provinceCode,
      },
      update: {},
    });
    return { regionId: region.id, provinceId: province.id };
  }

  private async ensureSiteScope(
    siteId: string | null | undefined,
    scope: { regionId: string; provinceId?: string },
    role: PersonnelRole,
  ): Promise<string | null> {
    if (!this.prisma) throw new Error('Database is unavailable.');
    const normalizedSiteId = siteId?.trim() || null;
    if (!normalizedSiteId) {
      if (role === 'field_manager') {
        throw new BadRequestException(
          'Field managers must be assigned to a site.',
        );
      }
      return null;
    }

    const site = await this.prisma.rotaSite.findUnique({
      where: { id: normalizedSiteId },
      select: { regionId: true, provinceId: true },
    });
    if (
      !site ||
      site.regionId !== scope.regionId ||
      (scope.provinceId !== undefined && site.provinceId !== scope.provinceId)
    ) {
      throw new BadRequestException(
        'Selected site must belong to the personnel region and province.',
      );
    }
    return normalizedSiteId;
  }

  private scopeCode(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toUpperCase();
  }

  private async availableUsername(email: string): Promise<string> {
    if (!this.prisma) return email.split('@')[0];
    const base = email
      .split('@')[0]
      .replace(/[^a-z0-9_.-]/gi, '_')
      .slice(0, 40);
    let candidate = base || 'rotatakip_user';
    let suffix = 1;
    while (
      await this.prisma.user.findUnique({ where: { username: candidate } })
    ) {
      candidate = `${base}_${suffix++}`;
    }
    return candidate;
  }

  private toDatabaseRole(role: PersonnelRole) {
    return role === 'personnel' ? ('user' as const) : role;
  }

  private fromDatabaseRole(role: string): PersonnelRole {
    if (role === 'user') return 'personnel';
    if (role === 'admin') return 'superadmin';
    return role as PersonnelRole;
  }

  private toDatabaseAuthenticatedUser(user: {
    id: string;
    email: string;
    username: string;
    role: string;
    rotaPersonnelProfile: null | {
      id: string;
      fullName: string;
      region: { name: string };
      province: null | { name: string };
      siteId: string | null;
      isGlobalScope: boolean;
    };
  }): AuthenticatedUser {
    const role = this.fromDatabaseRole(user.role);
    return {
      id: user.id,
      email: user.email,
      fullName:
        user.rotaPersonnelProfile?.fullName ??
        this.displayNameFromEmail(user.email, user.username),
      role,
      personnelId: user.rotaPersonnelProfile?.id,
      region: user.rotaPersonnelProfile?.region.name,
      province: user.rotaPersonnelProfile?.province?.name,
      siteId: user.rotaPersonnelProfile?.siteId ?? undefined,
      globalScope: user.rotaPersonnelProfile?.isGlobalScope ?? false,
    };
  }

  private displayNameFromEmail(email: string, username: string): string {
    const source = email.split('@')[0]?.split('.')[0] || username;
    return source
      .split(/[._-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toLocaleUpperCase('tr-TR') + part.slice(1))
      .join(' ');
  }
}
