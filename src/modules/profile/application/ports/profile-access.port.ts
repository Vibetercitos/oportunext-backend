import type { ProfileMissingField, Skill } from '../../domain/profile.js';

export interface OwnerProfileView {
  id: string | null;
  userId: string;
  firstName: string | null;
  lastName: string | null;
  documentType: string | null;
  documentNumber: string | null;
  birthDate: string | null;
  department: string | null;
  province: string | null;
  district: string | null;
  profilePhotoUrl: string | null;
  bannerPhotoUrl: string | null;
  galleryPhotoUrls: string[];
  skills: Skill[];
  interests: string[];
  experience: string | null;
  bio: string | null;
  availability: string | null;
  hasCv: boolean;
  isComplete: boolean;
  missingFields: ProfileMissingField[];
}

export type ManagerProfileView = Omit<OwnerProfileView, 'documentNumber'> & {
  cvDownloadUrl: string | null;
};

export type ManagerProfileSummary = Omit<ManagerProfileView, 'cvDownloadUrl'>;

/**
 * Public port for other modules (postulaciones): the volunteer's profile as a
 * manager may see it. Authorization is decided by the caller (for example,
 * postulaciones verifies the manager owns the opportunity).
 */
export abstract class ProfileAccessPort {
  /** Throws NotFoundError when the volunteer has no profile. */
  abstract managerView(volunteerUserId: string): Promise<ManagerProfileView>;
  /** Same as managerView without the CV download URL. */
  abstract managerSummary(volunteerUserId: string): Promise<ManagerProfileSummary>;
}
