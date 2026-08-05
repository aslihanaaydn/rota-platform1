import type { AuthenticatedUser } from './auth-user.interface';
import { canAccessGeographicScope } from './geographic-scope';

const user = (
  role: AuthenticatedUser['role'],
  region = 'Marmara',
  province = 'Istanbul',
): AuthenticatedUser => ({
  id: role,
  email: `${role}@example.com`,
  role,
  region,
  province,
});

describe('canAccessGeographicScope', () => {
  it('allows superadmins to access every scope', () => {
    expect(
      canAccessGeographicScope(user('superadmin'), 'Aegean', 'Izmir'),
    ).toBe(true);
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

  it.each(['field_manager', 'province_manager'] as const)(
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
});
