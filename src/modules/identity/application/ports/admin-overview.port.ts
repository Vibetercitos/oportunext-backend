export interface OrganizationOverview {
  id: string;
  department: string | null;
  district: string | null;
  opportunityCount: number;
  removedCount: number;
  applicationCount: number;
  opportunities: { id: string; title: string; status: string }[];
}

export interface UserOverview {
  id: string;
  displayName: string | null;
  department: string | null;
  district: string | null;
  hasCv: boolean;
  hasProfile: boolean;
  applicationCount: number;
  acceptedCount: number;
  reportCount: number;
  lastApplication: { title: string; createdAt: Date } | null;
}

/** Read-only projection for the administrator; cross-module joins stay in its adapter. */
export abstract class AdminOverviewPort {
  abstract organization(id: string): Promise<OrganizationOverview | null>;
  abstract user(id: string): Promise<UserOverview | null>;
}
