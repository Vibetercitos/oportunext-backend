export interface DateRange {
  from: string;
  to: string;
}

export interface CountRate {
  numerator: number;
  denominator: number;
  rate: number | null;
}

export interface MetricsReport {
  from: string;
  to: string;
  calculatedAt: string;
  availableFrom: Record<string, string>;
  native: {
    views: number;
    uniqueVisitors: number;
    applications: number;
    accepted: number;
    rejected: number;
    withdrawn: number;
    acceptance: CountRate;
    withdrawal: CountRate;
    demand: { causes: Array<{ name: string; count: number }>; skills: Array<{ name: string; count: number }> };
    matching: {
      impressions: number;
      clicks: number;
      attributedApplications: number;
      attributedAcceptances: number;
      clickThrough: CountRate;
      applicationConversion: CountRate;
      acceptanceConversion: CountRate;
    };
  };
  external: {
    views: number;
    uniqueVisitors: number;
    outboundClicks: number;
  } | null;
}

export abstract class MetricsPort {
  abstract recordView(input: { eventId: string; opportunityId: string; visitorId: string }): Promise<void>;
  abstract recordOutboundClick(input: { eventId: string; opportunityId: string }): Promise<void>;
  abstract report(range: DateRange, organizationId: string, opportunityId: string | null): Promise<MetricsReport>;
  abstract opportunityBelongsToOrganization(opportunityId: string, organizationId: string): Promise<boolean>;
  abstract purgeOldEvents(): Promise<void>;
}
