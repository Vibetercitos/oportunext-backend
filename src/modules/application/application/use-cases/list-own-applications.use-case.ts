import type { Application } from '../../domain/application.js';
import type {
  ApplicationRepositoryPort,
  PaginatedResult,
} from '../ports/application.repository.port.js';

export interface ListOwnApplicationsInput {
  volunteerUserId: string;
  page?: number;
  pageSize?: number;
}

export class ListOwnApplicationsUseCase {
  constructor(private readonly applicationRepo: ApplicationRepositoryPort) {}

  async execute(
    input: ListOwnApplicationsInput,
  ): Promise<PaginatedResult<Application>> {
    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20));

    return this.applicationRepo.findByVolunteerId(
      input.volunteerUserId,
      page,
      pageSize,
    );
  }
}
