/**
 * Single catalog of causes: the opportunity category, the volunteer's
 * interests and the organization's field all use these codes.
 */
export const CAUSES = [
  'education',
  'environment',
  'health',
  'culture',
  'animals',
  'food',
] as const;
export type Cause = (typeof CAUSES)[number];

/** Spanish codes used by the profile and the organization before the single catalog. */
const LEGACY_ALIASES: Record<string, Cause> = {
  educacion: 'education',
  medio_ambiente: 'environment',
  ambiente: 'environment',
  salud: 'health',
  cultura: 'culture',
  animales: 'animals',
  alimentacion: 'food',
};

export function isCause(value: string): value is Cause {
  return (CAUSES as readonly string[]).includes(value);
}

/** The code of the cause, also from a legacy Spanish code; null if it is none. */
export function toCause(value: string | null | undefined): Cause | null {
  if (!value) return null;
  const key = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\s-]+/g, '_');
  if (isCause(key)) return key;
  return LEGACY_ALIASES[key] ?? null;
}
