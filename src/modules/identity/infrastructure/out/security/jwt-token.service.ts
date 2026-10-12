import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AccessTokenPayload } from '../../../../../shared/security/access-token.js';
import {
  type AccessTokenClaims,
  type OpaqueToken,
  TokenServicePort,
} from '../../../application/ports/token-service.port.js';

const OPAQUE_TOKEN_BYTES = 32;

/**
 * Access tokens are HS256 JWTs signed with the JwtModule configured by the
 * SecurityModule (secret and 15-minute expiry). Refresh tokens and email
 * links are random values stored as SHA-256 hashes.
 */
@Injectable()
export class JwtTokenService extends TokenServicePort {
  constructor(@Inject(JwtService) private readonly jwt: JwtService) {
    super();
  }

  issueAccessToken(claims: AccessTokenClaims): string {
    const payload: AccessTokenPayload = {
      sub: claims.userId,
      role: claims.role,
      ...(claims.orgId && { orgId: claims.orgId }),
    };
    return this.jwt.sign(payload);
  }

  generateOpaqueToken(): OpaqueToken {
    const value = randomBytes(OPAQUE_TOKEN_BYTES).toString('base64url');
    return { value, hash: this.hashOpaqueToken(value) };
  }

  hashOpaqueToken(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
