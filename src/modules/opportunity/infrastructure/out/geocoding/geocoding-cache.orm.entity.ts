import { Column, Entity, PrimaryColumn } from 'typeorm';
import { coordinateTransformer } from '../../../../location/infrastructure/out/persistence/location.orm.entity.js';

/** Nominatim answers, hits and misses, so identical queries are not repeated. */
@Entity('geocoding_cache')
export class GeocodingCacheOrmEntity {
  /** SHA-256 of the normalized query. */
  @PrimaryColumn({
    name: 'query_hash',
    type: 'char',
    length: 64,
    primaryKeyConstraintName: 'PK_geocoding_cache',
  })
  queryHash: string;

  @Column({ type: 'varchar', length: 500 })
  query: string;

  /** Both null when the address was not found. */
  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: coordinateTransformer,
  })
  latitude: number | null;

  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: coordinateTransformer,
  })
  longitude: number | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
