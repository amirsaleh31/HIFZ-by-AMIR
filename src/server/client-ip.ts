/**
 * Safe client IP resolution for Express endpoints.
 *
 * Security principle:
 * - NEVER blindly trust the leftmost `X-Forwarded-For` entry supplied by the caller.
 * - By default (`TRUST_PROXY` unset or `0`), ignore `X-Forwarded-For` completely and rely
 *   only on the socket remote address.
 * - When deployed behind a verified reverse proxy (e.g., Cloud Run / Vercel / Cloudflare),
 *   set `TRUST_PROXY` to the exact trusted hop count (e.g. `1` or `2`). We then read from
 *   the right-most untrusted hop rather than the spoofable leftmost client entry.
 */

export function parseTrustProxyHops(rawEnvValue: string | undefined): number {
  const clean = (rawEnvValue ?? '').trim().toLowerCase();
  if (!clean || clean === 'false' || clean === '0') return 0;
  if (clean === 'true') return 1;
  const parsed = Number.parseInt(clean, 10);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 10) return 0;
  return parsed;
}

const VALID_IP_REGEX = /^[0-9a-fA-F.:%]{3,64}$/;

function sanitizeIpCandidate(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || !VALID_IP_REGEX.test(trimmed)) return null;
  return trimmed;
}

export function resolveTrustedClientIp(params: {
  forwardedForHeader: string | string[] | undefined;
  remoteAddress: string | undefined;
  trustProxyHops: number;
}): { ip: string; trustMode: 'socket-only' | 'proxy-hops' } {
  const socketIp = sanitizeIpCandidate(params.remoteAddress) ?? 'anon';
  const hops = Number.isInteger(params.trustProxyHops) ? Math.max(0, params.trustProxyHops) : 0;

  if (hops === 0) {
    return { ip: socketIp, trustMode: 'socket-only' };
  }

  const rawHeader = Array.isArray(params.forwardedForHeader)
    ? params.forwardedForHeader.join(',')
    : params.forwardedForHeader ?? '';

  if (!rawHeader.trim()) {
    return { ip: socketIp, trustMode: 'socket-only' };
  }

  const entries = rawHeader
    .split(',')
    .map((part) => sanitizeIpCandidate(part))
    .filter((ip): ip is string => Boolean(ip));

  if (entries.length === 0) {
    return { ip: socketIp, trustMode: 'socket-only' };
  }

  // Pick the entry `hops` positions from the RIGHT so client-prepended spoofed IPs are ignored.
  const idx = Math.max(0, entries.length - hops);
  return { ip: entries[idx], trustMode: 'proxy-hops' };
}
