import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';
import type { Cause } from '../../../../../shared/domain/cause.js';

@Entity('organizations')
export class OrganizationOrmEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  description: string | null;

  /** Copy of the first cause until the contraction; read `causes`. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  category: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  causes: Cause[];

  @Column({ type: 'varchar', length: 80, nullable: true })
  department: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  province: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  district: string | null;

  @Column({ name: 'logo_key', type: 'varchar', length: 300, nullable: true })
  logoKey: string | null;

  @Column({ name: 'gallery_keys', type: 'jsonb', default: () => "'[]'" })
  galleryKeys: string[];

  @Column({ name: 'social_links', type: 'jsonb', default: () => "'[]'" })
  socialLinks: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
