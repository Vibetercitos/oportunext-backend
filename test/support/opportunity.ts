import { limaDate } from '../../src/modules/opportunity/domain/opportunity.js';
import { EmbeddingPort } from '../../src/modules/opportunity/application/ports/embedding.port.js';
import { GeocodingPort } from '../../src/modules/opportunity/application/ports/geocoding.port.js';
import { OpportunityImageStoragePort } from '../../src/modules/opportunity/application/ports/opportunity-image-storage.port.js';
import {
  FakeGeocoder,
  FakeImageStorage,
} from '../../src/modules/opportunity/application/testing/in-memory-adapters.js';
import type { FixedClock } from '../../src/modules/identity/application/testing/in-memory-adapters.js';
import {
  bearer,
  createIdentityTestApp,
  createManager,
  type IdentityTestApp,
  login,
  type Session,
  seedAdmin,
  ADMIN,
} from './identity.js';

export interface OpportunityTestApp extends IdentityTestApp {
  geocoder: FakeGeocoder;
  storage: FakeImageStorage;
}

/**
 * Full app with Nominatim and Cloudinary replaced by fakes: the e2e never
 * calls external services.
 */
export async function createOpportunityTestApp(
  options: { clock?: FixedClock; embedder?: EmbeddingPort } = {},
): Promise<OpportunityTestApp> {
  const geocoder = new FakeGeocoder();
  const storage = new FakeImageStorage();
  const t = await createIdentityTestApp({
    clock: options.clock,
    override: (builder) => {
      const overridden = builder
        .overrideProvider(GeocodingPort)
        .useValue(geocoder)
        .overrideProvider(OpportunityImageStoragePort)
        .useValue(storage);
      return options.embedder
        ? overridden.overrideProvider(EmbeddingPort).useValue(options.embedder)
        : overridden;
    },
  });
  return { ...t, geocoder, storage };
}

/** Admin session plus a manager of a new organization. */
export async function adminAndManager(
  t: IdentityTestApp,
  managerEmail = 'gestor@techo.pe',
  organizationName = 'Techo Perú',
): Promise<{ admin: Session; manager: Session; organizationId: string }> {
  await seedAdmin(t).catch(() => undefined);
  const admin = await login(t, ADMIN.email, ADMIN.password);
  const organization = await createManager(
    t,
    admin,
    managerEmail,
    organizationName,
  );
  const manager = await login(t, managerEmail);
  return { admin, manager, organizationId: organization.id };
}

/** YYYY-MM-DD, `days` from today: the e2e runs with the real clock. */
/** Date `days` from today in Lima, the "today" the API uses (UTC is a day ahead from 19:00). */
export function daysFromToday(days: number): string {
  return limaDate(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

/** Everything a published in-person opportunity in Cusco needs. */
export function completeOpportunity() {
  return {
    title: 'Apoyo escolar en Wanchaq',
    description: 'Reforzamiento de matemática para primaria.',
    requirements: 'Mayor de 18 años.',
    category: 'education',
    skills: ['Matemática', 'Paciencia'],
    modality: 'in_person',
    schedule: 'Sábados de 9:00 a 12:00',
    timeSlots: ['weekends'],
    startDate: daysFromToday(20),
    endDate: daysFromToday(60),
    slots: 10,
    location: {
      districtCode: '080108',
      address: 'Av. Tullumayo 123',
      lat: -13.521389,
      lng: -71.966667,
    },
  };
}

export { bearer };
