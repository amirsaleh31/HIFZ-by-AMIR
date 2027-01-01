/**
 * HIFZ Data Freedom — Safe local backup export, SHA-256 checksum verification,
 * schema-validated import/restore, and live UI refresh notification.
 * Shares the canonical key contract from `local-data-isolation.ts`.
 */

import {
  BACKUP_ALLOWED_KEY_PREFIXES,
  isExactBackupKey,
  isKeyOwnedByScope,
  notifyDataRestored,
} from './local-data-isolation';

export const BACKUP_SCHEMA_VERSION = 1;
export const BACKUP_MAX_BYTES = 2 * 1024 * 1024; // 2 MB cap for safety

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface HifzBackupPayload {
  app: 'HIFZ_BY_AMIR';
  schemaVersion: number;
  exportedAtIso: string;
  scope: string;
  entryCount: number;
  data: Record<string, string>;
  sha256: string;
}

export interface BackupValidationResult {
  ok: boolean;
  errorAr?: string;
  payload?: HifzBackupPayload;
  checksumVerified?: boolean;
}

export interface BackupDiffPreview {
  incomingKeysCount: number;
  newKeysCount: number;
  overlappingKeysCount: number;
  sampleKeys: string[];
  skippedForeignKeysCount: number;
}

export function isAllowedBackupKey(key: string): boolean {
  if (!key || typeof key !== 'string' || key.length > 160) return false;
  if (FORBIDDEN_KEYS.has(key)) return false;
  if (/[^a-zA-Z0-9_:.-]/.test(key)) return false;
  if (isExactBackupKey(key)) return true;
  return BACKUP_ALLOWED_KEY_PREFIXES.some(
    (prefix) => key.startsWith(prefix) && key.length > prefix.length,
  );
}

function canonicalSerializeData(data: Record<string, string>): string {
  const keys = Object.keys(data).sort();
  const pairs = keys.map((k) => [k, data[k]] as const);
  return JSON.stringify(pairs);
}

export async function computeBackupSha256(data: Record<string, string>): Promise<string> {
  const serialized = canonicalSerializeData(data);
  const bytes = new TextEncoder().encode(serialized);
  if (globalThis.crypto?.subtle?.digest) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('المتصفح لا يدعم حساب بصمة التحقق الرقمية SHA-256.');
}

export async function buildBackupPayloadFromEntries(
  entries: Record<string, string>,
  scope: string,
  activeUserId?: string | null,
): Promise<HifzBackupPayload> {
  const safeData: Record<string, string> = {};
  for (const [key, val] of Object.entries(entries)) {
    if (!isAllowedBackupKey(key)) continue;
    if (activeUserId !== undefined && !isKeyOwnedByScope(key, activeUserId)) continue;
    if (typeof val !== 'string' || val.length > 500_000) continue;
    safeData[key] = val;
  }
  const sha256 = await computeBackupSha256(safeData);
  return {
    app: 'HIFZ_BY_AMIR',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAtIso: new Date().toISOString(),
    scope: scope.slice(0, 64),
    entryCount: Object.keys(safeData).length,
    data: safeData,
    sha256,
  };
}

export async function buildLocalBackupPayload(userId: string | null): Promise<HifzBackupPayload> {
  const entries: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !isAllowedBackupKey(k)) continue;
      if (!isKeyOwnedByScope(k, userId)) continue;
      const v = window.localStorage.getItem(k);
      if (typeof v === 'string') entries[k] = v;
    }
  }
  return buildBackupPayloadFromEntries(
    entries,
    userId ? `user:${userId.slice(0, 12)}` : 'guest',
    userId,
  );
}

