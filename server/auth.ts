import crypto from 'node:crypto';

const DEFAULT_SALT = 'fedc43494556b67f24cc1c7666b4799d';
const DEFAULT_HASH =
  'e0289b64412cc7db3dff69f71a5bc084b7281f0d9d0f46a127925486ddcb649740ff7f2a3a6757689d371897aefa1d57d968057440a988a0b30b263031cc946b';

const SESSION_COOKIE_NAME = 'portal_session';
const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours
const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_FAILURES = 15;

export interface Session {
  id: string;
  createdAt: number;
  expiresAt: number;
}

const sessions = new Map<string, Session>();
const failureLog = new Map<string, number[]>();

export function verifyPassword(candidate: unknown): boolean {
  if (typeof candidate !== 'string' || candidate.length === 0 || candidate.length > 128) {
    return false;
  }

  const salt = process.env.ASAV_PASSWORD_SALT || DEFAULT_SALT;
  const expectedHex = process.env.ASAV_PASSWORD_HASH || DEFAULT_HASH;

  try {
    const derived = crypto.scryptSync(candidate, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const recent = (failureLog.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  failureLog.set(ip, recent);
  return recent.length < MAX_FAILURES;
}

export function recordFailure(ip: string): void {
  const now = Date.now();
  const recent = (failureLog.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  recent.push(now);
  failureLog.set(ip, recent);
}

export function clearFailures(ip: string): void {
  failureLog.delete(ip);
}

export function createSession(): Session {
  const now = Date.now();
  const id = crypto.randomBytes(32).toString('hex');
  const session: Session = {
    id,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions.set(id, session);
  return session;
}

export function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = val;
  }
  return result;
}

export function getSession(req: Request): Session | null {
  const cookies = parseCookieHeader(req.headers.get('cookie'));
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return session;
}

export function revokeSession(req: Request): void {
  const cookies = parseCookieHeader(req.headers.get('cookie'));
  const token = cookies[SESSION_COOKIE_NAME];
  if (token) {
    sessions.delete(token);
  }
}

function isHttpsRequest(req: Request): boolean {
  try {
    const url = new URL(req.url);
    return url.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  } catch {
    return false;
  }
}

export function buildSessionCookie(sessionId: string, req: Request): string {
  const secure = isHttpsRequest(req) ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${sessionId}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(
    SESSION_TTL_MS / 1000
  )}${secure}`;
}

export function buildClearedSessionCookie(req: Request): string {
  const secure = isHttpsRequest(req) ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}

export function securityHeaders(): Record<string, string> {
  return {
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    Expires: '0',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  };
}
