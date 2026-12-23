export interface FieldValidationResult {
  valid: boolean;
  error?: string;
}

export interface RegisterFormInput {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface LoginFormInput {
  email: string;
  password: string;
}

export interface AuthFormErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3;
  label: string;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateDisplayName(raw: string): FieldValidationResult {
  const value = raw.trim();
  if (!value) {
    return { valid: false, error: 'يرجى إدخال الاسم الكامل.' };
  }
  if (value.length < 2) {
    return { valid: false, error: 'يجب أن يتكون الاسم من حرفين على الأقل.' };
  }
  if (value.length > 80) {
    return { valid: false, error: 'يجب ألا يتجاوز الاسم 80 حرفًا.' };
  }
  return { valid: true };
}

export function validateEmail(raw: string): FieldValidationResult {
  const value = raw.trim();
  if (!value) {
    return { valid: false, error: 'يرجى إدخال البريد الإلكتروني.' };
  }
  if (value.length > 160 || !SIMPLE_EMAIL_REGEX.test(value)) {
    return { valid: false, error: 'يرجى إدخال بريد إلكتروني صحيح.' };
  }
  return { valid: true };
}

export function validatePassword(raw: string, isRegistration = false): FieldValidationResult {
  if (!raw) {
    return { valid: false, error: 'يرجى إدخال كلمة المرور.' };
  }
  if (isRegistration && raw.length < 6) {
    return { valid: false, error: 'يجب أن تكون كلمة المرور 6 أحرف أو أرقام على الأقل.' };
  }
  if (raw.length > 128) {
    return { valid: false, error: 'كلمة المرور طويلة جدًا (الحد الأقصى 128 حرفًا).' };
  }
  return { valid: true };
}

export function validateConfirmPassword(password: string, confirmPassword: string): FieldValidationResult {
  if (!confirmPassword) {
    return { valid: false, error: 'يرجى تأكيد كلمة المرور.' };
  }
  if (password !== confirmPassword) {
    return { valid: false, error: 'كلمتا المرور غير متطابقتين.' };
  }
  return { valid: true };
}

export function validateRegisterForm(input: RegisterFormInput): AuthFormErrors {
  const errors: AuthFormErrors = {};
  const nameRes = validateDisplayName(input.name);
  if (!nameRes.valid) errors.name = nameRes.error;
  const emailRes = validateEmail(input.email);
  if (!emailRes.valid) errors.email = emailRes.error;
  const passRes = validatePassword(input.password, true);
  if (!passRes.valid) errors.password = passRes.error;
  const confirmRes = validateConfirmPassword(input.password, input.confirmPassword);
  if (!confirmRes.valid) errors.confirmPassword = confirmRes.error;
  return errors;
}

export function validateLoginForm(input: LoginFormInput): AuthFormErrors {
  const errors: AuthFormErrors = {};
  const emailRes = validateEmail(input.email);
  if (!emailRes.valid) errors.email = emailRes.error;
  const passRes = validatePassword(input.password, false);
  if (!passRes.valid) errors.password = passRes.error;
  return errors;
}

export function validateResetForm(email: string): AuthFormErrors {
  const errors: AuthFormErrors = {};
  const emailRes = validateEmail(email);
  if (!emailRes.valid) errors.email = emailRes.error;
  return errors;
}

export function computePasswordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: '' };
  if (password.length < 6) return { score: 1, label: 'قصيرة جدًا' };
  let points = 0;
  if (password.length >= 8) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;
  if (points >= 3) return { score: 3, label: 'قوية' };
  if (points >= 1) return { score: 2, label: 'مقبولة' };
  return { score: 1, label: 'ضعيفة' };
}
