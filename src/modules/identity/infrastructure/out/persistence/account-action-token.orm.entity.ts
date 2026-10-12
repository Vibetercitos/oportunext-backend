import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import {
  ACCOUNT_ACTION_TYPES,
  type AccountActionType,
} from '../../../domain/account-action-token.js';
import { UserOrmEntity } from './user.orm.entity.js';

@Entity('account_action_tokens')
export class AccountActionTokenOrmEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Index('IDX_account_action_tokens_user_id')
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => UserOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: UserOrmEntity;

  /** SHA-256 of the token, hex encoded. */
  @Index('UQ_account_action_tokens_token_hash', { unique: true })
  @Column({ name: 'token_hash', type: 'varchar', length: 64 })
  tokenHash: string;

  @Column({
    type: 'enum',
    enum: ACCOUNT_ACTION_TYPES,
    enumName: 'account_action_type',
  })
  type: AccountActionType;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt: Date | null;
}
