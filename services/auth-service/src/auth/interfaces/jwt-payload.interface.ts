export interface JwtPayload {
  /** User ID (subject) */
  sub: string;
  /** User email */
  email: string;
  /** User role */
  role: string;
  /** JWT unique ID (for blacklisting) */
  jti: string;
  /** Token family (for rotation tracking) */
  family: string;
  /** Issued at */
  iat?: number;
  /** Expiry */
  exp?: number;
}
