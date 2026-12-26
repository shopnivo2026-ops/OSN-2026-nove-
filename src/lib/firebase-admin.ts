import crypto from 'node:crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIREBASE_ISSUER = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const CLOCK_SKEW_SECONDS = 300;
const FALLBACK_CACHE_MS = 3600 * 1000;

export interface DecodedIdToken {
  aud: string;
  auth_time: number;
  email?: string;
  email_verified?: boolean;
  exp: number;
  iat: number;
  iss: string;
  sub: string;
  uid: string;
  [key: string]: unknown;
}

let cachedCerts: Record<string, string> = {};
let cacheExpiresAt = 0;

function parseMaxAgeMs(cacheControlHeader: string | null): number {
  if (!cacheControlHeader) return FALLBACK_CACHE_MS;
  const match = cacheControlHeader.match(/max-age=(\d+)/i);
  if (!match) return FALLBACK_CACHE_MS;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : FALLBACK_CACHE_MS;
}

async function fetchPublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cacheExpiresAt > now && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const response = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (HTTP ${response.status})`);
  }

  const certs = (await response.json()) as Record<string, string>;
  if (!certs || typeof certs !== 'object' || Object.keys(certs).length === 0) {
    throw new Error('Firebase public certificate payload is empty');
  }

  cachedCerts = certs;
  cacheExpiresAt = now + parseMaxAgeMs(response.headers.get('cache-control'));
  return cachedCerts;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

async function verifyIdToken(idToken: string): Promise<DecodedIdToken> {
  if (typeof idToken !== 'string' || !idToken.trim()) {
    throw new Error('Firebase ID token must be a non-empty string');
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Firebase ID token must have 3 JWT segments');
  }

  const [headerSegment, payloadSegment, signatureSegment] = parts;
  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerSegment);
  if (header.alg !== 'RS256') {
    throw new Error('Firebase ID token uses unsupported algorithm');
  }
  if (typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Firebase ID token is missing key ID (kid)');
  }

  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadSegment);
  const nowSec = Math.floor(Date.now() / 1000);

  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + CLOCK_SKEW_SECONDS) {
    throw new Error('Firebase ID token issued-at (iat) is in the future');
  }
  if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + CLOCK_SKEW_SECONDS) {
    throw new Error('Firebase ID token auth_time is invalid');
  }
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Firebase ID token audience (aud) mismatch');
  }
  if (payload.iss !== FIREBASE_ISSUER) {
    throw new Error('Firebase ID token issuer (iss) mismatch');
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject (sub) is invalid');
  }

  let certs = await fetchPublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await fetchPublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('No matching Google X.509 certificate found for Firebase ID token');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerSegment}.${payloadSegment}`);
  verifier.end();
  const signature = decodeBase64UrlBuffer(signatureSegment);

  if (!verifier.verify(certPem, signature)) {
    throw new Error('Firebase ID token signature verification failed');
  }

  return {
    ...(payload as Omit<DecodedIdToken, 'uid'>),
    uid: payload.sub,
  } as DecodedIdToken;
}

export const adminAuth = {
  verifyIdToken,
};
