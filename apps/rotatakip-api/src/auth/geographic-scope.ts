import type { AuthenticatedUser } from './auth-user.interface';

export function canAccessGeographicScope(
  user: AuthenticatedUser,
  region: string,
  province: string,
  siteId?: string,
): boolean {
  if (user.role === 'superadmin') return true;
  if (!user.region || user.region !== region) return false;
  if (user.role === 'region_manager' || user.role === 'personnel') return true;
  if (user.role === 'field_manager') {
    return Boolean(user.siteId && siteId && user.siteId === siteId);
  }
  return Boolean(user.province && user.province === province);
}
