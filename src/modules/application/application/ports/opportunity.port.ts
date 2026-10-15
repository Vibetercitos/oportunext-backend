export interface OpportunitySnapshot {
  id: string;
  organizationId: string;
  status: 'draft' | 'published' | 'closed' | 'removed';
  acceptsApplications: boolean;
  organizationIsActive: boolean;
  title: string;
  organizationName: string;
  category: string;
}

/** Contract to be provided by OpportunityModule. No application query reads its tables. */
export abstract class OpportunityPort {
  abstract findById(id: string): Promise<OpportunitySnapshot | null>;
  abstract findByIds(ids: string[]): Promise<OpportunitySnapshot[]>;
}