export async function verifyAndParseBackupJson(rawJson: string): Promise<BackupValidationResult> {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, errorAr: 'الملف فارغ أو غير صالح.' };
  }
  if (rawJson.length > BACKUP_MAX_BYTES) {
    return { ok: false, errorAr: 'حجم ملف النسخة الاحتياطية يتجاوز الحد المسموح (٢ ميجابايت).' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, errorAr: 'صيغة الملف ليست JSON سليمة.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, errorAr: 'بنية النسخة الاحتياطية غير صحيحة.' };
  }

  const obj = parsed as Partial<HifzBackupPayload>;
  if (obj.app !== 'HIFZ_BY_AMIR') {
    return { ok: false, errorAr: 'هذا الملف لا ينتمي إلى منصة HIFZ by AMIR.' };
  }
  if (obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return { ok: false, errorAr: 'إصدار النسخة الاحتياطية غير مدعوم حاليًا.' };
  }
  if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return { ok: false, errorAr: 'قسم البيانات داخل الملف مفقود أو غير صالح.' };
  }
  if (typeof obj.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(obj.sha256)) {
    return { ok: false, errorAr: 'بصمة التحقق الرقمية (SHA-256) مفقودة أو غير صالحة.' };
  }

  const cleanData: Record<string, string> = {};
  const rawEntries = Object.entries(obj.data as Record<string, unknown>);
  if (rawEntries.length > 200) {
    return { ok: false, errorAr: 'عدد المفاتيح في النسخة الاحتياطية كبير جدًا.' };
  }

  for (const [k, v] of rawEntries) {
    if (!isAllowedBackupKey(k)) {
      return { ok: false, errorAr: 'تم رفض مفتاح غير مسموح داخل النسخة الاحتياطية.' };
    }
    if (typeof v !== 'string' || v.length > 500_000) {
      return { ok: false, errorAr: `قيمة غير صالحة للمفتاح ${k}.` };
    }
    cleanData[k] = v;
  }

  const actualSha = await computeBackupSha256(cleanData);
  if (actualSha.toLowerCase() !== obj.sha256.toLowerCase()) {
    return {
      ok: false,
      checksumVerified: false,
      errorAr:
        'فشل التحقق من سلامة الملف (بصمة SHA-256 لا تطابق المحتوى). تم إيقاف الاستيراد حمايةً لبياناتك.',
    };
  }

  return {
    ok: true,
    checksumVerified: true,
    payload: {
      app: 'HIFZ_BY_AMIR',
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAtIso: typeof obj.exportedAtIso === 'string' ? obj.exportedAtIso : '',
      scope: typeof obj.scope === 'string' ? obj.scope.slice(0, 64) : 'unknown',
      entryCount: Object.keys(cleanData).length,
      data: cleanData,
      sha256: actualSha,
    },
  };
}

export function previewBackupDiff(
  payload: HifzBackupPayload,
  existingKeys: string[],
  activeUserId?: string | null,
): BackupDiffPreview {
  const existingSet = new Set(existingKeys);
  const incomingKeys = Object.keys(payload.data);
  let newKeysCount = 0;
  let overlappingKeysCount = 0;
  let skippedForeignKeysCount = 0;
  const eligibleKeys: string[] = [];

  for (const k of incomingKeys) {
    if (activeUserId !== undefined && !isKeyOwnedByScope(k, activeUserId)) {
      skippedForeignKeysCount += 1;
      continue;
    }
    eligibleKeys.push(k);
    if (existingSet.has(k)) overlappingKeysCount += 1;
    else newKeysCount += 1;
  }
  return {
    incomingKeysCount: eligibleKeys.length,
    newKeysCount,
    overlappingKeysCount,
    sampleKeys: eligibleKeys.slice(0, 6),
    skippedForeignKeysCount,
  };
}

export function applyValidatedBackupToLocalStorage(
  payload: HifzBackupPayload,
  mode: 'merge' | 'replace',
  activeUserId?: string | null,
): { appliedCount: number; skippedCount: number; restoredKeys: string[] } {
  if (typeof window === 'undefined') {
    return { appliedCount: 0, skippedCount: 0, restoredKeys: [] };
  }
  let appliedCount = 0;
  let skippedCount = 0;
  const restoredKeys: string[] = [];

  for (const [k, v] of Object.entries(payload.data)) {
    if (!isAllowedBackupKey(k)) {
      skippedCount += 1;
      continue;
    }
    if (activeUserId !== undefined && !isKeyOwnedByScope(k, activeUserId)) {
      skippedCount += 1;
      continue;
    }
    try {
      const existing = window.localStorage.getItem(k);
      if (mode === 'merge' && existing !== null) {
        skippedCount += 1;
        continue;
      }
      window.localStorage.setItem(k, v);
      appliedCount += 1;
      restoredKeys.push(k);
    } catch {
      skippedCount += 1;
    }
  }

  if (appliedCount > 0) {
    notifyDataRestored({
      mode,
      appliedCount,
      skippedCount,
      restoredKeys,
    });
  }

  return { appliedCount, skippedCount, restoredKeys };
}

export function downloadBackupJsonFile(payload: HifzBackupPayload): void {
  if (typeof document === 'undefined') return;
  const datePart = new Date().toISOString().slice(0, 10);
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hifz-backup-${datePart}.json`;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
