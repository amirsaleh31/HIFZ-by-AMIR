/**
 * Client-side Course Completion Certificates (Local-First + Checksum Verification).
 *
 * Honesty & Integrity Policy:
 * - Certificates are strictly gated: NEVER issued unless `totalVisibleLessons > 0 && isCompleted === true`.
 * - Verification codes follow `HIFZ-XXXX-XXXX-XXXX` where the final block is a deterministic checksum
 *   over the first two blocks so tampered codes are rejected immediately.
 * - Storage is isolated per user (`hifz_certificates_v1:<uid|guest>`). Because this build runs without
 *   a central server-signed certificate registry, `trustLevel` is explicitly labeled
 *   `local_device_checksum_only`.
 */

export type CertificateTrustLevel = 'local_device_checksum_only';

export interface CourseCertificateRecord {
  code: string;
  courseId: string;
  courseTitleAr: string;
  learnerName: string;
  completedLessons: number;
  totalLessons: number;
  issuedDateKey: string;
  issuedAtIso: string;
  trustLevel: CertificateTrustLevel;
}

export type CertificateVerifyStatus =
  | 'invalid_format'
  | 'invalid_checksum'
  | 'verified_local'
  | 'valid_checksum_not_on_device';

export interface CertificateVerificationResult {
  status: CertificateVerifyStatus;
  normalizedCode: string;
  messageAr: string;
  record?: CourseCertificateRecord;
}

const STORAGE_PREFIX = 'hifz_certificates_v1';
const CODE_REGEX = /^HIFZ-([0-9A-F]{4})-([0-9A-F]{4})-([0-9A-F]{4})$/;

function storageKey(userId: string | null | undefined): string {
  const scope = userId && userId.trim() ? userId.trim() : 'guest';
  return `${STORAGE_PREFIX}:${scope}`;
}

function fnv1a32(input: string, seed = 0x811c9dc5): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function toHex4(num: number): string {
  return (num & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

/** Deterministic checksum block for `HIFZ-PART1-PART2-CHK`. */
export function computeCertificateChecksum(part1: string, part2: string): string {
  const canonical = `HIFZ_CERT_V1:${part1.toUpperCase()}:${part2.toUpperCase()}`;
  const h1 = fnv1a32(canonical, 0x811c9dc5);
  const h2 = fnv1a32(canonical.split('').reverse().join(''), 0x9e3779b9);
  return toHex4((h1 ^ (h2 >>> 16) ^ h2) >>> 0);
}

/** Validates both strict syntax and internal checksum integrity of a certificate code. */
export function validateCertificateCode(rawCode: string): {
  validFormat: boolean;
  validChecksum: boolean;
  normalizedCode: string;
} {
  const normalizedCode = rawCode.trim().toUpperCase().replace(/\s+/g, '');
  const match = normalizedCode.match(CODE_REGEX);
  if (!match) {
    return { validFormat: false, validChecksum: false, normalizedCode };
  }
  const [, p1, p2, chk] = match;
  const expected = computeCertificateChecksum(p1, p2);
  return {
    validFormat: true,
    validChecksum: chk === expected,
    normalizedCode,
  };
}

/** Generates a deterministic code with embedded checksum for a completed course certificate. */
export function generateCertificateCode(params: {
  courseId: string;
  learnerName: string;
  userId?: string | null;
  issuedDateKey: string;
}): string {
  const seedPayload = [
    params.courseId.trim(),
    params.learnerName.trim().toLowerCase(),
    (params.userId ?? 'guest').trim() || 'guest',
    params.issuedDateKey.trim(),
  ].join('|');
  const h1 = fnv1a32(seedPayload, 0x811c9dc5);
  const h2 = fnv1a32(`P2:${seedPayload}`, 0x27d4eb2f);
  const part1 = toHex4((h1 >>> 16) ^ h1);
  const part2 = toHex4((h2 >>> 16) ^ h2);
  const checksum = computeCertificateChecksum(part1, part2);
  return `HIFZ-${part1}-${part2}-${checksum}`;
}

export function loadLocalCertificates(userId?: string | null): CourseCertificateRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CourseCertificateRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CourseCertificateRecord).code === 'string' &&
        typeof (item as CourseCertificateRecord).courseId === 'string' &&
        typeof (item as CourseCertificateRecord).learnerName === 'string',
    );
  } catch {
    return [];
  }
}

