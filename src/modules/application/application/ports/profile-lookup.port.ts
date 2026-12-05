import type { ManagerProfileSummary } from '../../../profile/application/ports/profile-access.port.js';

export abstract class ProfileLookupPort {
  abstract isProfileComplete(userId: string): Promise<boolean>;
  abstract getApplicantProfile(volunteerUserId: string): Promise<ManagerProfileSummary>;
  abstract getCvDownloadUrl(volunteerUserId: string): Promise<string | null>;
}
