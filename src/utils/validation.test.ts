import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCounterValue,
  generateTrackingCode,
  isValidTrackingCode,
  maskDisplayName,
  normalizeTrackingCode,
  sanitizeRegistrationForFirestore,
  validatePhotoFile,
  validateRegistrationInput,
} from './validation.ts';

test('generateTrackingCode produces valid OSN-JS-YYYY-XXXXXX format', () => {
  const code = generateTrackingCode(2026, () => 0.42);
  assert.equal(isValidTrackingCode(code), true);
  assert.match(code, /^OSN-JS-2026-[A-Z0-9]{6}$/);
});

test('normalizeTrackingCode trims and uppercases input', () => {
  assert.equal(normalizeTrackingCode('  osn-js-2026-ab12cd '), 'OSN-JS-2026-AB12CD');
  assert.equal(isValidTrackingCode('  osn-js-2026-ab12cd '), true);
  assert.equal(isValidTrackingCode('INVALID-CODE'), false);
});

test('maskDisplayName hides full surname for PII safety', () => {
  assert.equal(maskDisplayName('يوسف الإدريسي'), 'يوسف ا.');
  assert.equal(maskDisplayName('  أحمد بن علي  '), 'أحمد ع.');
  assert.equal(maskDisplayName('مريم'), 'مريم');
});

test('validateRegistrationInput catches missing required fields and passes valid payload', () => {
  const emptyErrors = validateRegistrationInput({
    fullName: '',
    birthDate: '',
    troop: '',
    stage: 'kashaf',
    phone: '',
    email: 'not-an-email',
    city: '',
    educationLevel: '',
    hasPhoto: false,
  });
  assert.ok(emptyErrors.fullName);
  assert.ok(emptyErrors.birthDate);
  assert.ok(emptyErrors.troop);
  assert.ok(emptyErrors.phone);
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.city);
  assert.ok(emptyErrors.educationLevel);

  const validErrors = validateRegistrationInput({
    fullName: 'سلمى بنعمر',
    birthDate: '2010-05-14',
    troop: 'فوج الأمل — جمعة سحيم',
    stage: 'kashaf',
    phone: '0612345678',
    whatsapp: '0612345678',
    email: 'salma@example.com',
    city: 'جمعة سحيم',
    address: 'حي الأمل رقم 14',
    educationLevel: 'الثالثة إعدادي',
    schoolName: 'ثانوية جمعة سحيم الإعدادية',
    guardianName: 'محمد بنعمر',
    guardianPhone: '0661234567',
    hasPhoto: true,
  });
  assert.deepEqual(validErrors, {});
});

test('validatePhotoFile enforces mime type and 5MB max size', () => {
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 200_000 }).valid, true);
  assert.equal(validatePhotoFile({ type: 'image/png', size: 4_000_000 }).valid, true);
  assert.deepEqual(validatePhotoFile({ type: 'application/pdf', size: 1000 }), { valid: false, reason: 'type' });
  assert.deepEqual(validatePhotoFile({ type: 'image/jpeg', size: 6 * 1024 * 1024 }), { valid: false, reason: 'size' });
});

test('computeCounterValue interpolates smoothly from 0 to target', () => {
  assert.equal(computeCounterValue(120, 0), 0);
  const mid = computeCounterValue(120, 0.5);
  assert.ok(mid > 60 && mid < 120, `Expected ease-out mid > 60, got ${mid}`);
  assert.equal(computeCounterValue(120, 1), 120);
  assert.equal(computeCounterValue(120, 1.5), 120);
});

test('sanitizeRegistrationForFirestore trims values and omits blank optionals', () => {
  const clean = sanitizeRegistrationForFirestore({
    fullName: '  يوسف الإدريسي  ',
    birthDate: '2009-01-20',
    troop: 'فوج النور الكشفي',
    stage: 'motaqadem',
    phone: ' 0612345678 ',
    whatsapp: '   ',
    email: '  Youssef@Example.com ',
    city: 'جمعة سحيم',
    address: '',
    educationLevel: 'الجذع المشترك',
    hasPhoto: false,
  });
  assert.equal(clean.email, 'youssef@example.com');
  assert.equal('whatsapp' in clean, false);
  assert.equal('address' in clean, false);
});
