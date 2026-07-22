/**
 * JWT payload — must match auth-service's JwtPayload exactly.
 */
export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  jti: string;
  family: string;
  iat?: number;
  exp?: number;
}
