import {
  type FieldError,
  NotFoundError,
  ValidationError,
} from '../../../shared/domain/application-error.js';
import { CAUSES, type Cause } from '../../../shared/domain/cause.js';
import { OpportunityNotEditableError } from './errors.js';

/** The category of an opportunity is a cause of the single catalog. */
export const OPPORTUNITY_CATEGORIES = CAUSES;
export type OpportunityCategory = Cause;

export const OPPORTUNITY_MODALITIES = [
  'in_person',
  'hybrid',
  'remote',
] as const;
export type OpportunityModality = (typeof OPPORTUNITY_MODALITIES)[number];

/** Statuses kept in the database; `closed` is derived from the end date. */
export const STORED_STATUSES = ['draft', 'published', 'removed'] as const;
export type StoredStatus = (typeof STORED_STATUSES)[number];

export const OPPORTUNITY_STATUSES = [
  'draft',
  'published',
  'closed',
  'removed',
] as const;
export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number];

export const REMOVAL_ORIGINS = ['report', 'admin'] as const;
export type RemovalOrigin = (typeof REMOVAL_ORIGINS)[number];

/** Same vocabulary as the volunteer's availability (profile), without `flexible`. */
export const TIME_SLOTS = [
  'weekday_mornings',
  'weekday_afternoons',
  'weekday_evenings',
  'weekends',
] as const;
export type TimeSlot = (typeof TIME_SLOTS)[number];

export const IMAGE_KINDS = ['cover', 'gallery'] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

export const IMAGE_FORMATS = ['jpg', 'png', 'webp'] as const;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const GALLERY_MAX_COUNT = 6;

export const FIELD_LIMITS = {
  titleMax: 120,
  descriptionMax: 5000,
  requirementsMax: 2000,
  scheduleMax: 120,
  addressMax: 200,
  skillMax: 40,
  skillsMaxCount: 15,
  slotsMin: 1,
  slotsMax: 1000,
  removalReasonMax: 500,
} as const;

/** Bounding box of Peru: manually placed markers must fall inside it. */
export const PERU_BOUNDS = {
  minLat: -18.5,
  maxLat: 0.1,
  minLng: -81.5,
  maxLng: -68.5,
} as const;

export const OPPORTUNITY_TIME_ZONE = 'America/Lima';

const LIMA_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: OPPORTUNITY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Calendar date (YYYY-MM-DD) in Lima at the given instant. */
export function limaDate(now: Date): string {
  return LIMA_DATE.format(now);
}

/** A draft may hold a partial location; publishing requires all of it. */
export interface OpportunityLocation {
  districtCode: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
}

export interface OpportunityImage {
  id: string;
  kind: ImageKind;
  publicId: string;
  /** Order inside the gallery; always 0 for the cover. */
  position: number;
  createdAt: Date;
}

export interface OpportunityRemoval {
  reason: string;
  origin: RemovalOrigin;
  removedBy: string;
  removedAt: Date;
}

