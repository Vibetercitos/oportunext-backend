import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import type { Organization } from '../../domain/organization.js';

export interface OrganizationListItem {
  id: string;
  name: string;
  isActive: boolean;
  managers: { id: string; email: string; displayName?: string | null; isActive?: boolean; pending?: boolean }[];
  createdAt: Date;
  department?: string | null;
  district?: string | null;
  opportunityCount?: number;
}

export abstract class OrganizationRepositoryPort {
  abstract findById(id: string): Promise<Organization | null>;
  abstract insert(organization: Organization): Promise<void>;
  abstract update(organization: Organization): Promise<void>;
  abstract list(query: PageQuery): Promise<Page<OrganizationListItem>>;
}
