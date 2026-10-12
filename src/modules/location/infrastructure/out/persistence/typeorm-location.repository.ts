import { Injectable } from '@nestjs/common';
import { DataSource, type SelectQueryBuilder } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { LocationRepositoryPort } from '../../../application/ports/location.repository.port.js';
import {
  District,
  type GeoPoint,
  type NamedArea,
} from '../../../domain/district.js';
import {
  DepartmentOrmEntity,
  DistrictOrmEntity,
  ProvinceOrmEntity,
} from './location.orm.entity.js';

function point(lat: number | null, lng: number | null): GeoPoint | null {
  return lat === null || lng === null ? null : { lat, lng };
}

/** Uppercase without accents, to compare names typed by people. */
export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

@Injectable()
export class TypeOrmLocationRepository extends LocationRepositoryPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get manager() {
    return currentEntityManager(this.dataSource);
  }

  private districtQuery(): SelectQueryBuilder<DistrictOrmEntity> {
    return this.manager
      .getRepository(DistrictOrmEntity)
      .createQueryBuilder('district')
      .innerJoinAndSelect('district.province', 'province')
      .innerJoinAndSelect('province.department', 'department');
  }

  private toDistrict(row: DistrictOrmEntity): District {
    const province = row.province!;
    const department = province.department!;
    return District.restore({
      code: row.code,
      name: row.name,
      province: { code: province.code, name: province.name },
      department: { code: department.code, name: department.name },
      point: point(row.latitude, row.longitude),
      provincePoint: point(province.latitude, province.longitude),
    });
  }

  async listDepartments(): Promise<NamedArea[]> {
    const rows = await this.manager
      .getRepository(DepartmentOrmEntity)
      .find({ order: { name: 'ASC' } });
    return rows.map(({ code, name }) => ({ code, name }));
  }

  departmentExists(code: string): Promise<boolean> {
    return this.manager.getRepository(DepartmentOrmEntity).existsBy({ code });
  }

  async listProvinces(departmentCode: string): Promise<NamedArea[]> {
    const rows = await this.manager
      .getRepository(ProvinceOrmEntity)
      .find({ where: { departmentCode }, order: { name: 'ASC' } });
    return rows.map(({ code, name }) => ({ code, name }));
  }

  provinceExists(code: string): Promise<boolean> {
    return this.manager.getRepository(ProvinceOrmEntity).existsBy({ code });
  }

  async listDistricts(provinceCode: string): Promise<District[]> {
    const rows = await this.districtQuery()
      .where('district.province_code = :provinceCode', { provinceCode })
      .orderBy('district.name', 'ASC')
      .getMany();
    return rows.map((row) => this.toDistrict(row));
  }

  async findDistrict(code: string): Promise<District | null> {
    const row = await this.districtQuery()
      .where('district.code = :code', { code })
      .getOne();
    return row ? this.toDistrict(row) : null;
  }

  async findDistrictByNames(names: {
    department: string;
    province: string;
    district: string;
  }): Promise<District | null> {
    // Stored names have no accents, so uppercase is enough on that side.
    const row = await this.districtQuery()
      .where('upper(district.name) = :district', {
        district: normalizeName(names.district),
      })
      .andWhere('upper(province.name) = :province', {
        province: normalizeName(names.province),
      })
      .andWhere('upper(department.name) = :department', {
        department: normalizeName(names.department),
      })
      .getOne();
    return row ? this.toDistrict(row) : null;
  }
}
