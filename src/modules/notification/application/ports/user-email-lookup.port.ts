export abstract class UserEmailLookupPort {
  abstract findEmailByUserId(userId: string): Promise<string | null>;
}
