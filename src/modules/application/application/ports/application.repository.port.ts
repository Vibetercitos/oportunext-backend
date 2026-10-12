import type { Application } from '../../domain/application.js';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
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
  ): Promise<PaginatedResult<Application>>;
  abstract findByOpportunityId(
    opportunityId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedResult<Application>>;
}
