import type { Application } from '../../domain/application.js';
import type { ApplicationCounts } from './application-count.port.js';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type ApplicationListFilter = 'all' | 'active' | 'resolved';
export interface ApplicationStatusCounts {
  all: number;
  active: number;
  resolved: number;
  accepted: number;
}

export abstract class ApplicationRepositoryPort {
  abstract save(application: Application): Promise<void>;
  abstract findById(id: string): Promise<Application | null>;
  abstract findByOpportunityAndVolunteer(
    opportunityId: string,
    volunteerId: string,
  ): Promise<Application | null>;
  abstract findByVolunteerId(
    volunteerId: string,
    page: number,
    pageSize: number,
    filter?: ApplicationListFilter,
  ): Promise<PaginatedResult<Application>>;
  abstract getStatusCountsByVolunteer(volunteerId: string): Promise<ApplicationStatusCounts>;
  abstract findByOpportunityId(
    opportunityId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedResult<Application>>;
  abstract getCounts(opportunityIds: string[]): Promise<ApplicationCounts[]>;
}
