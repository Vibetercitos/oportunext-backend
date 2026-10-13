/** Department, province and district names a volunteer wrote in their profile. */
export interface VolunteerDistrictNames {
  department: string;
  province: string;
  district: string;
}

/** Reference point of "cerca de mí" when the browser location is not shared. */
export abstract class VolunteerLocationPort {
  /** Null when the profile does not exist or lacks any of the three names. */
  abstract districtOf(userId: string): Promise<VolunteerDistrictNames | null>;
}
