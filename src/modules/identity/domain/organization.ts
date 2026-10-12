import { ValidationError } from '../../../shared/domain/application-error.js';

export const ORGANIZATION_NAME_MAX_LENGTH = 150;

const FIELD_LIMITS = {
  descriptionMax: 1000,
  categoryMin: 2,
  categoryMax: 60,
  locationMax: 80,
  socialLinkMax: 300,
  socialLinksMaxCount: 10,
  galleryMaxCount: 12,
} as const;

function cleanText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const normalized = value.trim().replace(/\s+/g, ' ');
  return normalized.length > 0 ? normalized : null;
}

function optionalText(
  value: string | null | undefined,
  field: string,
  max: number,
  min = 1,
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

function normalizeSocialLinks(values: string[] | undefined): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const [index, value] of (values ?? []).entries()) {
    const link = optionalText(value, `socialLinks.${index}`, FIELD_LIMITS.socialLinkMax);
    if (!link) continue;
    if (seen.has(link)) continue;
    seen.add(link);
    normalized.push(link);
  }
  if (normalized.length > FIELD_LIMITS.socialLinksMaxCount) {
    throw new ValidationError([
      {
        field: 'socialLinks',
        message: `Must have at most ${FIELD_LIMITS.socialLinksMaxCount} items`,
      },
    ]);
  }
  return normalized;
}

export interface OrganizationProfileInput {
  description?: string | null;
  category?: string | null;
  department?: string | null;
  province?: string | null;
  district?: string | null;
  socialLinks?: string[];
}

export interface OrganizationProps {
  id: string;
  name: string;
  isActive: boolean;
  description: string | null;
  category: string | null;
  department: string | null;
  province: string | null;
  district: string | null;
  logoKey: string | null;
  galleryKeys: string[];
  socialLinks: string[];
  createdAt: Date;
}

/** Pilot organization registered by the admin together with its manager. */
export class Organization {
  private constructor(private readonly props: OrganizationProps) {}

  static create(params: { id: string; name: string; now: Date }): Organization {
    const name = params.name.trim();
    if (!name || name.length > ORGANIZATION_NAME_MAX_LENGTH) {
      throw new ValidationError([
        {
          field: 'name',
          message: `Name must have between 1 and ${ORGANIZATION_NAME_MAX_LENGTH} characters`,
        },
      ]);
    }
    return new Organization({
      id: params.id,
      name,
      isActive: true,
      description: null,
      category: null,
      department: null,
      province: null,
      district: null,
      logoKey: null,
      galleryKeys: [],
      socialLinks: [],
      createdAt: params.now,
    });
  }

  static restore(props: OrganizationProps): Organization {
    return new Organization({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  activate(): void {
    this.props.isActive = true;
  }

  deactivate(): void {
    this.props.isActive = false;
  }

  /** All profile fields are optional: publishing opportunities never depends on them. */
  updateProfile(input: OrganizationProfileInput): void {
    this.props.description = optionalText(
      input.description,
      'description',
      FIELD_LIMITS.descriptionMax,
    );
    this.props.category = optionalText(
      input.category,
      'category',
      FIELD_LIMITS.categoryMax,
      FIELD_LIMITS.categoryMin,
    );
    this.props.department = optionalText(input.department, 'department', FIELD_LIMITS.locationMax);
    this.props.province = optionalText(input.province, 'province', FIELD_LIMITS.locationMax);
    this.props.district = optionalText(input.district, 'district', FIELD_LIMITS.locationMax);
    this.props.socialLinks = normalizeSocialLinks(input.socialLinks);
  }

  setLogoKey(key: string): void {
    this.props.logoKey = key;
  }

  addGalleryKey(key: string): void {
    const keys = [...this.props.galleryKeys, key];
    if (keys.length > FIELD_LIMITS.galleryMaxCount) {
      throw new ValidationError([
        { field: 'gallery', message: `Must have at most ${FIELD_LIMITS.galleryMaxCount} images` },
      ]);
    }
    this.props.galleryKeys = keys;
  }

  toProps(): OrganizationProps {
    return {
      ...this.props,
      galleryKeys: [...this.props.galleryKeys],
      socialLinks: [...this.props.socialLinks],
    };
  }
}
