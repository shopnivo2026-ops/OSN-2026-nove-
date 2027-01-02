const INVISIBLE_MARKS_REGEX = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export function stripInvisibleMarks(value: string): string {
  return value.replace(INVISIBLE_MARKS_REGEX, '');
}

export function normalizeAdminUsername(value: unknown): string {
  return stripInvisibleMarks(String(value ?? '')).trim().toLowerCase();
}

export function normalizeActivationCodeInput(value: unknown): string {
  const cleaned = stripInvisibleMarks(String(value ?? ''))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  return cleaned.replace(/[\s\-_]+/g, '').trim();
}

export type SetupPasswordValidationCode =
  | 'INVALID_USERNAME'
  | 'PASSWORD_TOO_SHORT'
  | 'PASSWORD_TOO_LONG'
  | 'PASSWORDS_MISMATCH';

export interface SetupPasswordValidationResult {
  ok: boolean;
  username: string;
  password: string;
  errorCode?: SetupPasswordValidationCode;
}

export function validateInitialPasswordSetup(input: {
  username: unknown;
  password: unknown;
  confirmPassword: unknown;
}): SetupPasswordValidationResult {
  const username = normalizeAdminUsername(input.username || 'admin');
  const password = stripInvisibleMarks(String(input.password ?? ''));
  const confirmPassword = stripInvisibleMarks(String(input.confirmPassword ?? ''));

  if (username.length < 2 || username.length > 60 || /\s/.test(username)) {
    return { ok: false, username, password, errorCode: 'INVALID_USERNAME' };
  }
  if (password.length < 6) {
    return { ok: false, username, password, errorCode: 'PASSWORD_TOO_SHORT' };
  }
  if (password.length > 128) {
    return { ok: false, username, password, errorCode: 'PASSWORD_TOO_LONG' };
  }
  if (password !== confirmPassword) {
    return { ok: false, username, password, errorCode: 'PASSWORDS_MISMATCH' };
  }
  return { ok: true, username, password };
}
