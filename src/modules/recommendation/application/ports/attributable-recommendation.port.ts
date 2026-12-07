/** Public read port used when a postulation claims recommendation origin. */
export abstract class AttributableRecommendationPort {
  abstract wasOpenedBy(id: string, volunteerId: string, opportunityId: string): Promise<boolean>;
}
