import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyActivityDeltaToStats,
  applyStatusToStats,
  buildRegistrationsCsv,
  buildTrackingShareUrl,
  buildWhatsAppUrl,
  computeHeadShouldersCropRect,
  escapeCsvCell,
  estimateDataUrlBytes,
  filterRegistrations,
  formatByteSize,
  formatWhatsAppNumber,
  isSafeImageUrlOrDataUrl,
  isValidCompressedPhotoUrl,
  resolveMemberFullName,
} from './portalHelpers.ts';
import { DEFAULT_STATS, type RegistrationRecord } from '../types/scout.ts';

const sampleReg: RegistrationRecord = {
  trackingCode: 'OSN-JS-2026-AB12CD',
  fullName: 'يوسف الإدريسي',
  birthDate: '2008-04-12',
  troop: 'فوج الأمل — جمعة سحيم',
  stage: 'motaqadem',
  phone: '0612345678',
  email: 'youssef@example.com',
  city: 'جمعة سحيم',
  educationLevel: 'الأولى باكالوريا',
  hasPhoto: false,
  status: 'pending',
  createdAtMs: 1700000000000,
  updatedAtMs: 1700000000000,
};

test('formatWhatsAppNumber converts Moroccan local numbers to 212 format', () => {
  assert.equal(formatWhatsAppNumber('06 12 34 56 78'), '212612345678');
  assert.equal(formatWhatsAppNumber('+212661223344'), '212661223344');
  assert.equal(formatWhatsAppNumber('00212600112233'), '212600112233');
  assert.ok(buildWhatsAppUrl('0612345678', 'مرحبا').startsWith('https://wa.me/212612345678?text='));
});

test('buildTrackingShareUrl creates clean deep-link URL for QR codes', () => {
  assert.equal(
    buildTrackingShareUrl('OSN-JS-2026-AB12CD', 'https://example.com/'),
    'https://example.com/?track=OSN-JS-2026-AB12CD'
  );
});

test('applyStatusToStats increments only when crossing approved boundary', () => {
  const approved = applyStatusToStats(DEFAULT_STATS, 'pending', 'approved');
  assert.equal(approved.membersCount, DEFAULT_STATS.membersCount + 1);
  const unchanged = applyStatusToStats(approved, 'approved', 'approved');
  assert.equal(unchanged.membersCount, approved.membersCount);
  const reverted = applyStatusToStats(approved, 'approved', 'rejected');
  assert.equal(reverted.membersCount, DEFAULT_STATS.membersCount);
});

test('applyActivityDeltaToStats increments activities and camps appropriately', () => {
  const addCamp = applyActivityDeltaToStats(DEFAULT_STATS, 'camp', 1);
  assert.equal(addCamp.activitiesCount, DEFAULT_STATS.activitiesCount + 1);
  assert.equal(addCamp.campsCount, DEFAULT_STATS.campsCount + 1);
  const addTraining = applyActivityDeltaToStats(DEFAULT_STATS, 'training', 1);
  assert.equal(addTraining.activitiesCount, DEFAULT_STATS.activitiesCount + 1);
  assert.equal(addTraining.campsCount, DEFAULT_STATS.campsCount);
});

test('CSV export includes UTF-8 BOM and prevents formula injection', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"');
  const csv = buildRegistrationsCsv([sampleReg], 'ar');
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('OSN-JS-2026-AB12CD'));
  assert.ok(csv.includes('يوسف الإدريسي'));
});

test('filterRegistrations narrows by query, troop, stage, and status', () => {
  const approved: RegistrationRecord = {
    ...sampleReg,
    trackingCode: 'OSN-JS-2026-XY99ZZ',
    fullName: 'سلمى بنعمر',
    status: 'approved',
    stage: 'kashaf',
  };
  assert.equal(filterRegistrations([sampleReg, approved], { search: 'سلمى', troop: 'all', stage: 'all', status: 'all' }).length, 1);
  assert.equal(filterRegistrations([sampleReg, approved], { search: '', troop: 'all', stage: 'all', status: 'approved' }).length, 1);
  assert.equal(filterRegistrations([sampleReg, approved], { search: 'AB12CD', troop: 'all', stage: 'all', status: 'pending' }).length, 1);
});

