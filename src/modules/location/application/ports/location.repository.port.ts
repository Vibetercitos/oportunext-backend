import type { District, NamedArea } from '../../domain/district.js';

export abstract class LocationRepositoryPort {
  abstract listDepartments(): Promise<NamedArea[]>;
  abstract departmentExists(code: string): Promise<boolean>;
  abstract listProvinces(departmentCode: string): Promise<NamedArea[]>;
  abstract provinceExists(code: string): Promise<boolean>;
  abstract listDistricts(provinceCode: string): Promise<District[]>;
  abstract findDistrict(code: string): Promise<District | null>;
  /** Names are compared without case or accents. */
  abstract findDistrictByNames(names: {
    department: string;
    province: string;
    district: string;
  }): Promise<District | null>;
}
