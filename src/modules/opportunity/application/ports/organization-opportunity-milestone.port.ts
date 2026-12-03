export abstract class OrganizationOpportunityMilestone {
  abstract exists(organizationId: string): Promise<boolean>;
}
