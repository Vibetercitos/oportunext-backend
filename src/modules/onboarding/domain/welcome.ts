export function welcomeEnabledFor(createdAt: Date, cutoff?: string): boolean {
  return cutoff !== undefined && createdAt.getTime() >= Date.parse(cutoff);
}
