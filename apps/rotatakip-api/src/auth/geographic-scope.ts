import type { AuthenticatedUser } from './auth-user.interface';

const GLOBAL_DEMO_PERSONNEL_EMAILS = new Set([
  'emir.personel@rota.demo',
  'sima.personel@rota.demo',
  'asli.personel@rota.demo',
]);

export function isGlobalDemoPersonnel(user: AuthenticatedUser): boolean {
  return (
    user.role === 'personnel' &&
    GLOBAL_DEMO_PERSONNEL_EMAILS.has(user.email.trim().toLowerCase())
  );
}

export function canAccessGeographicScope(
  user: AuthenticatedUser,
  region: string,
  province: string,
  siteId?: string,
): boolean {
  if (user.role === 'superadmin') return true;
  if (isGlobalDemoPersonnel(user)) return true;
  if (!user.region || user.region !== region) return false;
  if (user.role === 'region_manager' || user.role === 'personnel') return true;
  if (user.role === 'field_manager') {
    return Boolean(user.siteId && siteId && user.siteId === siteId);
  }
  return Boolean(user.province && user.province === province);
}
