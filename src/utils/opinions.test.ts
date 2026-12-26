import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampOpinionRating,
  computeAverageOpinionRating,
  normalizeOpinionRole,
  opinionRoleLabel,
  stripUnsafeOpinionChars,
  validateOpinionSubmission,
} from './opinions.ts';

test('validateOpinionSubmission rejects short names or comments and sanitizes valid input', () => {
  const shortName = validateOpinionSubmission({ authorName: 'أ', comment: 'منصة رائعة' }, 'ar');
  assert.equal(shortName.ok, false);

  const shortComment = validateOpinionSubmission({ authorName: 'سلمى', comment: 'جيد' }, 'ar');
  assert.equal(shortComment.ok, false);

  const valid = validateOpinionSubmission(
    {
      authorName: '  كريم <script>الناصري  ',
      authorRole: 'parent',
      rating: 7,
      comment: '  منصة منظمة وسهلة جداً في التسجيل وتتبع الطلبات.  ',
    },
    'ar'
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.authorName, 'كريم الناصري');
    assert.equal(valid.data.authorRole, 'parent');
    assert.equal(valid.data.rating, 5);
    assert.equal(valid.data.comment, 'منصة منظمة وسهلة جداً في التسجيل وتتبع الطلبات.');
  }
});

test('normalizeOpinionRole, clampOpinionRating, and computeAverageOpinionRating compute accurate metrics', () => {
  assert.equal(normalizeOpinionRole('leader'), 'leader');
  assert.equal(normalizeOpinionRole('unknown'), 'visitor');
  assert.equal(clampOpinionRating(0), 1);
  assert.equal(clampOpinionRating(10), 5);
  assert.equal(computeAverageOpinionRating([]), 0);
  assert.equal(computeAverageOpinionRating([{ rating: 5 }, { rating: 4 }]), 4.5);
  assert.equal(stripUnsafeOpinionChars('مرحبا\n\t<b>بكم</b>'), 'مرحبا بكم');
  assert.equal(opinionRoleLabel('member', 'ar'), 'منخرط كشفي');
  assert.equal(opinionRoleLabel('leader', 'fr'), 'Chef / Encadrant');
});
