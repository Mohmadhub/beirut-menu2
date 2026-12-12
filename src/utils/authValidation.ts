export interface AuthValidationResult {
  valid: boolean;
  error?: string;
  normalizedIdentifier: string;
}

const USERNAME_PATTERN = /^[\p{L}\p{N}._-]{3,32}$/u;

export function normalizeAuthIdentifier(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateSignUpInput(
  username: string,
  password: string
): AuthValidationResult {
  const trimmedUsername = username.trim();
  const normalized = normalizeAuthIdentifier(trimmedUsername);

  if (!trimmedUsername) {
    return {
      valid: false,
      error: 'يرجى إدخال اسم المستخدم',
      normalizedIdentifier: normalized,
    };
  }

  if (trimmedUsername.includes('@') || /\s/.test(trimmedUsername)) {
    return {
      valid: false,
      error: 'اسم المستخدم يجب ألا يحتوي على مسافات أو الرمز @',
      normalizedIdentifier: normalized,
    };
  }

  if (!USERNAME_PATTERN.test(trimmedUsername)) {
    return {
      valid: false,
      error: 'اسم المستخدم يجب أن يكون بين 3 و32 حرفاً (أحرف أو أرقام أو _ . -)',
      normalizedIdentifier: normalized,
    };
  }

  if (!password || password.length < 6) {
    return {
      valid: false,
      error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل',
      normalizedIdentifier: normalized,
    };
  }

  if (password.length > 128) {
    return {
      valid: false,
      error: 'كلمة المرور طويلة جداً',
      normalizedIdentifier: normalized,
    };
  }

  return {
    valid: true,
    normalizedIdentifier: normalized,
  };
}

export function validateLoginInput(
  identifier: string,
  password: string
): AuthValidationResult {
  const normalized = normalizeAuthIdentifier(identifier);

  if (!normalized) {
    return {
      valid: false,
      error: 'يرجى إدخال اسم المستخدم',
      normalizedIdentifier: normalized,
    };
  }

  if (!password) {
    return {
      valid: false,
      error: 'يرجى إدخال كلمة المرور',
      normalizedIdentifier: normalized,
    };
  }

  return {
    valid: true,
    normalizedIdentifier: normalized,
  };
}
