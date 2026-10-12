export interface ApplicantProfileView {
  userId: string;
  firstName: string;
  lastName: string;
  documentType: string;
  department?: string;
  province?: string;
  district?: string;
  profilePhotoUrl?: string | null;
  skills: Array<{ label: string; source: string }>;
  interests: string[];
  experience?: string;
  bio?: string;
  availability?: string;
  hasCv: boolean;
  cvDownloadUrl?: string | null;
}

export abstract class PerfilLookupPort {
  abstract isProfileComplete(userId: string): Promise<boolean>;
  abstract getApplicantProfileForManager(params: {
    volunteerUserId: string;
    managerUserId: string;
    managerOrgId: string;
  }): Promise<ApplicantProfileView | null>;
}
