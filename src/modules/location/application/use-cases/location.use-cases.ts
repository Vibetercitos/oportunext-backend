import { NotFoundError } from '../../../../shared/domain/application-error.js';
import type { District, GeoPoint, NamedArea } from '../../domain/district.js';
import type { LocationRepositoryPort } from '../ports/location.repository.port.js';
import { type DistrictInfo, LocationPort } from '../ports/location.port.js';

export interface DistrictItem extends NamedArea {
  lat: number | null;
  lng: number | null;
}

function toItem(district: District): DistrictItem {
  const point: GeoPoint | null = district.referencePoint();
  return {
    code: district.code,
    name: district.name,
    lat: point?.lat ?? null,
    lng: point?.lng ?? null,
  };
}

function toInfo(district: District): DistrictInfo {
  return {
    code: district.code,
    name: district.name,
    province: district.province,
    department: district.department,
    referencePoint: district.referencePoint(),
  };
}

export class ListDepartments {
  constructor(private readonly locations: LocationRepositoryPort) {}

  execute(): Promise<NamedArea[]> {
    return this.locations.listDepartments();
  }
}

export class ListProvinces {
  constructor(private readonly locations: LocationRepositoryPort) {}

  async execute(departmentCode: string): Promise<NamedArea[]> {
    if (!(await this.locations.departmentExists(departmentCode))) {
      throw new NotFoundError('Department');
    }
    return this.locations.listProvinces(departmentCode);
  }
}

export class ListDistricts {
  constructor(private readonly locations: LocationRepositoryPort) {}

  async execute(provinceCode: string): Promise<DistrictItem[]> {
    if (!(await this.locations.provinceExists(provinceCode))) {
      throw new NotFoundError('Province');
    }
    return (await this.locations.listDistricts(provinceCode)).map(toItem);
  }
}

/** Implementation of the public port, exported by the module. */
export class LocationDirectory extends LocationPort {
  constructor(private readonly locations: LocationRepositoryPort) {
    super();
  }

  async findDistrict(code: string): Promise<DistrictInfo | null> {
    const district = await this.locations.findDistrict(code);
    return district ? toInfo(district) : null;
  }

  async findDistrictByNames(names: {
    department: string;
    province: string;
    district: string;
  }): Promise<DistrictInfo | null> {
    const district = await this.locations.findDistrictByNames(names);
    return district ? toInfo(district) : null;
  }
}
