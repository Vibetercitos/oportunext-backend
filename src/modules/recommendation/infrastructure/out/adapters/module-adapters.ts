import type { OpportunityCatalogPort } from '../../../../opportunity/application/ports/opportunity-catalog.port.js';
import type { ProfileRepositoryPort } from '../../../../profile/application/ports/profile.repository.port.js';
import {
  type CandidateList,
  CandidatesPort,
  type VolunteerProfileData,
  VolunteerProfilePort,
} from '../../../application/ports.js';
import { MAX_DISTANCE_KM } from '../../../domain/recommendation.js';

/** Candidates through the public catalog port of `opportunity`. */
export class OpportunityCatalogCandidates extends CandidatesPort {
  constructor(private readonly catalog: OpportunityCatalogPort) {
    super();
  }

  visibleFor(userId: string): Promise<CandidateList> {
    return this.catalog.visibleFor(userId, MAX_DISTANCE_KM);
  }
}

/** The volunteer's profile through the repository port exported by `profile`. */
export class ProfileModuleVolunteers extends VolunteerProfilePort {
  constructor(private readonly profiles: ProfileRepositoryPort) {
    super();
  }

  async findByUserId(userId: string): Promise<VolunteerProfileData | null> {
    const profile = await this.profiles.findByUserId(userId);
    if (!profile) return null;
    const props = profile.toProps();
    return {
      skills: props.skills.map((skill) => skill.label),
      interests: props.interests,
      availability: props.availability,
      isComplete: profile.isComplete,
      declaresDistrict: Boolean(props.department && props.province && props.district),
    };
  }
}
