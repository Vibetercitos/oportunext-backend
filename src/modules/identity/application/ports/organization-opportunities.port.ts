export interface PublishedOpportunity {
  id: string;
  title: string;
  area: string;
}

/**
 * Read-only port into `convocatorias/publicacion` (not implemented yet).
 * Mirrors the pattern already used by `moderacion` -> `convocatorias`: a
 * public port, never direct access to the other module's table.
 */
export abstract class OrganizationOpportunitiesPort {
  abstract publishedBy(organizationId: string): Promise<PublishedOpportunity[]>;
}
