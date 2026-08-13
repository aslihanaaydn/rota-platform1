export const PERSONNEL_ROLES = [
  'personnel',
  'field_manager',
  'province_manager',
  'region_manager',
  'superadmin',
] as const;

export type PersonnelRole = (typeof PERSONNEL_ROLES)[number];

export const PERSONNEL_AVAILABILITY_STATUSES = [
  'available',
  'busy',
  'paused',
  'offline',
] as const;

export type PersonnelAvailabilityStatus =
  (typeof PERSONNEL_AVAILABILITY_STATUSES)[number];

export interface Personnel {
  id: string;
  userId: string;
  fullName: string;
  phone?: string;
  email: string;
  role: PersonnelRole;
  region: string;
  province?: string;
  siteId?: string;
  globalScope?: boolean;
  availabilityStatus: PersonnelAvailabilityStatus;
  qualifications?: Array<{
    code: string;
    title: string;
    expiresAt?: string;
    verifiedAt?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePersonnelInput {
  fullName: string;
  phone?: string;
  email: string;
  initialPassword: string;
  role: PersonnelRole;
  region: string;
  province?: string;
  siteId?: string;
}

export interface UpdatePersonnelInput {
  fullName?: string;
  phone?: string;
  email?: string;
  role?: PersonnelRole;
  region?: string;
  province?: string;
  siteId?: string;
}

export interface UpdatePersonnelAvailabilityInput {
  availabilityStatus: PersonnelAvailabilityStatus;
}
