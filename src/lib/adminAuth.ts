import crypto from 'crypto';
import {
  normalizeActivationCodeInput,
  normalizeAdminUsername,
  stripInvisibleMarks,
} from '../utils/adminSetup.ts';

export { normalizeAdminUsername, stripInvisibleMarks };

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const SESSION_SECRET =
  process.env['SESSION_SECRET'] && process.env['SESSION_SECRET'].length >= 16
    ? process.env['SESSION_SECRET']
    : crypto.randomBytes(32).toString('hex');

const revokedTokens = new Set<string>();

import { normalizeStaffRole, type StaffRole } from '../utils/rbac.ts';

export interface AdminSessionPayload {
  sub: string;
  role: StaffRole;
  scopeBranch?: string;
  scopeTroop?: string;
  exp: number;
  jti: string;
}

export interface MemberSessionPayload {
  sub: string;
  role: 'member';
  trackingCode: string;
  exp: number;
  jti: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex || keyHex.length !== 128) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function normalizeActivationCode(raw: string): string {
  return normalizeActivationCodeInput(raw);
}

export function generateActivationToken(): { rawToken: string; tokenHash: string; expiresAt: Date } {
  const rawToken = String(crypto.randomInt(100000, 1000000));
  const tokenHash = hashActivationToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  return { rawToken, tokenHash, expiresAt };
}

export function hashActivationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(normalizeActivationCode(rawToken)).digest('hex');
}

export function compareActivationTokenHash(rawToken: string, storedHash: string | null | undefined): boolean {
  const cleaned = normalizeActivationCode(rawToken);
  if (!cleaned || !storedHash || storedHash.length !== 64) return false;
  try {
    const computed = Buffer.from(hashActivationToken(cleaned), 'hex');
    const stored = Buffer.from(storedHash, 'hex');
    if (computed.length !== stored.length) return false;
    return crypto.timingSafeEqual(computed, stored);
  } catch {
    return false;
  }
}

export function createAdminSessionToken(
  username: string,
  options?: { role?: string; scopeBranch?: string; scopeTroop?: string }
): string {
  const payload: AdminSessionPayload = {
    sub: username,
    role: normalizeStaffRole(options?.role || 'general_director'),
    scopeBranch: options?.scopeBranch?.trim() || undefined,
    scopeTroop: options?.scopeTroop?.trim() || undefined,
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyAdminSessionToken(token: string): AdminSessionPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload & { role?: string };
    if (
      typeof parsed?.sub !== 'string' ||
      typeof parsed?.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    const normalizedRole = normalizeStaffRole(parsed.role || 'general_director');
    return {
      sub: parsed.sub,
      role: normalizedRole,
      scopeBranch: parsed.scopeBranch,
      scopeTroop: parsed.scopeTroop,
      exp: parsed.exp,
      jti: parsed.jti,
    };
  } catch {
    return null;
  }
}

export function createMemberSessionToken(username: string, trackingCode: string): string {
  const payload: MemberSessionPayload = {
    sub: username,
    role: 'member',
    trackingCode,
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyMemberSessionToken(token: string): MemberSessionPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as MemberSessionPayload;
    if (
      typeof parsed?.sub !== 'string' ||
      parsed.role !== 'member' ||
      typeof parsed?.trackingCode !== 'string' ||
      !parsed.trackingCode ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function revokeAdminSessionToken(token: string): void {
  if (!token) return;
  if (revokedTokens.size > 500) {
    revokedTokens.clear();
  }
  revokedTokens.add(token);
}

// Simple in-memory login attempt limiter per IP with bounded cleanup
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

function pruneExpiredAttempts(now: number): void {
  if (loginAttempts.size < 200) return;
  for (const [key, val] of loginAttempts.entries()) {
    if (now > val.resetAt) loginAttempts.delete(key);
  }
}

export function isLoginRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ipKey);
  if (!entry) return false;
  if (now > entry.resetAt) {
    loginAttempts.delete(ipKey);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

export function recordFailedLogin(ipKey: string): void {
  const now = Date.now();
  pruneExpiredAttempts(now);
  const entry = loginAttempts.get(ipKey);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ipKey, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearFailedLogins(ipKey: string): void {
  loginAttempts.delete(ipKey);
}
