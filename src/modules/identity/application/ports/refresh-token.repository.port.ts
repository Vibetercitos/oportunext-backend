import type { RefreshToken } from '../../domain/refresh-token.js';

export abstract class RefreshTokenRepositoryPort {
  abstract insert(token: RefreshToken): Promise<void>;
  abstract findByHash(tokenHash: string): Promise<RefreshToken | null>;
  /**
   * Marks the token as replaced only if it was not replaced yet. Returns false
   * when another request already rotated it.
   */
  abstract markReplaced(id: string, at: Date): Promise<boolean>;
  abstract revokeFamily(familyId: string, at: Date): Promise<void>;
  abstract revokeAllForUsers(userIds: string[], at: Date): Promise<void>;
}
