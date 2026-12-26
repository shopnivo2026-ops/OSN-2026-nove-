import type { Language, ScoutOpinionRecord, ScoutOpinionRole } from '../types/scout';

const ALLOWED_ROLES: ScoutOpinionRole[] = ['member', 'parent', 'leader', 'visitor'];

export function stripUnsafeOpinionChars(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeOpinionRole(role: unknown): ScoutOpinionRole {
  const candidate = String(role ?? '').trim() as ScoutOpinionRole;
  return ALLOWED_ROLES.includes(candidate) ? candidate : 'visitor';
}

export function clampOpinionRating(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 5;
  return Math.min(5, Math.max(1, Math.round(num)));
}

export interface ValidatedOpinionInput {
  authorName: string;
  authorRole: ScoutOpinionRole;
  rating: number;
  comment: string;
}

export function validateOpinionSubmission(
  input: {
    authorName?: unknown;
    authorRole?: unknown;
    rating?: unknown;
    comment?: unknown;
  },
  lang: Language = 'ar'
): { ok: true; data: ValidatedOpinionInput } | { ok: false; error: string } {
  const authorName = stripUnsafeOpinionChars(input.authorName).slice(0, 80);
  const comment = stripUnsafeOpinionChars(input.comment).slice(0, 400);
  const authorRole = normalizeOpinionRole(input.authorRole);
  const rating = clampOpinionRating(input.rating);

  if (authorName.length < 2) {
    return {
      ok: false,
      error:
        lang === 'ar'
          ? 'يرجى إدخال الاسم الكامل أو اللقب (حرفان على الأقل).'
          : 'Veuillez saisir votre nom (au moins 2 caractères).',
    };
  }

  if (comment.length < 5) {
    return {
      ok: false,
      error:
        lang === 'ar'
          ? 'يرجى كتابة رأيك أو اقتراحك (5 أحرف على الأقل).'
          : 'Veuillez rédiger votre avis (au moins 5 caractères).',
    };
  }

  return {
    ok: true,
    data: {
      authorName,
      authorRole,
      rating,
      comment,
    },
  };
}

export function computeAverageOpinionRating(opinions: Pick<ScoutOpinionRecord, 'rating'>[]): number {
  if (opinions.length === 0) return 0;
  const total = opinions.reduce((sum, item) => sum + clampOpinionRating(item.rating), 0);
  return Math.round((total / opinions.length) * 10) / 10;
}

export function opinionRoleLabel(role: ScoutOpinionRole, lang: Language): string {
  switch (role) {
    case 'member':
      return lang === 'ar' ? 'منخرط كشفي' : 'Adhérent scout';
    case 'parent':
      return lang === 'ar' ? 'ولي أمر' : 'Parent';
    case 'leader':
      return lang === 'ar' ? 'قائد ومؤطر' : 'Chef / Encadrant';
    case 'visitor':
    default:
      return lang === 'ar' ? 'زائر ومتابع' : 'Visiteur';
  }
}
