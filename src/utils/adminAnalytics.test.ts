import assert from 'node:assert/strict';
import test from 'node:test';
import type { RegistrationRecord } from '../types/scout.ts';
import {
  OSN_REPLY_TEMPLATES,
  buildRegistrationsExcelDoc,
  buildRegistrationsWordDoc,
  computeRegistrationAnalytics,
  renderReplyTemplate,
  sortRegistrations,
} from './adminAnalytics.ts';

const SAMPLE_RECORDS: RegistrationRecord[] = [
  {
    trackingCode: 'OSN-JS-2026-AAA111',
    fullName: 'يوسف العلمي',
    birthDate: '2012-04-12',
    phone: '+212600000001',
    whatsapp: '+212600000001',
    email: 'youssef@example.com',
    city: 'جمعة سحيم',
    address: 'حي النصر',
    educationLevel: 'السادسة ابتدائي',
    schoolName: 'مدرسة النصر',
    troop: 'فوج الأمل — جمعة سحيم',
    stage: 'ashbal',
    guardianName: 'أحمد العلمي',
    guardianPhone: '+212600000099',
    status: 'approved',
    createdAtMs: 2000,
    updatedAtMs: 2000,
    hasPhoto: true,
    photoDataUrl: 'data:image/jpeg;base64,AAAA',
  },
  {
    trackingCode: 'OSN-JS-2026-BBB222',
    fullName: 'آدم بنعلي',
    birthDate: '2009-09-20',
    phone: '+212600000002',
    email: 'adam@example.com',
    city: 'جمعة سحيم',
    educationLevel: 'الثالثة إعدادي',
    troop: 'فوج النور — جمعة سحيم',
    stage: 'kashaf',
    status: 'pending',
    createdAtMs: 3000,
    updatedAtMs: 3000,
    hasPhoto: false,
  },
  {
    trackingCode: 'OSN-JS-2026-CCC333',
    fullName: 'سلمى التازي',
    birthDate: '2006-01-15',
    phone: '+212600000003',
    email: 'salma@example.com',
    city: 'آسفي',
    educationLevel: 'الأولى باكالوريا',
    troop: 'فوج الأمل — جمعة سحيم',
    stage: 'motaqadem',
    guardianName: 'خالد التازي',
    status: 'rejected',
    createdAtMs: 1000,
    updatedAtMs: 1000,
    hasPhoto: false,
    adminNote: '=HYPERLINK("http://evil.example")',
  },
];

test('computeRegistrationAnalytics computes accurate status, stage, and troop distributions', () => {
  const analytics = computeRegistrationAnalytics(SAMPLE_RECORDS);
  assert.equal(analytics.total, 3);
  assert.equal(analytics.approved, 1);
  assert.equal(analytics.pending, 1);
  assert.equal(analytics.rejected, 1);
  assert.equal(analytics.approvalRate, 33);
  assert.equal(analytics.completeFiles, 1);
  assert.equal(analytics.activeTroopsCount, 2);

  const ashbal = analytics.stageSlices.find((s) => s.id === 'ashbal');
  assert.equal(ashbal?.count, 1);
  const topTroop = analytics.troopBars[0];
  assert.equal(topTroop.id, 'فوج الأمل — جمعة سحيم');
  assert.equal(topTroop.count, 2);
});

test('sortRegistrations orders records deterministically by date, status, and name', () => {
  const byDateDesc = sortRegistrations(SAMPLE_RECORDS, 'date_desc');
  assert.equal(byDateDesc[0].trackingCode, 'OSN-JS-2026-BBB222');

  const byStatus = sortRegistrations(SAMPLE_RECORDS, 'status_asc');
  assert.deepEqual(
    byStatus.map((r) => r.status),
    ['approved', 'pending', 'rejected']
  );
});

test('buildRegistrationsWordDoc and buildRegistrationsExcelDoc escape unsafe input and include official headers', () => {
  const wordHtml = buildRegistrationsWordDoc(SAMPLE_RECORDS, 'ar', '2026');
  assert.equal(wordHtml.includes('منظمة الكشاف الوطني — مندوبية جمعة سحيم'), true);
  assert.equal(wordHtml.includes('يوسف العلمي'), true);
  assert.equal(wordHtml.includes('OSN-JS-2026-AAA111'), true);

  const excelHtml = buildRegistrationsExcelDoc(SAMPLE_RECORDS, 'ar');
  assert.equal(excelHtml.includes('OSN_Members'), true);
  assert.equal(excelHtml.includes('&#39;=HYPERLINK'), true);
});

test('renderReplyTemplate populates member placeholders cleanly in Arabic and French', () => {
  const template = OSN_REPLY_TEMPLATES[0];
  const arText = renderReplyTemplate(template, SAMPLE_RECORDS[0], 'ar');
  assert.equal(arText.includes('يوسف العلمي'), true);
  assert.equal(arText.includes('OSN-JS-2026-AAA111'), true);
  assert.equal(arText.includes('فوج الأمل — جمعة سحيم'), true);

  const frText = renderReplyTemplate(template, SAMPLE_RECORDS[0], 'fr');
  assert.equal(frText.includes('OSN-JS-2026-AAA111'), true);
});
