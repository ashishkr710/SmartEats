export interface JwtPayload {
  sub: string;       // user ID
  email: string;
  role: string;
  jti: string;       // JWT ID for revocation
  family: string;    // refresh token family
  iat?: number;
  exp?: number;
}
