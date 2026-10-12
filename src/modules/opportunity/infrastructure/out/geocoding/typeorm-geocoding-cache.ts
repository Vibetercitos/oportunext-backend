import { Injectable } from '@nestjs/common';
import { DataSource, MoreThan } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { GeocodingCacheOrmEntity } from './geocoding-cache.orm.entity.js';
import { GeocodingCacheStore } from './nominatim-geocoder.js';

@Injectable()
export class TypeOrmGeocodingCache extends GeocodingCacheStore {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get repository() {
    return currentEntityManager(this.dataSource).getRepository(
      GeocodingCacheOrmEntity,
    );
  }

  async find(hash: string, now: Date) {
    const row = await this.repository.findOneBy({
      queryHash: hash,
      expiresAt: MoreThan(now),
    });
    if (!row) return null;
    return {
      point:
        row.latitude !== null && row.longitude !== null
          ? { lat: row.latitude, lng: row.longitude }
          : null,
    };
  }

  async save(entry: {
    hash: string;
    query: string;
    point: { lat: number; lng: number } | null;
    expiresAt: Date;
  }): Promise<void> {
    await this.repository.upsert(
      {
        queryHash: entry.hash,
        query: entry.query,
        latitude: entry.point?.lat ?? null,
        longitude: entry.point?.lng ?? null,
        expiresAt: entry.expiresAt,
      },
      ['queryHash'],
    );
  }
}
