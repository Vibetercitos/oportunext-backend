import { Inject, Injectable } from '@nestjs/common';
import { ProfileAccessService } from '../../../../profile/application/profile-access.service.js';
import { ProfileRepositoryPort } from '../../../../profile/application/ports/profile.repository.port.js';
import type {
  ApplicantProfileView,
  PerfilLookupPort,
} from '../../../application/ports/perfil-lookup.port.js';

@Injectable()
export class PerfilesModuleAdapter implements PerfilLookupPort {
  constructor(
    @Inject(ProfileRepositoryPort)
    private readonly profileRepo: ProfileRepositoryPort,
    @Inject(ProfileAccessService)
    private readonly profileAccess: ProfileAccessService,
  ) {}

  async isProfileComplete(userId: string): Promise<boolean> {
    const profile = await this.profileRepo.findByUserId(userId);
    return profile ? profile.isComplete : false;
  }

  async getApplicantProfileForManager(params: {
    volunteerUserId: string;
    managerUserId: string;
    managerOrgId: string;
  }): Promise<ApplicantProfileView | null> {
    const view = await this.profileAccess.managerView(params.volunteerUserId);
    return view as unknown as ApplicantProfileView;
  }
}
