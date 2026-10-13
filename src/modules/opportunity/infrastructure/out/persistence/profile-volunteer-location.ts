import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  type VolunteerDistrictNames,
  VolunteerLocationPort,
} from '../../../application/ports/volunteer-location.port.js';

/**
 * Read-only access to the location a volunteer wrote in their profile
 * (`perfiles`, Alwin's module). It never writes `profiles`.
 */
@Injectable()
export class ProfileVolunteerLocation extends VolunteerLocationPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async districtOf(userId: string): Promise<VolunteerDistrictNames | null> {
    const [row] = (await currentEntityManager(this.dataSource).query(
      'SELECT department, province, district FROM profiles WHERE user_id = $1',
      [userId],
    )) as {
      department: string | null;
      province: string | null;
      district: string | null;
    }[];
    if (!row?.department || !row.province || !row.district) return null;
    return {
      department: row.department,
      province: row.province,
      district: row.district,
    };
  }
}