export interface OpportunityProps {
  id: string;
  organizationId: string;
  createdBy: string;
  status: StoredStatus;
  title: string;
  description: string | null;
  requirements: string | null;
  category: OpportunityCategory | null;
  skills: string[];
  modality: OpportunityModality | null;
  schedule: string | null;
  /** When it happens, for the "Cuándo" filter; `schedule` is the detail. */
  timeSlots: TimeSlot[];
  startDate: string | null;
  endDate: string | null;
  slots: number | null;
  location: OpportunityLocation | null;
  images: OpportunityImage[];
  removal: OpportunityRemoval | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Editable fields. `undefined` keeps the current value and `null` clears it;
 * `location` is replaced as a whole.
 */
export interface OpportunityInput {
  title?: string;
  description?: string | null;
  requirements?: string | null;
  category?: string | null;
  skills?: string[];
  modality?: string | null;
  schedule?: string | null;
  timeSlots?: string[];
  startDate?: string | null;
  endDate?: string | null;
  slots?: number | null;
  location?: Partial<OpportunityLocation> | null;
}

function cleanText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function optionalText(
  value: string | null | undefined,
  field: string,
  max: number,
): string | null {
  const normalized = cleanText(value);
  if (normalized && normalized.length > max) {
    throw new ValidationError([
      { field, message: `Must have at most ${max} characters` },
    ]);
  }
  return normalized;
}

function requireTitle(value: string | null | undefined): string {
  const title = optionalText(
    value?.replace(/\s+/g, ' '),
    'title',
    FIELD_LIMITS.titleMax,
  );
  if (!title) {
    throw new ValidationError([{ field: 'title', message: 'Required' }]);
  }
  return title;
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

function normalizeDate(
  value: string | null | undefined,
  field: string,
): string | null {
  const normalized = cleanText(value);
  if (!normalized) return null;
  const date = new Date(`${normalized}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(normalized) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== normalized
  ) {
    throw new ValidationError([
      { field, message: 'Must be a valid YYYY-MM-DD date' },
    ]);
  }
  return normalized;
}

function normalizeSlots(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (
    !Number.isInteger(value) ||
    value < FIELD_LIMITS.slotsMin ||
    value > FIELD_LIMITS.slotsMax
  ) {
    throw new ValidationError([
      {
        field: 'slots',
        message: `Must be a whole number between ${FIELD_LIMITS.slotsMin} and ${FIELD_LIMITS.slotsMax}`,
      },
    ]);
  }
  return value;
}

function normalizeSkills(values: string[]): string[] {
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const [index, value] of values.entries()) {
    const skill = optionalText(
      value.replace(/\s+/g, ' '),
      `skills.${index}`,
      FIELD_LIMITS.skillMax,
    );
    if (!skill) continue;
    const key = skill.toLocaleLowerCase('es-PE');
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push(skill);
  }
  if (skills.length > FIELD_LIMITS.skillsMaxCount) {
    throw new ValidationError([
      {
        field: 'skills',
        message: `Must have at most ${FIELD_LIMITS.skillsMaxCount} items`,
      },
    ]);
  }
  return skills;
}

/** Order of TIME_SLOTS, without repeats. */
function normalizeTimeSlots(values: string[]): TimeSlot[] {
  for (const [index, value] of values.entries()) {
    if (!(TIME_SLOTS as readonly string[]).includes(value)) {
      throw new ValidationError([
        { field: `timeSlots.${index}`, message: 'Unsupported value' },
      ]);
    }
  }
  return TIME_SLOTS.filter((slot) => values.includes(slot));
}

export function isInsidePeru(lat: number, lng: number): boolean {
  return (
    lat >= PERU_BOUNDS.minLat &&
    lat <= PERU_BOUNDS.maxLat &&
    lng >= PERU_BOUNDS.minLng &&
    lng <= PERU_BOUNDS.maxLng
  );
}

function normalizeLocation(
  input: Partial<OpportunityLocation> | null,
): OpportunityLocation | null {
  if (input === null) return null;
  const districtCode = cleanText(input.districtCode);
  if (districtCode && !/^\d{6}$/.test(districtCode)) {
    throw new ValidationError([
      { field: 'location.districtCode', message: 'Must have 6 digits' },
    ]);
  }
  const address = optionalText(
    input.address?.replace(/\s+/g, ' '),
    'location.address',
    FIELD_LIMITS.addressMax,
  );
  const lat = input.lat ?? null;
  const lng = input.lng ?? null;
  if ((lat === null) !== (lng === null)) {
    throw new ValidationError([
      {
        field: 'location.coordinates',
        message: 'Latitude and longitude go together',
      },
    ]);
  }
  if (lat !== null && lng !== null && !isInsidePeru(lat, lng)) {
    throw new ValidationError([
      { field: 'location.coordinates', message: 'Must be inside Peru' },
    ]);
  }
  if (!districtCode && !address && lat === null) return null;
  return { districtCode, address, lat, lng };
}

type EditableProps = Pick<
  OpportunityProps,
  | 'title'
  | 'description'
  | 'requirements'
  | 'category'
  | 'skills'
  | 'modality'
  | 'schedule'
  | 'timeSlots'
  | 'startDate'
  | 'endDate'
  | 'slots'
  | 'location'
>;

/** Applies the input over the current values, checking format and length only. */
function applyInput(
  current: EditableProps,
  input: OpportunityInput,
): EditableProps {
  const next: EditableProps = {
    title:
      input.title === undefined ? current.title : requireTitle(input.title),
    description:
      input.description === undefined
        ? current.description
        : optionalText(
            input.description,
            'description',
            FIELD_LIMITS.descriptionMax,
          ),
    requirements:
      input.requirements === undefined
        ? current.requirements
        : optionalText(
            input.requirements,
            'requirements',
            FIELD_LIMITS.requirementsMax,
          ),
    category:
      input.category === undefined
        ? current.category
        : ensureAllowed(input.category, OPPORTUNITY_CATEGORIES, 'category'),
    skills:
      input.skills === undefined
        ? current.skills
        : normalizeSkills(input.skills),
    modality:
      input.modality === undefined
        ? current.modality
        : ensureAllowed(input.modality, OPPORTUNITY_MODALITIES, 'modality'),
    timeSlots:
      input.timeSlots === undefined
        ? current.timeSlots
        : normalizeTimeSlots(input.timeSlots),
    schedule:
      input.schedule === undefined
        ? current.schedule
        : optionalText(input.schedule, 'schedule', FIELD_LIMITS.scheduleMax),
    startDate:
      input.startDate === undefined
        ? current.startDate
        : normalizeDate(input.startDate, 'startDate'),
    endDate:
      input.endDate === undefined
        ? current.endDate
        : normalizeDate(input.endDate, 'endDate'),
    slots:
      input.slots === undefined ? current.slots : normalizeSlots(input.slots),
    location:
      input.location === undefined
        ? current.location
        : normalizeLocation(input.location),
  };
  // A remote opportunity has no place: nothing about it is kept.
  if (next.modality === 'remote') next.location = null;
  return next;
}

/** Every rule a published opportunity must keep, as field errors. */
function publicationErrors(props: EditableProps, today: string): FieldError[] {
  const errors: FieldError[] = [];
  const required = (field: string, missing: boolean) => {
    if (missing) errors.push({ field, message: 'Required' });
  };
  required('description', !props.description);
  required('requirements', !props.requirements);
  required('category', !props.category);
  required('skills', props.skills.length === 0);
  required('modality', !props.modality);
  required('schedule', !props.schedule);
  required('timeSlots', props.timeSlots.length === 0);
  required('startDate', !props.startDate);
  required('endDate', !props.endDate);
  required('slots', props.slots === null);
  if (props.modality && props.modality !== 'remote') {
    required('location.districtCode', !props.location?.districtCode);
    required('location.address', !props.location?.address);
    required('location.coordinates', props.location?.lat == null);
  }
  if (props.startDate && props.endDate && props.endDate < props.startDate) {
    errors.push({ field: 'endDate', message: 'Must be on or after startDate' });
  } else if (props.endDate && props.endDate < today) {
    errors.push({ field: 'endDate', message: 'Must not be in the past' });
  }
  return errors;
}

/**
 * Volunteer opportunity of a pilot organization. Drafts only check format;
 * publishing (and every later edit) checks the full publication rules.
 */
export class Opportunity {
  private constructor(private readonly props: OpportunityProps) {}

  static createDraft(params: {
    id: string;
    organizationId: string;
    createdBy: string;
    input: OpportunityInput;
    now: Date;
  }): Opportunity {
    const empty: EditableProps = {
      title: requireTitle(params.input.title),
      description: null,
      requirements: null,
      category: null,
      skills: [],
      modality: null,
      schedule: null,
      timeSlots: [],
      startDate: null,
      endDate: null,
      slots: null,
      location: null,
    };
    return new Opportunity({
      id: params.id,
      organizationId: params.organizationId,
      createdBy: params.createdBy,
      status: 'draft',
      ...applyInput(empty, params.input),
      images: [],
      removal: null,
      publishedAt: null,
      createdAt: params.now,
      updatedAt: params.now,
    });
  }

  static restore(props: OpportunityProps): Opportunity {
    return new Opportunity(cloneProps(props));
  }

  get id(): string {
    return this.props.id;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get title(): string {
    return this.props.title;
  }

  get location(): OpportunityLocation | null {
    return this.props.location ? { ...this.props.location } : null;
  }

  get images(): OpportunityImage[] {
    return this.props.images.map((image) => ({ ...image }));
  }

  isOwnedBy(organizationId: string | null): boolean {
    return organizationId === this.props.organizationId;
  }

  /** Stored status, with `published` turning into `closed` after the end date (Lima). */
  statusAt(now: Date): OpportunityStatus {
    const { status, endDate } = this.props;
    if (status === 'published' && endDate !== null && endDate < limaDate(now)) {
      return 'closed';
    }
    return status;
  }

  acceptsApplicationsAt(now: Date): boolean {
    return this.statusAt(now) === 'published';
  }

  /** Only drafts and open published opportunities can change. */
  assertEditable(now: Date): void {
    const status = this.statusAt(now);
    if (status !== 'draft' && status !== 'published') {
      throw new OpportunityNotEditableError();
    }
  }

  update(input: OpportunityInput, now: Date): void {
    this.assertEditable(now);
    const next = applyInput(this.props, input);
    if (this.props.status === 'published') {
      const errors = publicationErrors(next, limaDate(now));
      if (errors.length > 0) throw new ValidationError(errors);
    }
    Object.assign(this.props, next, { updatedAt: now });
  }

  /** Visible right away, without approval. Publishing again changes nothing. */
  publish(now: Date): void {
    this.assertEditable(now);
    const errors = publicationErrors(this.props, limaDate(now));
    if (errors.length > 0) throw new ValidationError(errors);
    if (this.props.status === 'draft') {
      this.props.status = 'published';
      this.props.publishedAt = now;
      this.props.updatedAt = now;
    }
  }

  assertCanAddImage(kind: ImageKind, now: Date): void {
    this.assertEditable(now);
    const gallery = this.props.images.filter(
      (image) => image.kind === 'gallery',
    );
    if (kind === 'gallery' && gallery.length >= GALLERY_MAX_COUNT) {
      throw new ValidationError([
        {
          field: 'gallery',
          message: `Must have at most ${GALLERY_MAX_COUNT} images`,
        },
      ]);
    }
  }

  /** Returns the cover it replaces, so its file can be deleted. */
  addImage(
    image: { id: string; kind: ImageKind; publicId: string },
    now: Date,
  ): OpportunityImage | null {
    this.assertCanAddImage(image.kind, now);
    let replaced: OpportunityImage | null = null;
    let position = 0;
    if (image.kind === 'cover') {
      replaced =
        this.props.images.find((existing) => existing.kind === 'cover') ?? null;
      this.props.images = this.props.images.filter(
        (existing) => existing !== replaced,
      );
    } else {
      position = this.props.images.filter(
        (existing) => existing.kind === 'gallery',
      ).length;
    }
    this.props.images.push({ ...image, position, createdAt: now });
    this.props.updatedAt = now;
    return replaced;
  }

  removeImage(imageId: string, now: Date): OpportunityImage {
    this.assertEditable(now);
    const removed = this.props.images.find((image) => image.id === imageId);
    if (!removed) throw new NotFoundError('Image');
    let position = 0;
    this.props.images = this.props.images
      .filter((image) => image !== removed)
      .map((image) =>
        image.kind === 'gallery' ? { ...image, position: position++ } : image,
      );
    this.props.updatedAt = now;
    return removed;
  }

  /** Takes a published opportunity out of search, by a confirmed report or the admin. */
  remove(
    params: { reason: string; origin: string; actorId: string },
    now: Date,
  ): void {
    if (this.statusAt(now) !== 'published')
      throw new OpportunityNotEditableError();
    const reason = optionalText(
      params.reason,
      'reason',
      FIELD_LIMITS.removalReasonMax,
    );
    if (!reason) {
      throw new ValidationError([{ field: 'reason', message: 'Required' }]);
    }
    const origin = ensureAllowed(params.origin, REMOVAL_ORIGINS, 'origin');
    if (!origin) {
      throw new ValidationError([{ field: 'origin', message: 'Required' }]);
    }
    this.props.status = 'removed';
    this.props.removal = {
      reason,
      origin,
      removedBy: params.actorId,
      removedAt: now,
    };
    this.props.updatedAt = now;
  }

  toProps(): OpportunityProps {
    return cloneProps(this.props);
  }
}

function cloneProps(props: OpportunityProps): OpportunityProps {
  return {
    ...props,
    skills: [...props.skills],
    timeSlots: [...props.timeSlots],
    location: props.location ? { ...props.location } : null,
    images: props.images.map((image) => ({ ...image })),
    removal: props.removal ? { ...props.removal } : null,
  };
}
