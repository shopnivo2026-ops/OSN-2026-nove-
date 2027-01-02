import type { RegistrationDocumentItem, RegistrationPayload, ScoutStage } from '../types/scout';

export const TRACKING_CODE_REGEX = /^OSN-JS-\d{4}-[A-Z0-9]{6}$/;
export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const BIRTHDATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const PHONE_REGEX = /^[+\d][\d\s-]{7,20}$/;

/** Converts Arabic-Indic / Persian digits to ASCII and strips invisible bidi marks & formatting punctuation. */
export function normalizePhoneInput(raw: string | undefined | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C\uFEFF\u00A0]/g, '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[().]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALLOWED_DOC_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const SAFE_DOC_DATA_URL_REGEX = /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/;
const MAX_PHOTO_DATA_URL_LEN = 180000;
const MAX_DOC_DATA_URL_LEN = 950000;

/** Generates an unguessable tracking code matching ^OSN-JS-[0-9]{4}-[A-Z0-9]{6}$. */
export function generateTrackingCode(year = 2026, randomFn: () => number = Math.random): string {
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(randomFn() * CODE_ALPHABET.length) % CODE_ALPHABET.length;
    suffix += CODE_ALPHABET[idx];
  }
  return `OSN-JS-${year}-${suffix}`;
}

/** Generates a clean, URL-safe unique username base from tracking code and optional name. */
export function generateAutoUsername(fullName: string, trackingCode: string): string {
  const asciiParts = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 14);
  const codeSuffix = trackingCode.replace(/[^A-Z0-9]/gi, '').slice(-6).toLowerCase();
  if (asciiParts.length >= 3) {
    return `osn.${asciiParts}.${codeSuffix}`.slice(0, 32);
  }
  return `scout.${codeSuffix}`.slice(0, 32);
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

export function isSafeDocumentDataUrl(url: string | undefined | null, maxLen = MAX_DOC_DATA_URL_LEN): boolean {
  if (!url || typeof url !== 'string') return false;
  return url.length <= maxLen && SAFE_DOC_DATA_URL_REGEX.test(url);
}

