export const ACCOUNT_ACTION_TYPES = ['set_password', 'password_reset'] as const;

export type AccountActionType = (typeof ACCOUNT_ACTION_TYPES)[number];

export const ACCOUNT_ACTION_TTL_MS: Record<AccountActionType, number> = {
  set_password: 72 * 60 * 60 * 1000,
  password_reset: 30 * 60 * 1000,
};

export interface AccountActionTokenProps {
  id: string;
  userId: string;
  type: AccountActionType;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

/** Single-use token behind the set-password and password-reset links. */
export class AccountActionToken {
  private constructor(private readonly props: AccountActionTokenProps) {}

  static issue(params: {
    id: string;
    userId: string;
    type: AccountActionType;
    tokenHash: string;
    now: Date;
  }): AccountActionToken {
    return new AccountActionToken({
      id: params.id,
      userId: params.userId,
      type: params.type,
      tokenHash: params.tokenHash,
      expiresAt: new Date(
        params.now.getTime() + ACCOUNT_ACTION_TTL_MS[params.type],
      ),
      usedAt: null,
    });
  }

  static restore(props: AccountActionTokenProps): AccountActionToken {
    return new AccountActionToken({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get userId(): string {
    return this.props.userId;
  }

  /** Unused, not expired and issued for this purpose. */
  isUsableFor(type: AccountActionType, now: Date): boolean {
    return (
      this.props.type === type &&
      this.props.usedAt === null &&
      this.props.expiresAt.getTime() > now.getTime()
    );
  }

  toProps(): AccountActionTokenProps {
    return { ...this.props };
  }
}
