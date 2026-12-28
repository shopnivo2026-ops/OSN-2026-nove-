import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDigitalCommitmentLines,
  buildElectronicFormSections,
  ENROLLMENT_DOCUMENTS_CHECKLIST,
  sanitizeDownloadFilename,
  SCOUT_DOCUMENT_TEMPLATES,
  SCOUT_EMBLEM_SRC,
} from './scoutDocuments.ts';

test('SCOUT_DOCUMENT_TEMPLATES provides all 4 downloadable document templates', () => {
  const ids = SCOUT_DOCUMENT_TEMPLATES.map((t) => t.id);
  assert.deepEqual(ids, [
    'personal_commitment',
    'parental_consent',
    'handwritten_application',
    'membership_dossier',
  ]);
  for (const tpl of SCOUT_DOCUMENT_TEMPLATES) {
    assert.ok(tpl.titleAr.length > 0);
    assert.ok(tpl.paragraphsAr.length >= 6);
    assert.ok(tpl.badgeAr.includes('جاهزة للتحميل'));
  }
});

test('ENROLLMENT_DOCUMENTS_CHECKLIST lists core dossier items', () => {
  assert.equal(ENROLLMENT_DOCUMENTS_CHECKLIST.length, 4);
});

test('SCOUT_EMBLEM_SRC points to official Scout logo asset', () => {
  assert.equal(SCOUT_EMBLEM_SRC, '/assets/aistudio/Meta_AI_scout_icon_1024x1024_20261221_193957_2ea74ca8.png');
});

test('buildDigitalCommitmentLines returns clean static blank commitment document in Arabic and French', () => {
  const arLines = buildDigitalCommitmentLines('ar', '2026');
  assert.ok(arLines[0].includes('....'));
  assert.ok(arLines[arLines.length - 1].includes('2026'));

  const frLines = buildDigitalCommitmentLines('fr', '2026');
  assert.ok(frLines[0].includes('....'));
  assert.ok(frLines.some((l) => l.includes('règlement intérieur')));
});

test('sanitizeDownloadFilename strips unsafe characters and appends png extension', () => {
  assert.equal(
    sanitizeDownloadFilename('التزام شخصي: 2026/01'),
    'التزام_شخصي_2026_01.png'
  );
});

test('buildElectronicFormSections includes all member registration details without membership card wording', () => {
  const sections = buildElectronicFormSections(
    {
      trackingCode: 'OSN-JS-2026-AB12CD',
      fullName: 'أحمد بنعلي',
      birthDate: '2010-05-14',
      troop: 'فوج الأمل — جمعة سحيم',
      stageLabel: 'الكشافة والمرشدات',
      phone: '0612345678',
      whatsapp: '0612345678',
      email: 'ahmed@example.com',
      city: 'جمعة سحيم',
      address: 'حي النهضة زنقة 4',
      educationLevel: 'الثالثة إعدادي',
      schoolName: 'إعدادية جمعة سحيم',
      guardianName: 'محمد بنعلي',
      guardianPhone: '0698765432',
      statusLabel: 'قيد المراجعة',
      status: 'pending',
      submittedDateText: '24/12/2026',
    },
    'ar'
  );

  assert.equal(sections.length, 3);
  const flatValues = sections.flatMap((s) => s.fields.map((f) => f.value));
  assert.ok(flatValues.includes('أحمد بنعلي'));
  assert.ok(flatValues.includes('2010-05-14'));
  assert.ok(flatValues.includes('0612345678'));
  assert.ok(flatValues.includes('ahmed@example.com'));
  assert.ok(flatValues.includes('حي النهضة زنقة 4'));
  assert.ok(flatValues.includes('الثالثة إعدادي'));
  assert.ok(flatValues.includes('إعدادية جمعة سحيم'));
  assert.ok(flatValues.includes('محمد بنعلي'));
  assert.ok(flatValues.includes('0698765432'));

  const serialized = JSON.stringify(sections);
  assert.equal(serialized.includes('بطاقة الانخراط'), false);
});
