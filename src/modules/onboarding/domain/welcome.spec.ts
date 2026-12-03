import { welcomeEnabledFor } from './welcome.js';

describe('welcome cutoff', () => {
  it('includes accounts created exactly at or after the UTC cutoff only', () => {
    const cutoff = '2026-12-01T00:00:00Z';
    expect(welcomeEnabledFor(new Date('2026-11-30T23:59:59Z'), cutoff)).toBe(false);
    expect(welcomeEnabledFor(new Date(cutoff), cutoff)).toBe(true);
    expect(welcomeEnabledFor(new Date('2026-12-01T00:00:01Z'), cutoff)).toBe(true);
    expect(welcomeEnabledFor(new Date(cutoff))).toBe(false);
  });
});
