import type { AuthenticatedUser } from './auth-user.interface';

export function canAccessGeographicScope(
  user: AuthenticatedUser,
  region: string,
  province: string,
): boolean {
  if (user.role === 'superadmin') return true;
  if (!user.region || user.region !== region) return false;
  if (user.role === 'region_manager' || user.role === 'personnel') return true;
  return Boolean(user.province && user.province === province);
}
