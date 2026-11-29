import { ValidationError } from '../../../shared/domain/application-error.js';

export const DOCUMENT_TYPES = ['dni', 'carnet_extranjeria', 'pasaporte'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const SKILL_SOURCES = ['catalog', 'free_text'] as const;
export type SkillSource = (typeof SKILL_SOURCES)[number];

export const AVAILABILITY_OPTIONS = [
  'weekday_mornings',
  'weekday_afternoons',
  'weekday_evenings',
  'weekends',
  'flexible',
] as const;
export type AvailabilityOption = (typeof AVAILABILITY_OPTIONS)[number];

export const PROFILE_IMAGE_TYPES = ['profile_photo', 'banner', 'gallery'] as const;
export type ProfileImageType = (typeof PROFILE_IMAGE_TYPES)[number];

export const PROFILE_FILE_TYPES = [
  'cv',
  'profile_photo',
  'banner',
  'gallery',
] as const;
export type ProfileFileType = (typeof PROFILE_FILE_TYPES)[number];

export const PROFILE_MISSING_FIELDS = [
  'firstName',
  'lastName',
  'documentType',
  'documentNumber',
  'birthDate',
  'location',
  'skills',
  'interests',
  'experience',
  'bio',
  'availability',
] as const;
export type ProfileMissingField = (typeof PROFILE_MISSING_FIELDS)[number];

export interface Skill {
  label: string;
  source: SkillSource;
}

/** Names belong to the account (identity); the profile only shows them. */
export interface AccountName {
  firstName: string | null;
  lastName: string | null;
}

export interface ProfileProps {
  id: string;
  userId: string;
  /** Read-only copy of the account names. */
  firstName: string | null;
  lastName: string | null;
  documentType: DocumentType;
  documentNumber: string;
  birthDate: string | null;
  department: string | null;
  province: string | null;
  district: string | null;
  profilePhotoKey: string | null;
  bannerPhotoKey: string | null;
  galleryPhotoKeys: string[];
  skills: Skill[];
  interests: string[];
  experience: string | null;
  bio: string | null;
  availability: AvailabilityOption | null;
  cvKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProfileUpsertInput {
  documentType: DocumentType;
  documentNumber: string;
  birthDate?: string | null;
  department?: string | null;
  province?: string | null;
  district?: string | null;
  skills?: Skill[];
  interests?: string[];
  experience?: string | null;
  bio?: string | null;
  availability?: AvailabilityOption | null;
}

const FIELD_LIMITS = {
  shortTextMin: 2,
  documentMin: 4,
  documentMax: 20,
  locationMax: 80,
  skillMax: 60,
  interestMax: 60,
  skillsMaxCount: 25,
  interestsTechnicalMaxCount: 50,
  experienceMax: 2000,
  bioMax: 500,
  galleryMaxCount: 12,
} as const;

function cleanText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const normalized = value.trim().replace(/\s+/g, ' ');
  return normalized.length > 0 ? normalized : null;
}

function requireText(
  value: string | null | undefined,
  field: string,
  min: number,
  max: number,
): string {
  const normalized = cleanText(value);
  if (!normalized || normalized.length < min || normalized.length > max) {
    throw new ValidationError([
      { field, message: `Must be between ${min} and ${max} characters` },
    ]);
  }
  return normalized;
}

function optionalText(
  value: string | null | undefined,
  field: string,
  max: number,
  min = FIELD_LIMITS.shortTextMin,
): string | null {
  const normalized = cleanText(value);
  if (!normalized) return null;
  if (normalized.length < min || normalized.length > max) {
    throw new ValidationError([
      { field, message: `Must be between ${min} and ${max} characters` },
    ]);
  }
  return normalized;
}

function ensureAllowed<T extends readonly string[]>(
  value: string | null | undefined,
  allowed: T,
  field: string,
): T[number] | null {
  const normalized = cleanText(value);
  if (!normalized) return null;
  if (!allowed.includes(normalized)) {
    throw new ValidationError([{ field, message: 'Unsupported value' }]);
  }
  return normalized as T[number];
}

function normalizeBirthDate(value: string | null | undefined): string | null {
  const normalized = cleanText(value);
  if (!normalized) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    throw new ValidationError([
      { field: 'birthDate', message: 'Must use YYYY-MM-DD format' },
    ]);
  }
  const date = new Date(`${normalized}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || normalized !== date.toISOString().slice(0, 10)) {
    throw new ValidationError([{ field: 'birthDate', message: 'Invalid date' }]);
  }
  if (date > new Date()) {
    throw new ValidationError([
      { field: 'birthDate', message: 'Must not be in the future' },
    ]);
  }
  return normalized;
}

function normalizeDocumentNumber(value: string): string {
  const normalized = requireText(
    value,
    'documentNumber',
    FIELD_LIMITS.documentMin,
    FIELD_LIMITS.documentMax,
  ).toUpperCase();
  if (!/^[A-Z0-9-]+$/.test(normalized)) {
    throw new ValidationError([
      { field: 'documentNumber', message: 'Must be alphanumeric' },
    ]);
  }
  return normalized;
}

function normalizeSkills(skills: Skill[] | undefined): Skill[] {
  const seen = new Set<string>();
  const normalized: Skill[] = [];
  for (const [index, skill] of (skills ?? []).entries()) {
    const label = optionalText(
      skill.label,
      `skills.${index}.label`,
      FIELD_LIMITS.skillMax,
    );
    const source = ensureAllowed(skill.source, SKILL_SOURCES, `skills.${index}.source`);
    if (!label || !source) continue;
    const key = label.toLocaleLowerCase('es-PE');
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push({ label, source });
  }
  if (normalized.length > FIELD_LIMITS.skillsMaxCount) {
    throw new ValidationError([
      { field: 'skills', message: `Must have at most ${FIELD_LIMITS.skillsMaxCount} items` },
    ]);
  }
  return normalized;
}

function normalizeStringList(
  values: string[] | undefined,
  field: string,
  maxItems: number,
  maxLength: number,
): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const [index, value] of (values ?? []).entries()) {
    const item = optionalText(value, `${field}.${index}`, maxLength);
    if (!item) continue;
    const key = item.toLocaleLowerCase('es-PE');
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(item);
  }
  if (normalized.length > maxItems) {
    throw new ValidationError([
      { field, message: `Must have at most ${maxItems} items` },
    ]);
  }
  return normalized;
}

export class Profile {
  private constructor(private readonly props: ProfileProps) {}

  static create(params: {
    id: string;
    userId: string;
    input: ProfileUpsertInput;
    accountName?: AccountName | null;
    now: Date;
  }): Profile {
    const normalized = normalizeUpsertInput(params.input);
    return new Profile({
      id: params.id,
      userId: params.userId,
      firstName: params.accountName?.firstName ?? null,
      lastName: params.accountName?.lastName ?? null,
      ...normalized,
      profilePhotoKey: null,
      bannerPhotoKey: null,
      galleryPhotoKeys: [],
      cvKey: null,
      createdAt: params.now,
      updatedAt: params.now,
    });
  }

  static restore(props: ProfileProps): Profile {
    return new Profile({ ...props });
  }

  update(input: ProfileUpsertInput, now: Date): void {
    Object.assign(this.props, normalizeUpsertInput(input), { updatedAt: now });
  }

  /** Mirrors the account names; validated by identity, not here. */
  setAccountName(name: AccountName): void {
    this.props.firstName = name.firstName;
    this.props.lastName = name.lastName;
  }

  setCvKey(key: string | null, now: Date): void {
    this.props.cvKey = key;
    this.props.updatedAt = now;
  }

  setImageKey(type: ProfileImageType, key: string, now: Date): void {
    if (type === 'profile_photo') this.props.profilePhotoKey = key;
    if (type === 'banner') this.props.bannerPhotoKey = key;
    if (type === 'gallery') {
      const keys = [...this.props.galleryPhotoKeys, key];
      if (keys.length > FIELD_LIMITS.galleryMaxCount) {
        throw new ValidationError([
          { field: 'gallery', message: `Must have at most ${FIELD_LIMITS.galleryMaxCount} images` },
        ]);
      }
      this.props.galleryPhotoKeys = keys;
    }
    this.props.updatedAt = now;
  }

  removeImageKey(key: string, now: Date): void {
    if (this.props.profilePhotoKey === key) this.props.profilePhotoKey = null;
    if (this.props.bannerPhotoKey === key) this.props.bannerPhotoKey = null;
    this.props.galleryPhotoKeys = this.props.galleryPhotoKeys.filter(
      (existing) => existing !== key,
    );
    this.props.updatedAt = now;
  }

  get id(): string {
    return this.props.id;
  }

  get userId(): string {
    return this.props.userId;
  }

  get missingFields(): ProfileMissingField[] {
    const missing: ProfileMissingField[] = [];
    if (!this.props.firstName) missing.push('firstName');
    if (!this.props.lastName) missing.push('lastName');
    if (!this.props.documentType) missing.push('documentType');
    if (!this.props.documentNumber) missing.push('documentNumber');
    if (!this.props.birthDate) missing.push('birthDate');
    if (!this.props.department || !this.props.province || !this.props.district) {
      missing.push('location');
    }
    if (this.props.skills.length === 0) missing.push('skills');
    if (this.props.interests.length === 0) missing.push('interests');
    if (!this.props.experience) missing.push('experience');
    if (!this.props.bio) missing.push('bio');
    if (!this.props.availability) missing.push('availability');
    return missing;
  }

  get isComplete(): boolean {
    return this.missingFields.length === 0;
  }

  toProps(): ProfileProps {
    return {
      ...this.props,
      galleryPhotoKeys: [...this.props.galleryPhotoKeys],
      skills: this.props.skills.map((skill) => ({ ...skill })),
      interests: [...this.props.interests],
    };
  }
}

function normalizeUpsertInput(input: ProfileUpsertInput) {
  const documentType = ensureAllowed(
    input.documentType,
    DOCUMENT_TYPES,
    'documentType',
  );
  if (!documentType) {
    throw new ValidationError([
      { field: 'documentType', message: 'Document type is required' },
    ]);
  }

  return {
    documentType,
    documentNumber: normalizeDocumentNumber(input.documentNumber),
    birthDate: normalizeBirthDate(input.birthDate),
    department: optionalText(input.department, 'department', FIELD_LIMITS.locationMax),
    province: optionalText(input.province, 'province', FIELD_LIMITS.locationMax),
    district: optionalText(input.district, 'district', FIELD_LIMITS.locationMax),
    skills: normalizeSkills(input.skills),
    interests: normalizeStringList(
      input.interests,
      'interests',
      FIELD_LIMITS.interestsTechnicalMaxCount,
      FIELD_LIMITS.interestMax,
    ),
    experience: optionalText(input.experience, 'experience', FIELD_LIMITS.experienceMax),
    bio: optionalText(input.bio, 'bio', FIELD_LIMITS.bioMax),
    availability: ensureAllowed(input.availability, AVAILABILITY_OPTIONS, 'availability'),
  };
}
