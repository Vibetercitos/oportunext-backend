export abstract class PasswordHasherPort {
  abstract hash(plain: string): Promise<string>;
  /**
   * When `hash` is null (unknown email or account without password) the
   * adapter still compares against a dummy hash, so the response time does not
   * reveal whether the account exists.
   */
  abstract verify(plain: string, hash: string | null): Promise<boolean>;
}
