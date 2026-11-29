import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Cause } from '../../../../../shared/domain/cause.js';
import { UserOrmEntity } from '../../../../identity/infrastructure/out/persistence/user.orm.entity.js';
import type {
  AvailabilityOption,
  DocumentType,
  Skill,
} from '../../../domain/profile.js';

@Entity('profiles')
export class ProfileOrmEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Index('UQ_profiles_user_id', { unique: true })
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @OneToOne(() => UserOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: UserOrmEntity;

  /** Copy of the account names until the contraction change; read them from `users`. */
  @Column({ name: 'first_name', type: 'varchar', length: 80, nullable: true })
  firstName: string | null;

  @Column({ name: 'last_name', type: 'varchar', length: 80, nullable: true })
  lastName: string | null;

  @Column({ name: 'document_type', type: 'varchar', length: 30 })
  documentType: DocumentType;

  @Column({ name: 'document_number', type: 'varchar', length: 20 })
  documentNumber: string;

  @Column({ name: 'birth_date', type: 'date', nullable: true })
  birthDate: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  department: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  province: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  district: string | null;

  @Column({ name: 'profile_photo_key', type: 'varchar', length: 300, nullable: true })
  profilePhotoKey: string | null;

  @Column({ name: 'banner_photo_key', type: 'varchar', length: 300, nullable: true })
  bannerPhotoKey: string | null;

  @Column({ name: 'gallery_photo_keys', type: 'jsonb', default: () => "'[]'" })
  galleryPhotoKeys: string[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  skills: Skill[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  interests: Cause[];

  @Column({ type: 'varchar', length: 2000, nullable: true })
  experience: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  bio: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  availability: AvailabilityOption | null;

  @Column({ name: 'cv_key', type: 'varchar', length: 300, nullable: true })
  cvKey: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