export function isSafePhotoDataUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') return false;
  return (
    url.length <= MAX_PHOTO_DATA_URL_LEN &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

/** Validates uploaded document (JPG/PNG/WebP/PDF <= 700KB raw for safe storage). */
export function validateDocumentFile(file: { type: string; size: number }): {
  valid: boolean;
  reason?: 'type' | 'size';
} {
  if (!ALLOWED_DOC_MIMES.includes(file.type)) {
    return { valid: false, reason: 'type' };
  }
  if (file.size > 700 * 1024) {
    return { valid: false, reason: 'size' };
  }
  return { valid: true };
}

export type ValidationErrors = Partial<Record<keyof RegistrationPayload, string>>;

export function validateRegistrationInput(
  input: RegistrationPayload,
  lang: 'ar' | 'fr' = 'ar',
  options?: { requireConsents?: boolean }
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

  if (input?.gender && input.gender !== 'male' && input.gender !== 'female') {
    errors.gender = t('يرجى تحديد الجنس', 'Veuillez préciser le genre');
  }

  const troop = String(input?.troop ?? '').trim();
  if (troop.length < 2 || troop.length > 80) {
    errors.troop = t('يرجى اختيار الفوج الكشفي', 'Veuillez sélectionner le groupe scout');
  }

  const validStages: ScoutStage[] = ['baraem', 'ashbal', 'kashaf', 'motaqadem', 'jawwala', 'qada'];
  if (!validStages.includes(input?.stage)) {
    errors.stage = t('يرجى اختيار المرحلة الكشفية', 'Veuillez choisir la branche scoute');
  }

  const phone = normalizePhoneInput(input?.phone);
  if (!PHONE_REGEX.test(phone)) {
    errors.phone = t('يرجى إدخال رقم هاتف صحيح', 'Veuillez saisir un numéro de téléphone valide');
  }

  const whatsapp = normalizePhoneInput(input?.whatsapp);
  if (whatsapp.length > 0 && !PHONE_REGEX.test(whatsapp)) {
    errors.whatsapp = t('رقم الواتساب غير صحيح', 'Numéro WhatsApp invalide');
  }

  const email = String(input?.email ?? '').replace(/[\u200E\u200F\uFEFF]/g, '').trim();
  if (!EMAIL_REGEX.test(email) || email.length > 120) {
    errors.email = t('يرجى إدخال بريد إلكتروني صحيح', 'Veuillez saisir une adresse e-mail valide');
  }

  const city = String(input?.city ?? '').trim();
  if (city.length < 2 || city.length > 80) {
    errors.city = t('يرجى إدخال أو اختيار المدينة / النواحي', 'Veuillez préciser la ville ou localité');
  }

  const educationLevel = String(input?.educationLevel ?? '').trim();
  if (educationLevel.length > 0 && educationLevel.length < 2) {
    errors.educationLevel = t('يرجى اختيار المستوى الدراسي', 'Veuillez choisir le niveau scolaire');
  }

  const guardianPhone = normalizePhoneInput(input?.guardianPhone);
  if (guardianPhone.length > 0 && !PHONE_REGEX.test(guardianPhone)) {
    errors.guardianPhone = t('رقم هاتف ولي الأمر غير صحيح', 'Numéro du tuteur invalide');
  }

  const emergencyPhone = normalizePhoneInput(input?.emergencyContactPhone);
  if (emergencyPhone.length > 0 && !PHONE_REGEX.test(emergencyPhone)) {
    errors.emergencyContactPhone = t(
      'رقم هاتف جهة الطوارئ غير صحيح',
      'Numéro du contact d’urgence invalide'
    );
  }

  if (options?.requireConsents) {
    if (!input.acceptedRules) {
      errors.acceptedRules = t(
        'يجب الموافقة على النظام الداخلي للمنظمة',
        'Vous devez accepter le règlement intérieur'
      );
    }
    if (!input.acceptedDataProcessing) {
      errors.acceptedDataProcessing = t(
        'يجب الموافقة على معالجة البيانات الشخصية',
        'Vous devez accepter le traitement des données personnelles'
      );
    }
    if (!input.confirmedAccuracy) {
      errors.confirmedAccuracy = t(
        'يجب تأكيد صحة جميع المعلومات المدخلة',
        'Vous devez confirmer l’exactitude des informations'
      );
    }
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

export function sanitizeRegistrationDocuments(
  docs?: RegistrationDocumentItem[]
): RegistrationDocumentItem[] {
  if (!Array.isArray(docs)) return [];
  const validKinds = new Set(['national_id', 'administrative', 'other']);
  const cleaned: RegistrationDocumentItem[] = [];
  for (const item of docs.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    if (!isSafeDocumentDataUrl(item.dataUrl)) continue;
    const kind = validKinds.has(item.kind) ? item.kind : 'other';
    cleaned.push({
      id: String(item.id || `doc-${Date.now()}-${cleaned.length}`).slice(0, 60),
      kind,
      name: String(item.name || 'document').trim().slice(0, 120),
      mimeType: ALLOWED_DOC_MIMES.includes(item.mimeType) ? item.mimeType : 'application/pdf',
      dataUrl: item.dataUrl,
      uploadedAtMs: Number.isFinite(item.uploadedAtMs) ? item.uploadedAtMs : Date.now(),
    });
  }
  return cleaned;
}

export function sanitizeRegistrationForFirestore(input: RegistrationPayload): RegistrationPayload {
  const gender = input.gender === 'female' ? 'female' : 'male';
  const clean: RegistrationPayload = {
    fullName: input.fullName.trim().slice(0, 100),
    birthDate: input.birthDate.trim(),
    gender,
    branch: (input.branch?.trim() || 'مندوبية جمعة سحيم').slice(0, 100),
    troop: input.troop.trim().slice(0, 80),
    stage: input.stage,
    phone: normalizePhoneInput(input.phone).slice(0, 24),
    email: input.email.replace(/[\u200E\u200F\uFEFF]/g, '').trim().toLowerCase().slice(0, 120),
    city: input.city.trim().slice(0, 80),
    educationLevel: (input.educationLevel?.trim() || 'غير محدد').slice(0, 80),
    hasPhoto: Boolean(input.hasPhoto),
    acceptedRules: Boolean(input.acceptedRules),
    acceptedDataProcessing: Boolean(input.acceptedDataProcessing),
    confirmedAccuracy: Boolean(input.confirmedAccuracy),
  };

  if (input.patrol?.trim()) clean.patrol = input.patrol.trim().slice(0, 80);
  const normWhatsapp = normalizePhoneInput(input.whatsapp);
  if (normWhatsapp) clean.whatsapp = normWhatsapp.slice(0, 24);
  if (input.address?.trim()) clean.address = input.address.trim().slice(0, 200);
  if (input.schoolName?.trim()) clean.schoolName = input.schoolName.trim().slice(0, 120);
  if (input.guardianName?.trim()) clean.guardianName = input.guardianName.trim().slice(0, 100);
  const normGuardianPhone = normalizePhoneInput(input.guardianPhone);
  if (normGuardianPhone) clean.guardianPhone = normGuardianPhone.slice(0, 24);
  if (input.emergencyContactName?.trim()) {
    clean.emergencyContactName = input.emergencyContactName.trim().slice(0, 100);
  }
  const normEmergencyPhone = normalizePhoneInput(input.emergencyContactPhone);
  if (normEmergencyPhone) {
    clean.emergencyContactPhone = normEmergencyPhone.slice(0, 24);
  }
  if (input.talent?.trim()) clean.talent = input.talent.trim().slice(0, 120);
  if (input.previousOrganization?.trim()) {
    clean.previousOrganization = input.previousOrganization.trim().slice(0, 120);
  }
  if (input.nationalId?.trim()) clean.nationalId = input.nationalId.trim().slice(0, 40);
  if (isSafePhotoDataUrl(input.photoDataUrl)) {
    clean.photoDataUrl = input.photoDataUrl;
    clean.hasPhoto = true;
  }
  const cleanDocs = sanitizeRegistrationDocuments(input.documents);
  if (cleanDocs.length > 0) {
    clean.documents = cleanDocs;
  }
  if (isSafeDocumentDataUrl(input.nationalIdDocDataUrl)) {
    clean.nationalIdDocDataUrl = input.nationalIdDocDataUrl;
  } else {
    const cinDoc = cleanDocs.find((d) => d.kind === 'national_id');
    if (cinDoc) clean.nationalIdDocDataUrl = cinDoc.dataUrl;
  }
  if (isSafeDocumentDataUrl(input.adminDocDataUrl)) {
    clean.adminDocDataUrl = input.adminDocDataUrl;
  } else {
    const admDoc = cleanDocs.find((d) => d.kind === 'administrative');
    if (admDoc) clean.adminDocDataUrl = admDoc.dataUrl;
  }

  return clean;
}
