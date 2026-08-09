import { SetMetadata } from '@nestjs/common';
import type { PersonnelRole } from '../personnel/personnel.types';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: PersonnelRole[]) =>
  SetMetadata(ROLES_KEY, roles);
