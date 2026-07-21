import { SetMetadata } from '@nestjs/common';
import { ROLES_KEY } from '../guards/roles.guard';
import type { UserRole } from '../../users/entities/user-profile.entity';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
