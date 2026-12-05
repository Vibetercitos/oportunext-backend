import { Inject, Injectable } from '@nestjs/common';
import { ProfileAccessPort } from '../../../../profile/application/ports/profile-access.port.js';
import { ProfileCompletionPort } from '../../../../profile/application/ports/profile-completion.port.js';
import { ProfileLookupPort } from '../../../application/ports/profile-lookup.port.js';

@Injectable()
export class ProfileModuleAdapter extends ProfileLookupPort {
  constructor(
    @Inject(ProfileCompletionPort) private readonly completion: ProfileCompletionPort,
    @Inject(ProfileAccessPort) private readonly access: ProfileAccessPort,
  ) { super(); }

  isProfileComplete(userId: string): Promise<boolean> {
    return this.completion.isComplete(userId);
  }

  getApplicantProfile(volunteerUserId: string) {
    return this.access.managerSummary(volunteerUserId);
  }

  async getCvDownloadUrl(volunteerUserId: string): Promise<string | null> {
    const view = await this.access.managerView(volunteerUserId);
    return view.cvDownloadUrl;
  }
}
