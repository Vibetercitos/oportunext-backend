import type { GeoPoint, NamedArea } from '../../domain/district.js';

export interface DistrictInfo extends NamedArea {
  province: NamedArea;
  department: NamedArea;
  /** District central point, or its province's when it has none. */
  referencePoint: GeoPoint | null;
}

/**
 * Public port of the location module: other modules (opportunities, search)
 * read the territorial division only through it.
 */
export abstract class LocationPort {
  abstract findDistrict(code: string): Promise<DistrictInfo | null>;
  abstract findDistrictByNames(names: {
    department: string;
    province: string;
    district: string;
  }): Promise<DistrictInfo | null>;
}
