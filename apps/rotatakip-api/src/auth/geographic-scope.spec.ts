import type { AuthenticatedUser } from './auth-user.interface';
import { canAccessGeographicScope } from './geographic-scope';

const user = (
  role: AuthenticatedUser['role'],
  region = 'Marmara',
  province = 'Istanbul',
  siteId = 'site-1',
): AuthenticatedUser => ({
  id: role,
  email: `${role}@example.com`,
  role,
  region,
  province,
  siteId,
});

describe('canAccessGeographicScope', () => {
  it('allows superadmins to access every scope', () => {
    expect(
      canAccessGeographicScope(user('superadmin'), 'Aegean', 'Izmir'),
    ).toBe(true);
  });

  it.each([
    'region_manager',
    'province_manager',
    'field_manager',
    'personnel',
  ] as const)(
    'allows %s with explicit global scope to access every region',
    (role) => {
      expect(
        canAccessGeographicScope(
          { ...user(role), globalScope: true },
          'Eastern Anatolia',
          'Erzurum',
          'site-99',
        ),
      ).toBe(true);
    },
  );

  it('does not infer global scope from a demo email address', () => {
    expect(
      canAccessGeographicScope(
        { ...user('personnel'), email: 'emir.personel@rota.demo' },
        'Aegean',
        'Izmir',
      ),
    ).toBe(false);
  });

  it('limits region managers to their region', () => {
    expect(
      canAccessGeographicScope(user('region_manager'), 'Marmara', 'Kocaeli'),
    ).toBe(true);
    expect(
      canAccessGeographicScope(user('region_manager'), 'Aegean', 'Izmir'),
    ).toBe(false);
  });

  it('limits ordinary personnel to their assigned site', () => {
    expect(
      canAccessGeographicScope(
        user('personnel'),
        'Marmara',
        'Istanbul',
        'site-1',
      ),
    ).toBe(true);
    expect(
      canAccessGeographicScope(
        user('personnel'),
        'Marmara',
        'Istanbul',
        'site-2',
      ),
    ).toBe(false);
  });

  it('limits province managers to their province', () => {
    expect(
      canAccessGeographicScope(
        user('province_manager'),
        'Marmara',
        'Istanbul',
      ),
    ).toBe(true);
    expect(
      canAccessGeographicScope(
        user('province_manager'),
        'Marmara',
        'Kocaeli',
      ),
    ).toBe(false);
  });

  it('limits field managers to their assigned site', () => {
    expect(
      canAccessGeographicScope(
        user('field_manager'),
        'Marmara',
        'Istanbul',
        'site-1',
      ),
    ).toBe(true);
    expect(
      canAccessGeographicScope(
        user('field_manager'),
        'Marmara',
        'Istanbul',
        'site-2',
      ),
    ).toBe(false);
  });
});
