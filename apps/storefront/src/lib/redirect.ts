/**
 * Where to go after signing in. Only paths on this site: "//evil.example" and "/\evil.example"
 * would leave it (browsers read both as another host), so they fall back.
 * A plain module, so server pages and client forms can both use it.
 */
export function safeNext(next: string | null | undefined, fallback = '/account'): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : fallback;
}
