import type { AuthenticatedUser } from './auth-user.interface';

export function canAccessGeographicScope(
  user: AuthenticatedUser,
  region: string,
  province: string,
  siteId?: string,
): boolean {
  if (user.role === 'superadmin') return true;
  if (user.role === 'personnel' && user.globalScope) return true;
  if (!user.region || user.region !== region) return false;
  if (user.role === 'region_manager') return true;
  if (user.role === 'personnel') {
    if (user.siteId) return Boolean(siteId && user.siteId === siteId);
    if (user.province) return user.province === province;
    return true;
  }
  if (user.role === 'field_manager') {
    return Boolean(user.siteId && siteId && user.siteId === siteId);
  }
  return Boolean(user.province && user.province === province);
}
