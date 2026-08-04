import { Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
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

  constructor(private readonly jwtService: JwtService) {}

  async onModuleInit(): Promise<void> {
    const email = process.env.AUTH_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    const password = process.env.AUTH_BOOTSTRAP_PASSWORD;

    if (!email || !password) {
      this.logger.warn('Bootstrap admin account is not configured; login is unavailable.');
      return;
    }

    this.users.set(email, {
      id: 'bootstrap_region_manager',
      email,
      role: 'region_manager',
      region: 'Marmara',
      passwordHash: await bcrypt.hash(password, 12),
    });

    const personnelEmail = process.env.AUTH_BOOTSTRAP_PERSONNEL_EMAIL?.trim().toLowerCase();
    const personnelPassword = process.env.AUTH_BOOTSTRAP_PERSONNEL_PASSWORD;

    if (personnelEmail && personnelPassword) {
      this.users.set(personnelEmail, {
        id: 'bootstrap_personnel',
        email: personnelEmail,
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
    const user = email ? this.users.get(email) : undefined;

    if (!user || !input.password || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedException('Email or password is invalid.');
    }

    const authenticatedUser = this.toAuthenticatedUser(user);
    const accessToken = await this.jwtService.signAsync(authenticatedUser);
    return { accessToken, user: authenticatedUser };
  }

  async createPersonnelUser(input: CreatePersonnelUserInput): Promise<AuthenticatedUser> {
    const email = this.normalizeEmail(input.email);
    this.assertEmailAvailable(email);
    if (input.password.length < 8) {
      throw new UnauthorizedException('Initial password must contain at least 8 characters.');
    }

    const user: StoredUser = {
      id: `user_${++this.sequence}`,
      email,
      role: input.role,
      personnelId: input.personnelId,
      region: input.region,
      province: input.province,
      passwordHash: await bcrypt.hash(input.password, 12),
    };
    this.users.set(email, user);
    return this.toAuthenticatedUser(user);
  }

  async updatePersonnelUser(
    userId: string,
    input: { email?: string; role?: PersonnelRole; region?: string; province?: string },
  ): Promise<AuthenticatedUser> {
    const user = [...this.users.values()].find((candidate) => candidate.id === userId);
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
    return this.toAuthenticatedUser(user);
  }

  async verifyAccessToken(accessToken: string): Promise<AuthenticatedUser> {
    try {
      const user = await this.jwtService.verifyAsync<AuthenticatedUser>(accessToken);
      if (!user.id || !user.email || !user.role) throw new Error('Token payload is incomplete.');
      return user;
    } catch {
      throw new UnauthorizedException('Session is invalid or expired.');
    }
  }

  hasRequiredRole(userRole: PersonnelRole, requiredRoles: PersonnelRole[]): boolean {
    const hierarchy: PersonnelRole[] = ['personnel', 'province_manager', 'region_manager', 'superadmin'];
    const userLevel = hierarchy.indexOf(userRole);
    return requiredRoles.some((role) => userLevel >= hierarchy.indexOf(role));
  }

  private assertEmailAvailable(email: string): void {
    if (this.users.has(email)) throw new UnauthorizedException('This email is already in use.');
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
      role: user.role,
      personnelId: user.personnelId,
      region: user.region,
      province: user.province,
    };
  }
}
