import type { RegistrationPayload, ScoutStage } from '../types/scout';

export const TRACKING_CODE_REGEX = /^OSN-JS-\d{4}-[A-Z0-9]{6}$/;
export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const BIRTHDATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const PHONE_REGEX = /^[+\d][\d\s-]{7,20}$/;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generates an unguessable tracking code matching Firestore rule pattern ^OSN-JS-[0-9]{4}-[A-Z0-9]{6}$. */
export function generateTrackingCode(year = 2026, randomFn: () => number = Math.random): string {
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(randomFn() * CODE_ALPHABET.length) % CODE_ALPHABET.length;
    suffix += CODE_ALPHABET[idx];
  }
  return `OSN-JS-${year}-${suffix}`;
}

/** Validates tracking code input (trimmed & uppercased). */
export function normalizeTrackingCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidTrackingCode(code: string): boolean {
  return TRACKING_CODE_REGEX.test(normalizeTrackingCode(code));
}

/** Produces a PII-safe masked display name for the public tracking lookup table. */
export function maskDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'منخرط';
  if (parts.length === 1) return parts[0].slice(0, 60);
  const first = parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0);
  return `${first} ${lastInitial}.`.slice(0, 60);
}

export type ValidationErrors = Partial<Record<keyof RegistrationPayload, string>>;

export function validateRegistrationInput(
  input: RegistrationPayload,
  lang: 'ar' | 'fr' = 'ar'
): ValidationErrors {
  const errors: ValidationErrors = {};
  const t = (ar: string, fr: string) => (lang === 'ar' ? ar : fr);

  const name = String(input?.fullName ?? '').trim();
  if (name.length < 3 || name.length > 100) {
    errors.fullName = t(
      'يرجى إدخال الاسم الكامل (3 إلى 100 حرف)',
      'Veuillez saisir le nom complet (3 à 100 caractères)'
    );
  }

  const birthDate = String(input?.birthDate ?? '').trim();
  if (!BIRTHDATE_REGEX.test(birthDate)) {
    errors.birthDate = t(
      'يرجى تحديد تاريخ الازدياد الصحيح',
      'Veuillez choisir une date de naissance valide'
    );
  }

  const troop = String(input?.troop ?? '').trim();
  if (troop.length < 2 || troop.length > 80) {
    errors.troop = t('يرجى اختيار الفوج الكشفي', 'Veuillez sélectionner le groupe scout');
  }

  const validStages: ScoutStage[] = ['baraem', 'ashbal', 'kashaf', 'motaqadem', 'jawwala', 'qada'];
  if (!validStages.includes(input?.stage)) {
    errors.stage = t('يرجى اختيار المرحلة الكشفية', 'Veuillez choisir la branche scoute');
  }

  const phone = String(input?.phone ?? '').trim();
  if (!PHONE_REGEX.test(phone)) {
    errors.phone = t('يرجى إدخال رقم هاتف صحيح', 'Veuillez saisir un numéro de téléphone valide');
  }

  const whatsapp = String(input?.whatsapp ?? '').trim();
  if (whatsapp.length > 0 && !PHONE_REGEX.test(whatsapp)) {
    errors.whatsapp = t('رقم الواتساب غير صحيح', 'Numéro WhatsApp invalide');
  }

  const email = String(input?.email ?? '').trim();
  if (!EMAIL_REGEX.test(email) || email.length > 120) {
    errors.email = t('يرجى إدخال بريد إلكتروني صحيح', 'Veuillez saisir une adresse e-mail valide');
  }

  const city = String(input?.city ?? '').trim();
  if (city.length < 2 || city.length > 80) {
    errors.city = t('يرجى إدخال أو اختيار المدينة / النواحي', 'Veuillez préciser la ville ou localité');
  }

  const educationLevel = String(input?.educationLevel ?? '').trim();
  if (educationLevel.length < 2 || educationLevel.length > 80) {
    errors.educationLevel = t('يرجى اختيار المستوى الدراسي', 'Veuillez choisir le niveau scolaire');
  }

  const guardianPhone = String(input?.guardianPhone ?? '').trim();
  if (guardianPhone.length > 0 && !PHONE_REGEX.test(guardianPhone)) {
    errors.guardianPhone = t('رقم هاتف ولي الأمر غير صحيح', 'Numéro du tuteur invalide');
  }

  return errors;
}

/** Validates image upload for member photo (JPG/PNG/WebP <= 5MB). */
export function validatePhotoFile(file: { type: string; size: number }): { valid: boolean; reason?: 'type' | 'size' } {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    return { valid: false, reason: 'type' };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { valid: false, reason: 'size' };
  }
  return { valid: true };
}

/** Smooth easing curve for hero animated stat counters (clamped [0, 1]). */
export function computeCounterValue(target: number, progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped >= 1) return Math.round(target);
  const eased = 1 - Math.pow(1 - clamped, 3);
  return Math.round(target * eased);
}

export function sanitizeRegistrationForFirestore(input: RegistrationPayload): RegistrationPayload {
  const clean: RegistrationPayload = {
    fullName: input.fullName.trim().slice(0, 100),
    birthDate: input.birthDate.trim(),
    troop: input.troop.trim().slice(0, 80),
    stage: input.stage,
    phone: input.phone.trim().slice(0, 24),
    email: input.email.trim().toLowerCase().slice(0, 120),
    city: input.city.trim().slice(0, 80),
    educationLevel: input.educationLevel.trim().slice(0, 80),
    hasPhoto: Boolean(input.hasPhoto),
  };

  if (input.whatsapp?.trim()) clean.whatsapp = input.whatsapp.trim().slice(0, 24);
  if (input.address?.trim()) clean.address = input.address.trim().slice(0, 200);
  if (input.schoolName?.trim()) clean.schoolName = input.schoolName.trim().slice(0, 120);
  if (input.guardianName?.trim()) clean.guardianName = input.guardianName.trim().slice(0, 100);
  if (input.guardianPhone?.trim()) clean.guardianPhone = input.guardianPhone.trim().slice(0, 24);
  if (input.talent?.trim()) clean.talent = input.talent.trim().slice(0, 120);
  if (input.previousOrganization?.trim()) {
    clean.previousOrganization = input.previousOrganization.trim().slice(0, 120);
  }
  if (input.nationalId?.trim()) clean.nationalId = input.nationalId.trim().slice(0, 40);
  if (
    input.photoDataUrl &&
    input.photoDataUrl.length <= 24000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input.photoDataUrl)
  ) {
    clean.photoDataUrl = input.photoDataUrl;
    clean.hasPhoto = true;
  }

  return clean;
}
