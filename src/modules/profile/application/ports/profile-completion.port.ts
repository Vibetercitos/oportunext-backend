/** Public port for other modules: whether a volunteer's profile is complete. */
export abstract class ProfileCompletionPort {
  abstract isComplete(userId: string): Promise<boolean>;
}
