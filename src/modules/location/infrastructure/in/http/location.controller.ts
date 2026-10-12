import { Controller, Get, Param } from '@nestjs/common';
import { z } from 'zod';
import type { NamedArea } from '../../../domain/district.js';
import {
  type DistrictItem,
  ListDepartments,
  ListDistricts,
  ListProvinces,
} from '../../../application/use-cases/location.use-cases.js';

const departmentCode = z.string().regex(/^\d{2}$/);
const provinceCode = z.string().regex(/^\d{4}$/);

/** INEI territorial division; any signed-in user can read it. */
@Controller('locations')
export class LocationController {
  constructor(
    private readonly listDepartments: ListDepartments,
    private readonly listProvinces: ListProvinces,
    private readonly listDistricts: ListDistricts,
  ) {}

  @Get('departments')
  departments(): Promise<NamedArea[]> {
    return this.listDepartments.execute();
  }

  @Get('departments/:code/provinces')
  provinces(
    @Param('code', { schema: departmentCode }) code: string,
  ): Promise<NamedArea[]> {
    return this.listProvinces.execute(code);
  }

  @Get('provinces/:code/districts')
  districts(
    @Param('code', { schema: provinceCode }) code: string,
  ): Promise<DistrictItem[]> {
    return this.listDistricts.execute(code);
  }
}
