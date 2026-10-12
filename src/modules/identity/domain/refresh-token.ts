export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** A replaced token is still accepted this long, for near-simultaneous tabs. */
export const REFRESH_TOKEN_REUSE_GRACE_MS = 30 * 1000;

export interface RefreshTokenProps {
  id: string;
  userId: string;
  /** Every rotation of one session shares the family. */
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  replacedAt: Date | null;
  revokedAt: Date | null;
}

export type RefreshTokenUse =
  /** Not replaced, revoked nor expired. */
  | 'valid'
  /** Replaced less than 30 seconds ago: accepted without revoking. */
  | 'reused_within_grace'
  /** Replaced more than 30 seconds ago: possible theft. */
  | 'reuse_detected'
  /** Revoked or expired. */
  | 'invalid';

/** Opaque refresh token, stored only as a hash. */
export class RefreshToken {
  private constructor(private readonly props: RefreshTokenProps) {}

  static issue(params: {
    id: string;
    userId: string;
    familyId: string;
    tokenHash: string;
    now: Date;
  }): RefreshToken {
    return new RefreshToken({
      id: params.id,
      userId: params.userId,
      familyId: params.familyId,
      tokenHash: params.tokenHash,
      expiresAt: new Date(params.now.getTime() + REFRESH_TOKEN_TTL_MS),
      replacedAt: null,
      revokedAt: null,
    });
  }

  static restore(props: RefreshTokenProps): RefreshToken {
    return new RefreshToken({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get userId(): string {
    return this.props.userId;
  }

  get familyId(): string {
    return this.props.familyId;
  }

  evaluateUse(now: Date): RefreshTokenUse {
    const { revokedAt, expiresAt, replacedAt } = this.props;
    if (revokedAt || expiresAt.getTime() <= now.getTime()) return 'invalid';
    if (!replacedAt) return 'valid';
    return now.getTime() - replacedAt.getTime() <= REFRESH_TOKEN_REUSE_GRACE_MS
      ? 'reused_within_grace'
      : 'reuse_detected';
  }

  toProps(): RefreshTokenProps {
    return { ...this.props };
  }
}
