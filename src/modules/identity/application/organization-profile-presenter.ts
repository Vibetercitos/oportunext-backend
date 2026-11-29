import type { Organization } from '../domain/organization.js';
import type { OrganizationFileStoragePort } from './ports/organization-file-storage.port.js';
import type {
  OrganizationOpportunitiesPort,
  PublishedOpportunity,
} from './ports/organization-opportunities.port.js';

export interface OrganizationProfileView {
  id: string;
  name: string;
  description: string | null;
  /** Up to 3 causes of the single catalog. */
  causes: string[];
  /** Compatibility: the first cause, for clients that still read one value. */
  category: string | null;
  department: string | null;
  province: string | null;
  district: string | null;
  logoUrl: string | null;
  galleryUrls: string[];
  socialLinks: string[];
  publishedOpportunities: PublishedOpportunity[];
}

/** Same view for everyone: there is no field hidden by role in this profile. */
export class OrganizationProfilePresenter {
  constructor(
    private readonly storage: OrganizationFileStoragePort,
    private readonly opportunities: OrganizationOpportunitiesPort,
  ) {}

  async present(organization: Organization): Promise<OrganizationProfileView> {
    const props = organization.toProps();
    return {
      id: props.id,
      name: props.name,
      description: props.description,
      causes: props.causes,
      category: props.causes[0] ?? null,
      department: props.department,
      province: props.province,
      district: props.district,
      logoUrl: props.logoKey ? await this.storage.createReadUrl(props.logoKey) : null,
      galleryUrls: await Promise.all(
        props.galleryKeys.map((key) => this.storage.createReadUrl(key)),
      ),
      socialLinks: props.socialLinks,
      publishedOpportunities: await this.opportunities.publishedBy(props.id),
    };
  }
}
