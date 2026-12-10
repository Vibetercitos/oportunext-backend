import type { Funding, OpportunityOrigin, OpportunityType, StudyLevel } from '../../../domain/opportunity-kind.js';
import { FIELD_SOURCES, type FieldSource, type OpportunityField } from '../../../domain/opportunity-field.js';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
} from 'typeorm';
import { OrganizationOrmEntity } from '../../../../identity/infrastructure/out/persistence/organization.orm.entity.js';
import {
  coordinateTransformer,
  DistrictOrmEntity,
} from '../../../../location/infrastructure/out/persistence/location.orm.entity.js';
import {
  IMAGE_KINDS,
  type ImageKind,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_MODALITIES,
  type OpportunityCategory,
  type OpportunityModality,
  REMOVAL_ORIGINS,
  type RemovalOrigin,
  STORED_STATUSES,
  type StoredStatus,
  TIME_SLOTS,
  type TimeSlot,
} from '../../../domain/opportunity.js';

/**
 * Spanish full text over title, description and skills, lowercase and
 * without accents (`translate` is immutable; `unaccent` cannot be used here).
 */
export const SEARCH_VECTOR_EXPRESSION = `to_tsvector('spanish'::regconfig, translate(lower(coalesce("title", '') || ' ' || coalesce("description", '') || ' ' || coalesce("skills"::text, '')), 'áéíóúüñ', 'aeiouun'))`;

const coordinate = (name: string) =>
  Column({
    name,
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: coordinateTransformer,
  });

/**
 * The relations to `organizations` and `location_districts` only protect
 * integrity and allow read-only JOINs; this module never writes those tables.
 */
@Entity('opportunities')
@Index('IDX_opportunities_organization_created', [
  'organizationId',
  'createdAt',
])
@Index('IDX_opportunities_status_end_date', ['status', 'endDate'])
// GIN and GiST indexes created by the AddOpportunitySearch migration.
@Index('IDX_opportunities_search_vector', { synchronize: false })
@Index('IDX_opportunities_time_slots', { synchronize: false })
@Index('IDX_opportunities_earth', { synchronize: false })
@Index('IDX_opportunities_fields', { synchronize: false })
export class OpportunityOrmEntity {
  @PrimaryColumn({ type: 'uuid', primaryKeyConstraintName: 'PK_opportunities' })
  id: string;

  /** Null only for external opportunities (ADR-023). */
  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId: string | null;

