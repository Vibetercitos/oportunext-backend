import { ValidationError } from '../../../shared/domain/application-error.js';
import { type Cause, toCause } from '../../../shared/domain/cause.js';

export const ORGANIZATION_NAME_MAX_LENGTH = 150;

const FIELD_LIMITS = {
  descriptionMax: 1000,
  causesMaxCount: 3,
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
  /** Up to 3 causes of the single catalog. */
  causes?: string[];
  /** Previous format (one value); used only when `causes` does not come. */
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
  causes: Cause[];
  department: string | null;
  province: string | null;
  district: string | null;
  logoKey: string | null;
  galleryKeys: string[];
  socialLinks: string[];
  createdAt: Date;
}

/** Causes of the catalog (legacy Spanish codes too), without repeats, up to 3. */
function normalizeCauses(values: string[], field: string): Cause[] {
  const causes: Cause[] = [];
  const errors: { field: string; message: string }[] = [];
  for (const [index, value] of values.entries()) {
    const cause = toCause(value);
    if (!cause) {
      errors.push({ field: field === 'causes' ? `causes.${index}` : field, message: 'Unsupported value' });
      continue;
    }
    if (!causes.includes(cause)) causes.push(cause);
  }
  if (errors.length > 0) throw new ValidationError(errors);
  if (causes.length > FIELD_LIMITS.causesMaxCount) {
    throw new ValidationError([
      { field, message: `Must have at most ${FIELD_LIMITS.causesMaxCount} causes` },
    ]);
  }
  return causes;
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
      causes: [],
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
    this.props.causes = normalizeCauses(
      input.causes ?? (input.category ? [input.category] : []),
      input.causes ? 'causes' : 'category',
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
