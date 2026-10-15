import { Inject, Injectable } from '@nestjs/common';
import { ProfileAccessService } from '../../../../profile/application/profile-access.service.js';
import { ProfileRepositoryPort } from '../../../../profile/application/ports/profile.repository.port.js';
import { ProfileLookupPort } from '../../../application/ports/profile-lookup.port.js';

@Injectable()
export class ProfileModuleAdapter extends ProfileLookupPort {
  constructor(
    @Inject(ProfileRepositoryPort) private readonly profiles: ProfileRepositoryPort,
    @Inject(ProfileAccessService) private readonly access: ProfileAccessService,
  ) { super(); }

  async isProfileComplete(userId: string): Promise<boolean> {
    const profile = await this.profiles.findByUserId(userId);
    return profile?.isComplete ?? false;
  }

  getApplicantProfile(volunteerUserId: string) {
    return this.access.managerSummary(volunteerUserId);
  }

  async getCvDownloadUrl(volunteerUserId: string): Promise<string | null> {
    const view = await this.access.managerView(volunteerUserId);
    return view.cvDownloadUrl;
  }
}
