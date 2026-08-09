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

  it.each(['emir', 'sima', 'asli'])(
    'allows the built-in %s personnel account to access every demo region',
    (member) => {
      const demoPersonnel = {
        ...user('personnel'),
        email: `${member}.personel@rota.demo`,
      };
      expect(
        canAccessGeographicScope(
          demoPersonnel,
          'Doğu Anadolu',
          'Erzurum',
          'site-99',
        ),
      ).toBe(true);
    },
  );

  it('does not grant global scope to arbitrary demo-domain personnel', () => {
    const regularPersonnel = {
      ...user('personnel'),
      email: 'another.personel@rota.demo',
    };
    expect(canAccessGeographicScope(regularPersonnel, 'Ege', 'İzmir')).toBe(
      false,
    );
  });

  it.each(['region_manager', 'personnel'] as const)(
    'limits %s to their region',
    (role) => {
      expect(canAccessGeographicScope(user(role), 'Marmara', 'Kocaeli')).toBe(
        true,
      );
      expect(canAccessGeographicScope(user(role), 'Aegean', 'Izmir')).toBe(
        false,
      );
    },
  );

  it.each(['province_manager'] as const)(
    'limits %s to their province',
    (role) => {
      expect(canAccessGeographicScope(user(role), 'Marmara', 'Istanbul')).toBe(
        true,
      );
      expect(canAccessGeographicScope(user(role), 'Marmara', 'Kocaeli')).toBe(
        false,
      );
      expect(canAccessGeographicScope(user(role), 'Aegean', 'Izmir')).toBe(
        false,
      );
    },
  );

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
