import type { PersonnelRole } from '../personnel/personnel.types';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName?: string;
  role: PersonnelRole;
  personnelId?: string;
  region?: string;
  province?: string;
  siteId?: string;
  globalScope?: boolean;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthenticatedUser;
}

export interface CreatePersonnelUserInput {
  personnelId?: string;
  fullName: string;
  phone?: string;
  email: string;
  password: string;
  role: PersonnelRole;
  region: string;
  province?: string;
  siteId?: string;
}