  @ManyToOne(() => OrganizationOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'organization_id',
    foreignKeyConstraintName: 'FK_opportunities_organization',
  })
  organization?: OrganizationOrmEntity;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @Column({ type: 'varchar', length: 10, default: 'native' })
  origin: OpportunityOrigin;

  @Column({ type: 'varchar', length: 20, default: 'volunteering' })
  type: OpportunityType;

  @Column({ name: 'institution_name', type: 'varchar', length: 200, nullable: true })
  institutionName: string | null;

  @Column({ name: 'official_url', type: 'varchar', length: 500, nullable: true })
  officialUrl: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  funding: Funding | null;

  @Column({ name: 'destination_country', type: 'varchar', length: 80, nullable: true })
  destinationCountry: string | null;

  @Column({ name: 'study_levels', type: 'jsonb', default: () => "'[]'" })
  studyLevels: StudyLevel[];

  @Column({ type: 'varchar', length: 300, nullable: true })
  eligibility: string | null;

  @Column({ name: 'deadline_estimated', type: 'boolean', default: false })
  deadlineEstimated: boolean;

  @Column({ type: 'varchar', length: 40, nullable: true })
  source: string | null;

  @Column({ name: 'source_key', type: 'varchar', length: 200, nullable: true })
  sourceKey: string | null;

  @Column({ name: 'last_checked_at', type: 'timestamptz', nullable: true })
  lastCheckedAt: Date | null;

  /**
   * Academic fields (add-clasificacion-areas). Read-only here: only the
   * classifier job and the administrator's correction write them, with SQL,
   * so saving an opportunity never overwrites a classification.
   */
  @Column({ type: 'text', array: true, default: () => "'{}'", insert: false, update: false })
  fields: OpportunityField[];

  @Column({ name: 'field_confidence', type: 'real', nullable: true, insert: false, update: false })
  fieldConfidence: number | null;

  @Column({ name: 'field_model_version', type: 'varchar', length: 40, nullable: true, insert: false, update: false })
  fieldModelVersion: string | null;

  @Column({ name: 'field_input_hash', type: 'char', length: 64, nullable: true, insert: false, update: false })
  fieldInputHash: string | null;

  @Column({
    name: 'field_source',
    type: 'enum',
    enum: FIELD_SOURCES,
    enumName: 'opportunity_field_source',
    nullable: true,
    insert: false,
    update: false,
  })
  fieldSource: FieldSource | null;

  @Column({ name: 'field_classified_at', type: 'timestamptz', nullable: true, insert: false, update: false })
  fieldClassifiedAt: Date | null;

  @Column({
    type: 'enum',
    enum: STORED_STATUSES,
    enumName: 'opportunity_status',
  })
  status: StoredStatus;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'varchar', length: 5000, nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  requirements: string | null;

  @Column({
    type: 'enum',
    enum: OPPORTUNITY_CATEGORIES,
    enumName: 'opportunity_category',
    nullable: true,
  })
  category: OpportunityCategory | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  skills: string[];

  @Column({
    type: 'enum',
    enum: OPPORTUNITY_MODALITIES,
    enumName: 'opportunity_modality',
    nullable: true,
  })
  modality: OpportunityModality | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  schedule: string | null;

  @Column({
    name: 'time_slots',
    type: 'enum',
    enum: TIME_SLOTS,
    enumName: 'opportunity_time_slot',
    array: true,
    default: () => "'{}'",
  })
  timeSlots: TimeSlot[];

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate: string | null;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate: string | null;

  @Column({ type: 'smallint', nullable: true })
  slots: number | null;

  @Column({ name: 'district_code', type: 'char', length: 6, nullable: true })
  districtCode: string | null;

  @ManyToOne(() => DistrictOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'district_code',
    foreignKeyConstraintName: 'FK_opportunities_district',
  })
  district?: DistrictOrmEntity;

  @Column({ type: 'varchar', length: 200, nullable: true })
  address: string | null;

  @coordinate('latitude')
  latitude: number | null;

  @coordinate('longitude')
  longitude: number | null;

  @Column({
    name: 'removal_reason',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  removalReason: string | null;

  @Column({
    name: 'removal_origin',
    type: 'enum',
    enum: REMOVAL_ORIGINS,
    enumName: 'opportunity_removal_origin',
    nullable: true,
  })
  removalOrigin: RemovalOrigin | null;

  @Column({ name: 'removed_by', type: 'uuid', nullable: true })
  removedBy: string | null;

  @Column({ name: 'removed_at', type: 'timestamptz', nullable: true })
  removedAt: Date | null;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  /** Read-only: PostgreSQL computes it from the text columns. */
  @Column({
    name: 'search_vector',
    type: 'tsvector',
    select: false,
    insert: false,
    update: false,
    generatedType: 'STORED',
    asExpression: SEARCH_VECTOR_EXPRESSION,
  })
  searchVector?: string;

  @OneToMany(() => OpportunityImageOrmEntity, (image) => image.opportunity)
  images?: OpportunityImageOrmEntity[];
}

@Entity('opportunity_images')
@Index('UQ_opportunity_images_cover', ['opportunityId'], {
  unique: true,
  where: `"kind" = 'cover'`,
})
export class OpportunityImageOrmEntity {
  @PrimaryColumn({
    type: 'uuid',
    primaryKeyConstraintName: 'PK_opportunity_images',
  })
  id: string;

  @Index('IDX_opportunity_images_opportunity')
  @Column({ name: 'opportunity_id', type: 'uuid' })
  opportunityId: string;

  @ManyToOne(() => OpportunityOrmEntity, (opportunity) => opportunity.images, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'opportunity_id',
    foreignKeyConstraintName: 'FK_opportunity_images_opportunity',
  })
  opportunity?: OpportunityOrmEntity;

  @Column({
    type: 'enum',
    enum: IMAGE_KINDS,
    enumName: 'opportunity_image_kind',
  })
  kind: ImageKind;

  @Column({ name: 'public_id', type: 'varchar', length: 255 })
  publicId: string;

  @Column({ type: 'smallint' })
  position: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
