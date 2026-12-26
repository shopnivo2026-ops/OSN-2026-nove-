import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearFailedLogins,
  createAdminSessionToken,
  hashPassword,
  isLoginRateLimited,
  normalizeAdminUsername,
  recordFailedLogin,
  revokeAdminSessionToken,
  stripInvisibleMarks,
  verifyAdminSessionToken,
  verifyPassword,
} from './adminAuth.ts';

test('hashPassword and verifyPassword round-trip correctly', () => {
  const hash = hashPassword('ScoutPass2026!');
  assert.equal(hash.split(':').length, 2);
  assert.equal(verifyPassword('ScoutPass2026!', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);
  assert.equal(verifyPassword('ScoutPass2026!', 'malformed'), false);
  assert.equal(verifyPassword('ScoutPass2026!', 'salt:short'), false);
});

test('normalizeAdminUsername and stripInvisibleMarks remove bidi/zero-width marks', () => {
  assert.equal(normalizeAdminUsername('\u200E Admin\u200F '), 'admin');
  assert.equal(stripInvisibleMarks('\uFEFF1234\u200B5678\u200E'), '12345678');
  assert.equal(stripInvisibleMarks('plain text'), 'plain text');
});

test('create, verify, and revoke admin session token', () => {
  const token = createAdminSessionToken('admin');
  const payload = verifyAdminSessionToken(token);
  assert.ok(payload);
  assert.equal(payload.sub, 'admin');
  assert.equal(payload.role, 'admin');

  assert.equal(verifyAdminSessionToken(`${token}x`), null);
  revokeAdminSessionToken(token);
  assert.equal(verifyAdminSessionToken(token), null);
});

test('login rate limiter blocks after max attempts and clears on success', () => {
  const ip = '198.51.100.42';
  clearFailedLogins(ip);
  assert.equal(isLoginRateLimited(ip), false);
  for (let i = 0; i < 8; i++) {
    recordFailedLogin(ip);
  }
  assert.equal(isLoginRateLimited(ip), true);
  clearFailedLogins(ip);
  assert.equal(isLoginRateLimited(ip), false);
});
