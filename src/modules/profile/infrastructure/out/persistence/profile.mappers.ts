import { Profile } from '../../../domain/profile.js';
import type { ProfileOrmEntity } from './profile.orm.entity.js';

export function profileToDomain(row: ProfileOrmEntity): Profile {
  return Profile.restore({
    id: row.id,
    userId: row.userId,
    firstName: row.firstName,
    lastName: row.lastName,
    documentType: row.documentType,
    documentNumber: row.documentNumber,
    birthDate: row.birthDate,
    department: row.department,
    province: row.province,
    district: row.district,
    profilePhotoKey: row.profilePhotoKey,
    bannerPhotoKey: row.bannerPhotoKey,
    galleryPhotoKeys: row.galleryPhotoKeys ?? [],
    skills: row.skills ?? [],
    interests: row.interests ?? [],
    experience: row.experience,
    bio: row.bio,
    availability: row.availability,
    cvKey: row.cvKey,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function profileToOrm(profile: Profile): ProfileOrmEntity {
  const props = profile.toProps();
  return {
    ...props,
    user: undefined,
  };
}
