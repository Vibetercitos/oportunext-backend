export interface ApplicationCounts {
  opportunityId: string;
  total: number;
  pendingReview: number;
}

/** Exported for the manager opportunity list to request counts in one query. */
export abstract class ApplicationCountPort {
  abstract getCounts(opportunityIds: string[]): Promise<ApplicationCounts[]>;
}
