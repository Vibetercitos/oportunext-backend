export type AccountLinkPath = 'set-password' | 'reset-password';

/**
 * Link to a frontend page with the token in the fragment (`#token=...`): the
 * fragment never reaches the server that hosts the frontend, so the token does
 * not end up in its logs.
 */
export function buildAccountLink(
  frontendUrl: string,
  path: AccountLinkPath,
  token: string,
): string {
  const base = frontendUrl.endsWith('/') ? frontendUrl : `${frontendUrl}/`;
  const url = new URL(path, base);
  url.hash = `token=${encodeURIComponent(token)}`;
  return url.toString();
}
