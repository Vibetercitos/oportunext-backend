import type { Role } from '../../../../shared/domain/role.js';

export interface AccessTokenClaims {
  userId: string;
  role: Role;
  orgId: string | null;
}

export interface OpaqueToken {
  /** Sent to the client; never stored. */
  value: string;
  /** Stored in the database. */
  hash: string;
}

export abstract class TokenServicePort {
  abstract issueAccessToken(claims: AccessTokenClaims): string;
  /** Random token for refresh tokens and email links. */
  abstract generateOpaqueToken(): OpaqueToken;
  abstract hashOpaqueToken(value: string): string;
}
