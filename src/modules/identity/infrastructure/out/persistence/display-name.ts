/** "Nombres Apellidos" of an account, or null if it has no names yet. */
export function displayNameOf(user: { firstName: string | null; lastName: string | null }): string | null {
  return [user.firstName, user.lastName].filter(Boolean).join(' ') || null;
}
