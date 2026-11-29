import type {
  AccountName,
  Profile,
  ProfileMissingField,
  Skill,
} from '../domain/profile.js';
import type { ProfileFileStoragePort } from './ports/profile-file-storage.port.js';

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

export class ProfilePresenter {
  constructor(private readonly storage: ProfileFileStoragePort) {}

  empty(userId: string, accountName: AccountName | null = null): OwnerProfileView {
    const firstName = accountName?.firstName ?? null;
    const lastName = accountName?.lastName ?? null;
    return {
      id: null,
      userId,
      firstName,
      lastName,
      documentType: null,
      documentNumber: null,
      birthDate: null,
      department: null,
      province: null,
      district: null,
      profilePhotoUrl: null,
      bannerPhotoUrl: null,
      galleryPhotoUrls: [],
      skills: [],
      interests: [],
      experience: null,
      bio: null,
      availability: null,
      hasCv: false,
      isComplete: false,
      missingFields: [
        ...(firstName ? [] : (['firstName'] as const)),
        ...(lastName ? [] : (['lastName'] as const)),
        'documentType',
        'documentNumber',
        'birthDate',
        'location',
        'skills',
        'interests',
        'experience',
        'bio',
        'availability',
      ],
    };
  }

  async owner(profile: Profile): Promise<OwnerProfileView> {
    const props = profile.toProps();
    return {
      id: props.id,
      userId: props.userId,
      firstName: props.firstName,
      lastName: props.lastName,
      documentType: props.documentType,
      documentNumber: props.documentNumber,
      birthDate: props.birthDate,
      department: props.department,
      province: props.province,
      district: props.district,
      profilePhotoUrl: props.profilePhotoKey
        ? await this.storage.createReadUrl(props.profilePhotoKey)
        : null,
      bannerPhotoUrl: props.bannerPhotoKey
        ? await this.storage.createReadUrl(props.bannerPhotoKey)
        : null,
      galleryPhotoUrls: await Promise.all(
        props.galleryPhotoKeys.map((key) => this.storage.createReadUrl(key)),
      ),
      skills: props.skills,
      interests: props.interests,
      experience: props.experience,
      bio: props.bio,
      availability: props.availability,
      hasCv: props.cvKey !== null,
      isComplete: profile.isComplete,
      missingFields: profile.missingFields,
    };
  }

  async manager(profile: Profile): Promise<ManagerProfileView> {
    const visible = await this.managerSummary(profile);
    const cvKey = profile.toProps().cvKey;
    return {
      ...visible,
      cvDownloadUrl: cvKey ? await this.storage.createReadUrl(cvKey) : null,
    };
  }

  async managerSummary(profile: Profile): Promise<ManagerProfileSummary> {
    const owner = await this.owner(profile);
    const { documentNumber: _documentNumber, ...visible } = owner;
    return visible;
  }
}
