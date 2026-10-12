import {
  OrganizationOpportunitiesPort,
  type PublishedOpportunity,
} from '../../../application/ports/organization-opportunities.port.js';

/**
 * Stand-in until `convocatorias/publicacion` exists: a published
 * organization profile is still valid with an empty opportunities list.
 */
export class EmptyOrganizationOpportunities extends OrganizationOpportunitiesPort {
  async publishedBy(_organizationId: string): Promise<PublishedOpportunity[]> {
    return [];
  }
}
