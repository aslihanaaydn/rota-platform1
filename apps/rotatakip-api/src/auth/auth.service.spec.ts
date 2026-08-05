import { JwtService } from '@nestjs/jwt';
import type { PersonnelRole } from '../personnel/personnel.types';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const originalEmail = process.env.AUTH_BOOTSTRAP_EMAIL;
  const originalPassword = process.env.AUTH_BOOTSTRAP_PASSWORD;
  let service: AuthService;

  beforeEach(async () => {
    process.env.AUTH_BOOTSTRAP_EMAIL = 'admin@example.com';
    process.env.AUTH_BOOTSTRAP_PASSWORD = 'strong-password';
    service = new AuthService(new JwtService({ secret: 'test-secret' }));
    await service.onModuleInit();
  });

  afterAll(() => {
    process.env.AUTH_BOOTSTRAP_EMAIL = originalEmail;
    process.env.AUTH_BOOTSTRAP_PASSWORD = originalPassword;
  });

  it('authenticates the bootstrap superadmin and returns a JWT', async () => {
    const result = await service.login({
      email: 'admin@example.com',
      password: 'strong-password',
    });

    expect(result.user.role).toBe('superadmin');
    expect(await service.verifyAccessToken(result.accessToken)).toMatchObject({
      email: 'admin@example.com',
    });
  });

  it.each<[PersonnelRole, PersonnelRole[]]>([
    ['personnel', ['personnel']],
    ['field_manager', ['personnel', 'field_manager']],
    ['province_manager', ['personnel', 'field_manager', 'province_manager']],
    [
      'region_manager',
      ['personnel', 'field_manager', 'province_manager', 'region_manager'],
    ],
    [
      'superadmin',
      [
        'personnel',
        'field_manager',
        'province_manager',
        'region_manager',
        'superadmin',
      ],
    ],
  ])('applies the role hierarchy for %s', (role, allowedRequirements) => {
    const roles: PersonnelRole[] = [
      'personnel',
      'field_manager',
      'province_manager',
      'region_manager',
      'superadmin',
    ];

    for (const requiredRole of roles) {
      expect(service.hasRequiredRole(role, [requiredRole])).toBe(
        allowedRequirements.includes(requiredRole),
      );
    }
  });
});
