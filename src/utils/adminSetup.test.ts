import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeAdminUsername,
  stripInvisibleMarks,
  validateInitialPasswordSetup,
} from './adminSetup.ts';

test('stripInvisibleMarks and normalizeAdminUsername clean rtl/bidi characters', () => {
  assert.equal(normalizeAdminUsername('\u200E Admin\u200F '), 'admin');
  assert.equal(stripInvisibleMarks('\uFEFF43697451\u200B'), '43697451');
});

test('validateInitialPasswordSetup enforces username, min length, max length, and confirmation', () => {
  assert.deepEqual(
    validateInitialPasswordSetup({
      username: 'admin',
      password: '123',
      confirmPassword: '123',
    }),
    { ok: false, username: 'admin', password: '123', errorCode: 'PASSWORD_TOO_SHORT' }
  );

  assert.deepEqual(
    validateInitialPasswordSetup({
      username: 'admin',
      password: 'ScoutPassword1',
      confirmPassword: 'ScoutPassword2',
    }),
    {
      ok: false,
      username: 'admin',
      password: 'ScoutPassword1',
      errorCode: 'PASSWORDS_MISMATCH',
    }
  );

  assert.deepEqual(
    validateInitialPasswordSetup({
      username: 'bad user',
      password: 'ScoutPassword1',
      confirmPassword: 'ScoutPassword1',
    }),
    {
      ok: false,
      username: 'bad user',
      password: 'ScoutPassword1',
      errorCode: 'INVALID_USERNAME',
    }
  );

  assert.deepEqual(
    validateInitialPasswordSetup({
      username: ' Admin ',
      password: '\u200EScout2026',
      confirmPassword: 'Scout2026',
    }),
    {
      ok: true,
      username: 'admin',
      password: 'Scout2026',
    }
  );
});
