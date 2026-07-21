import type { UserRole } from '../../users/entities/user-profile.entity';

/**
 * JWT token payload — must match auth-service's JwtPayload exactly.
 */
export interface JwtPayload {
  sub: string;       // User ID
  email: string;
  role: UserRole;
  jti: string;       // Unique token ID (for revocation)
  family: string;    // Token family (for refresh rotation detection)
  iat?: number;
  exp?: number;
}
