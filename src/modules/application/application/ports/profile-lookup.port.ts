import type { ManagerProfileSummary } from '../../../profile/application/profile-presenter.js';

export abstract class ProfileLookupPort {
  abstract isProfileComplete(userId: string): Promise<boolean>;
  abstract getApplicantProfile(volunteerUserId: string): Promise<ManagerProfileSummary>;
  abstract getCvDownloadUrl(volunteerUserId: string): Promise<string | null>;
}