export function saveLocalCertificates(
  records: CourseCertificateRecord[],
  userId?: string | null,
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

export function issueCourseCertificate(params: {
  userId?: string | null;
  courseId: string;
  courseTitleAr: string;
  learnerName: string;
  completedLessons: number;
  totalVisibleLessons: number;
  isCompleted: boolean;
  now?: Date;
}): { ok: boolean; record?: CourseCertificateRecord; errorAr?: string } {
  if (!params.isCompleted || params.totalVisibleLessons <= 0 || params.completedLessons < params.totalVisibleLessons) {
    return {
      ok: false,
      errorAr: 'لا تُصدر الشهادة إلا بعد إكمال جميع الدروس المتاحة والمعتمدة داخل هذا المقرر.',
    };
  }
  const cleanName = params.learnerName.trim().slice(0, 80);
  if (cleanName.length < 2) {
    return {
      ok: false,
      errorAr: 'أدخل اسم المتعلم الكامل (حرفين على الأقل) لإصدار الشهادة.',
    };
  }

  const nowDate = params.now ?? new Date();
  const issuedDateKey = nowDate.toISOString().slice(0, 10);
  const existingList = loadLocalCertificates(params.userId);
  const existingForCourse = existingList.find((c) => c.courseId === params.courseId);
  const code = generateCertificateCode({
    courseId: params.courseId,
    learnerName: cleanName,
    userId: params.userId,
    issuedDateKey: existingForCourse?.issuedDateKey ?? issuedDateKey,
  });

  const record: CourseCertificateRecord = {
    code,
    courseId: params.courseId,
    courseTitleAr: params.courseTitleAr,
    learnerName: cleanName,
    completedLessons: params.completedLessons,
    totalLessons: params.totalVisibleLessons,
    issuedDateKey: existingForCourse?.issuedDateKey ?? issuedDateKey,
    issuedAtIso: existingForCourse?.issuedAtIso ?? nowDate.toISOString(),
    trustLevel: 'local_device_checksum_only',
  };

  const next = [record, ...existingList.filter((c) => c.courseId !== params.courseId)];
  saveLocalCertificates(next, params.userId);
  return { ok: true, record };
}

export function verifyCertificateCode(
  rawCode: string,
  userId?: string | null,
): CertificateVerificationResult {
  const check = validateCertificateCode(rawCode);
  if (!check.validFormat) {
    return {
      status: 'invalid_format',
      normalizedCode: check.normalizedCode,
      messageAr: 'صيغة رمز الشهادة غير صحيحة. الصيغة المطلوبة: HIFZ-XXXX-XXXX-XXXX.',
    };
  }
  if (!check.validChecksum) {
    return {
      status: 'invalid_checksum',
      normalizedCode: check.normalizedCode,
      messageAr: 'فشل فحص سلامة الرمز (checksum). قد يكون الرمز ناقصًا أو جرى تعديله.',
    };
  }
  const hit = loadLocalCertificates(userId).find((c) => c.code === check.normalizedCode);
  if (hit) {
    return {
      status: 'verified_local',
      normalizedCode: check.normalizedCode,
      record: hit,
      messageAr: 'رمز الشهادة سليم ومطابق لسجل الشهادات المحفوظ محليًا على هذا الجهاز.',
    };
  }
  return {
    status: 'valid_checksum_not_on_device',
    normalizedCode: check.normalizedCode,
    messageAr:
      'صيغة الرمز وفحص السلامة الداخلي صحيحان، لكن السجل غير موجود محليًا على هذا الجهاز. التحقق المركزي عبر الأجهزة يتطلب قاعدة بيانات خادم مخصصة.',
  };
}
