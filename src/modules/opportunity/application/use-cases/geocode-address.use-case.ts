import { ValidationError } from '../../../../shared/domain/application-error.js';
import type { LocationPort } from '../../../location/application/ports/location.port.js';
import { isInsidePeru } from '../../domain/opportunity.js';
import type { GeocodingPort } from '../ports/geocoding.port.js';

export interface GeocodeResult {
  location: { lat: number; lng: number } | null;
}

/**
 * Runs only when the manager asks ("Ubicar"). A miss is not an error: the
 * manager then places the marker by hand.
 */
export class GeocodeAddress {
  constructor(
    private readonly locations: LocationPort,
    private readonly geocoder: GeocodingPort,
  ) {}

  async execute(input: {
    address: string;
    districtCode: string;
  }): Promise<GeocodeResult> {
    const district = await this.locations.findDistrict(input.districtCode);
    if (!district) {
      throw new ValidationError([
        { field: 'districtCode', message: 'Unknown district' },
      ]);
    }
    const point = await this.geocoder.geocode({
      address: input.address.trim(),
      district: district.name,
      province: district.province.name,
      department: district.department.name,
    });
    return {
      location: point && isInsidePeru(point.lat, point.lng) ? point : null,
    };
  }
}
