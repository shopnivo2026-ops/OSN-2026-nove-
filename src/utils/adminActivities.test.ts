import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTHORITY_PRESETS,
  buildAuthorityNoticeImageSpec,
  buildAuthorityNoticeLetterBody,
  buildAuthorityNoticeWordDoc,
  buildPartnersDirectoryImageSpec,
  buildPartnershipLetterWordDoc,
  buildPlannedActivitiesImageSpec,
  buildPlannedActivitiesWordDoc,
  buildTechSheetImageSpec,
  buildTechSheetWordDoc,
  formatStageWithAge,
  generateActivityRefCode,
  getScoutStageVisual,
  plannedCategoryLabel,
  plannedStatusLabel,
  type ActivityTechSheetRecord,
  type AuthorityNoticeRecord,
  type PartnerCompanyRecord,
  type PlannedActivityRecord,
} from './adminActivities.ts';

test('getScoutStageVisual and formatStageWithAge return distinct stage badges and ages', () => {
  const baraem = getScoutStageVisual('baraem');
  const qada = getScoutStageVisual('qada');
  assert.notEqual(baraem.colorHex, qada.colorHex);
  assert.match(formatStageWithAge('kashaf', 'ar'), /12-15/);
  assert.match(formatStageWithAge('jawwala', 'fr'), /18-25/);
});

test('generateActivityRefCode formats uppercase padded reference codes', () => {
  assert.equal(generateActivityRefCode('ACT', 3, '2026'), 'ACT-2026-003');
  assert.equal(generateActivityRefCode('FT', 17, '2026'), 'FT-2026-017');
});

test('planned activities, tech sheets, authority notices, and partner exports escape unsafe HTML and set true A4 specs', () => {
  const activity: PlannedActivityRecord = {
    id: 'act-t1',
    refCode: 'ACT-2026-001',
    titleAr: 'نشاط <script>alert(1)</script>',
    category: 'training',
    stage: 'kashaf',
    troop: 'فوج الأمل',
    date: '2026-05-10',
    startTime: '09:00',
    endTime: '15:00',
    location: 'دار الشباب جمعة سحيم',
    expectedCount: 45,
    supervisorName: 'القائد حسن',
    supervisorPhone: '0661000000',
    budgetMad: 1500,
    status: 'preparing',
    summary: 'ملخص تدريبي',
  };

  assert.equal(plannedCategoryLabel(activity.category, 'ar'), 'تدريب / تكوين');
  assert.equal(plannedStatusLabel(activity.status, 'ar'), 'قيد التحضير');

  const actSpec = buildPlannedActivitiesImageSpec([activity], 'ar', '2026');
  assert.equal(actSpec.orientation, 'landscape');
  assert.equal(actSpec.table?.rows.length, 1);

  const actWord = buildPlannedActivitiesWordDoc([activity], 'ar', '2026');
  assert.ok(!actWord.includes('<script>'));
  assert.ok(actWord.includes('&lt;script&gt;'));

  const sheet: ActivityTechSheetRecord = {
    id: 'ts-t1',
    refCode: 'FT-2026-001',
    activityTitle: 'ورشة <b>ميدانية</b>',
    category: 'activity',
    stage: 'ashbal',
    date: '2026-05-12',
    duration: '4 ساعات',
    location: 'جمعة سحيم',
    troop: 'فوج النور',
    expectedCount: 30,
    supervisors: 'القائد يوسف',
    objectives: 'تنمية المهارات <img src=x onerror=alert(1)>',
    equipment: 'حبال',
    scheduleRows: [{ time: '09:00-10:00', segment: 'افتتاح', lead: 'القيادة' }],
    budgetSummary: '500 د.م',
    safetyPlan: 'حقيبة إسعاف',
    createdAt: '2026-05-01',
  };

  const sheetSpec = buildTechSheetImageSpec(sheet, 'ar');
  assert.equal(sheetSpec.orientation, 'portrait');
  const sheetWord = buildTechSheetWordDoc(sheet, 'ar');
  assert.ok(!sheetWord.includes('<img '));
  assert.ok(sheetWord.includes('&lt;img '));

  assert.ok(AUTHORITY_PRESETS.some((p) => p.id === 'caid'));
  const notice: AuthorityNoticeRecord = {
    id: 'nt-t1',
    refNumber: 'إخ/2026/009',
    city: 'جمعة سحيم',
    issueDate: '2026-05-01',
    recipientPreset: 'caid',
    recipientTitle: 'السيد قائد قيادة جمعة سحيم',
    recipientAddress: 'قيادة جمعة سحيم',
    subject: 'إخبار بتنظيم نشاط <script>',
    activityTitle: 'خرجة تربوية',
    activityDate: '2026-05-15',
    activityTime: '09:00 - 15:00',
    activityLocation: 'غابة جمعة سحيم',
    targetStage: 'all',
    expectedCount: 60,
    supervisorName: 'القائد كريم',
    supervisorPhone: '0662000000',
    customBody: '',
    delegateName: 'مندوب جمعة سحيم',
  };

  const letterAr = buildAuthorityNoticeLetterBody(notice, 'ar');
  assert.match(letterAr, /خرجة تربوية/);
  const noticeSpec = buildAuthorityNoticeImageSpec(notice, 'ar');
  assert.equal(noticeSpec.orientation, 'portrait');
  const noticeWord = buildAuthorityNoticeWordDoc(notice, 'ar');
  assert.ok(!noticeWord.includes('<script>'));

  const partner: PartnerCompanyRecord = {
    id: 'ptr-t1',
    name: 'شركة النجاح <script>',
    entityType: 'company',
    sector: 'النقل',
    contactPerson: 'المدير العام',
    phone: '0663000000',
    email: 'info@example.ma',
    city: 'آسفي',
    supportType: 'financial',
    estimatedAmountMad: 4000,
    status: 'active',
    notes: '',
  };

  const ptrSpec = buildPartnersDirectoryImageSpec([partner], 'ar');
  assert.equal(ptrSpec.orientation, 'landscape');
  const ptrLetterWord = buildPartnershipLetterWordDoc(partner, 'ar', 'المخيم الصيفي 2026', '2026-05-01');
  assert.ok(!ptrLetterWord.includes('<script>'));
  assert.ok(ptrLetterWord.includes('المخيم الصيفي 2026'));
});
