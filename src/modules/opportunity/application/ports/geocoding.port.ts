export interface GeocodingQuery {
  address: string;
  district: string;
  province: string;
  department: string;
}

/**
 * Address to coordinates. Returns null when the address is not found or the
 * provider fails: geocoding never blocks publishing.
 */
export abstract class GeocodingPort {
  abstract geocode(
    query: GeocodingQuery,
  ): Promise<{ lat: number; lng: number } | null>;
}
