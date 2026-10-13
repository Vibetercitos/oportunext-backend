import type { Actor } from '../../../../shared/domain/actor.js';
import type { OpportunityInput } from '../../domain/opportunity.js';
import { OpportunityAccess } from '../opportunity-access.js';
import { OpportunityPresenter } from '../opportunity-presenter.js';
import { GeocodeAddress } from '../use-cases/geocode-address.use-case.js';
import {
  CreateOpportunity,
  GetOwnOpportunity,
  PublishOpportunity,
  UpdateOpportunity,
} from '../use-cases/opportunity-editing.use-cases.js';
import {
  ConfirmImage,
  RemoveImage,
  RequestImageUpload,
} from '../use-cases/opportunity-images.use-cases.js';
import {
  ListAllOpportunities,
  ListOwnOpportunities,
} from '../use-cases/opportunity-listing.use-cases.js';
import {
  OpportunityDirectory,
  RemoveOpportunity,
} from '../use-cases/opportunity-public-ports.js';
import {
  FakeGeocoder,
  FakeImageStorage,
  FakeLocations,
  FixedClock,
  InMemoryOpportunityQueries,
  InMemoryOpportunityRepository,
} from './in-memory-adapters.js';

export const MANAGER: Actor = {
  userId: 'manager-1',
  role: 'manager',
  orgId: 'org-1',
};
export const OTHER_MANAGER: Actor = {
  userId: 'manager-2',
  role: 'manager',
  orgId: 'org-2',
};
export const ADMIN: Actor = { userId: 'admin-1', role: 'admin', orgId: null };

/** Everything a published in-person opportunity in Cusco needs (now: 2026-10-12). */
export const COMPLETE_INPUT: OpportunityInput = {
  title: 'Apoyo escolar en Wanchaq',
  description: 'Reforzamiento de matemática para primaria.',
  requirements: 'Mayor de 18 años.',
  category: 'education',
  skills: ['Matemática', 'Paciencia'],
  modality: 'in_person',
  schedule: 'Sábados de 9:00 a 12:00',
  timeSlots: ['weekends'],
  startDate: '2026-11-01',
  endDate: '2026-12-15',
  slots: 10,
  location: {
    districtCode: '080108',
    address: 'Av. Tullumayo 123',
    lat: -13.5214,
    lng: -71.9667,
  },
};

/** Every opportunity use case wired to in-memory adapters, like the Nest module. */
export function createOpportunityHarness() {
  const clock = new FixedClock();
  const locations = new FakeLocations();
  const repository = new InMemoryOpportunityRepository();
  const queries = new InMemoryOpportunityQueries(repository, locations);
  queries.organizationNames.set('org-1', 'Techo Perú');
  const geocoder = new FakeGeocoder();
  const storage = new FakeImageStorage();
  const access = new OpportunityAccess(repository, locations);
  const presenter = new OpportunityPresenter(queries, storage);

  return {
    clock,
    locations,
    repository,
    geocoder,
    storage,
    create: new CreateOpportunity(repository, access, presenter, clock),
    update: new UpdateOpportunity(repository, access, presenter, clock),
    publish: new PublishOpportunity(repository, access, presenter, clock),
    getOwn: new GetOwnOpportunity(access, presenter, clock),
    geocode: new GeocodeAddress(locations, geocoder),
    requestImageUpload: new RequestImageUpload(access, storage, clock),
    confirmImage: new ConfirmImage(
      repository,
      access,
      storage,
      presenter,
      clock,
    ),
    removeImage: new RemoveImage(repository, access, storage, presenter, clock),
    listOwn: new ListOwnOpportunities(queries, presenter, clock),
    listAll: new ListAllOpportunities(queries, presenter, clock),
    directory: new OpportunityDirectory(repository, clock),
    removal: new RemoveOpportunity(repository, clock),
  };
}

export type OpportunityHarness = ReturnType<typeof createOpportunityHarness>;

/** A published opportunity of MANAGER's organization. */
export async function publishedOpportunity(
  h: OpportunityHarness,
  input: OpportunityInput = COMPLETE_INPUT,
) {
  const draft = await h.create.execute(MANAGER, input);
  return h.publish.execute(MANAGER, draft.id);
}
