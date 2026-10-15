import { Inject, Injectable } from '@nestjs/common';
import { ApplicationCountPort } from '../../../application/ports/application-count.port.js';
import { ApplicationRepositoryPort } from '../../../application/ports/application.repository.port.js';

@Injectable()
export class ApplicationCountAdapter extends ApplicationCountPort {
  constructor(@Inject(ApplicationRepositoryPort) private readonly applications: ApplicationRepositoryPort) { super(); }
  getCounts(opportunityIds: string[]) {
    return this.applications.getCounts(opportunityIds);
  }
}