test('isValidCompressedPhotoUrl checks mime prefix and size cap', () => {
  assert.equal(isValidCompressedPhotoUrl('data:image/jpeg;base64,ABC123=='), true);
  assert.equal(isValidCompressedPhotoUrl('https://evil.com/x.png'), false);
  assert.equal(isValidCompressedPhotoUrl(`data:image/jpeg;base64,${'A'.repeat(25000)}`), false);
});

test('isSafeImageUrlOrDataUrl allows https, local assets, and capped data URLs', () => {
  assert.equal(isSafeImageUrlOrDataUrl('https://images.example.com/scout.jpg'), true);
  assert.equal(isSafeImageUrlOrDataUrl('/src/assets/images/hero_scouts_flag_1797757975132.jpg'), true);
  assert.equal(isSafeImageUrlOrDataUrl('/assets/aistudio/emblem.jpg'), true);
  assert.equal(isSafeImageUrlOrDataUrl('data:image/jpeg;base64,ABC123=='), true);
  assert.equal(isSafeImageUrlOrDataUrl('data:image/svg+xml;base64,ABC123=='), false);
  assert.equal(isSafeImageUrlOrDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrlOrDataUrl('http://insecure.example.com/a.jpg'), false);
  assert.equal(isSafeImageUrlOrDataUrl(`data:image/jpeg;base64,${'A'.repeat(245000)}`), false);
});

test('resolveMemberFullName returns fullName over masked displayName with fallback', () => {
  assert.equal(
    resolveMemberFullName({ fullName: '  يوسف الإدريسي ', displayName: 'يوسف ا.' }),
    'يوسف الإدريسي'
  );
  assert.equal(
    resolveMemberFullName({ fullName: '', displayName: 'يوسف ا.' }),
    'يوسف ا.'
  );
  assert.equal(resolveMemberFullName({}, 'منخرط'), 'منخرط');
});

test('estimateDataUrlBytes and formatByteSize calculate base64 payload byte lengths', () => {
  // 4 base64 chars -> 3 bytes, minus 1 padding char '=' -> 2 bytes
  assert.equal(estimateDataUrlBytes('data:image/webp;base64,AAA='), 2);
  // 8 base64 chars -> 6 bytes, minus 2 padding chars '==' -> 4 bytes
  assert.equal(estimateDataUrlBytes('data:image/jpeg;base64,AAAAAA=='), 4);
  assert.equal(formatByteSize(15360, 'ar'), '15 ك.ب');
  assert.equal(formatByteSize(15360, 'fr'), '15 Ko');
});

test('computeHeadShouldersCropRect frames face and shoulders tightly in 3x4 ratio and clamps safely', () => {
  // Full-body vertical photo with face near top
  const fullBody = computeHeadShouldersCropRect(800, 2000, { x: 300, y: 220, width: 200, height: 240 }, 0.75);
  assert.ok(Math.abs(fullBody.sw / fullBody.sh - 0.75) < 0.001);
  assert.ok(fullBody.sh < 700, 'should zoom into head and shoulders instead of full body');
  assert.ok(fullBody.sy < 220 && fullBody.sy + fullBody.sh > 460, 'should include headroom above face and shoulders below');
  assert.ok(fullBody.sx >= 0 && fullBody.sy >= 0 && fullBody.sx + fullBody.sw <= 800 && fullBody.sy + fullBody.sh <= 2000);

  // Off-center landscape photo
  const landscape = computeHeadShouldersCropRect(1920, 1080, { x: 1200, y: 240, width: 220, height: 260 }, 0.75);
  assert.ok(Math.abs(landscape.sw / landscape.sh - 0.75) < 0.001);
  const centerX = landscape.sx + landscape.sw / 2;
  assert.ok(Math.abs(centerX - 1310) < 5, 'should center horizontally on detected face');

  // Edge clamping when face is right at top-left corner
  const edge = computeHeadShouldersCropRect(600, 800, { x: 10, y: 10, width: 220, height: 260 }, 0.75);
  assert.equal(edge.sx, 0);
  assert.equal(edge.sy, 0);
  assert.ok(edge.sw <= 600 && edge.sh <= 800);

  // Fallback on tall full-body photo without face detection zooms into upper area
  const fallbackTall = computeHeadShouldersCropRect(800, 2000, null, 0.75);
  assert.ok(Math.abs(fallbackTall.sw / fallbackTall.sh - 0.75) < 0.001);
  assert.ok(fallbackTall.sy < 200 && fallbackTall.sh < 1100);
});
