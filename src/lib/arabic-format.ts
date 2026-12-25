/**
 * Accurate Arabic pluralization helpers for Quranic study metrics.
 */
export function formatAyahCount(count: number): string {
  const n = Math.max(0, Math.floor(Math.abs(count)));
  const mod100 = n % 100;
  if (n === 0) return '0 آية';
  if (n === 1) return 'آية واحدة';
  if (n === 2) return 'آيتان';
  if (mod100 >= 3 && mod100 <= 10) return `${n} آيات`;
  if (mod100 >= 11 && mod100 <= 99) return `${n} آية`;
  return `${n} آية`;
}

export function formatDayCount(count: number): string {
  const n = Math.max(0, Math.floor(Math.abs(count)));
  const mod100 = n % 100;
  if (n === 0) return '0 يوم';
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومان';
  if (mod100 >= 3 && mod100 <= 10) return `${n} أيام`;
  return `${n} يومًا`;
}

export function formatSurahCount(count: number): string {
  const n = Math.max(0, Math.floor(Math.abs(count)));
  const mod100 = n % 100;
  if (n === 0) return '0 سورة';
  if (n === 1) return 'سورة واحدة';
  if (n === 2) return 'سورتان';
  if (mod100 >= 3 && mod100 <= 10) return `${n} سور`;
  return `${n} سورة`;
}

/**
 * Formats Quran surah revelation type consistently in Arabic regardless of
 * whether the source field is Arabic ('مكية'/'مدنية') or English ('Meccan'/'Medinan').
 */
export function formatRevelationTypeAr(revelationType: string): string {
  const raw = String(revelationType ?? '').trim();
  const lower = raw.toLowerCase();
  if (raw === 'مكية' || lower === 'meccan' || lower === 'makki') return 'مكية';
  if (raw === 'مدنية' || lower === 'medinan' || lower === 'madani') return 'مدنية';
  return raw;
}

/**
 * Formats a signed ayah difference (e.g. +7 آيات, -آيتان, 0 آية) using proper Arabic pluralization.
 */
export function formatSignedAyahDelta(delta: number): string {
  const n = Math.trunc(delta);
  if (n === 0) return '0 آية';
  const sign = n > 0 ? '+' : '-';
  return `${sign}${formatAyahCount(Math.abs(n))}`;
}

/**
 * Formats consecutive clean revisions count in accurate Arabic (dual/plural).
 */
export function formatCleanRevisionsCount(count: number): string {
  const n = Math.max(0, Math.floor(Math.abs(count)));
  const mod100 = n % 100;
  if (n === 0) return '0 مراجعة نظيفة متتالية';
  if (n === 1) return 'مراجعة نظيفة واحدة';
  if (n === 2) return 'مراجعتان نظيفتان متتاليتان';
  if (mod100 >= 3 && mod100 <= 10) return `${n} مراجعات نظيفة متتالية`;
  return `${n} مراجعة نظيفة متتالية`;
}

/**
 * Safely converts simple HTML line breaks (such as `<br>`, `<br/>`, `</p>`)
 * found in upstream Hadith texts into clean plain-text lines.
 * Strips all remaining tags so nothing is ever rendered as raw HTML.
 */
export function splitSafeHadithLines(rawText: string): string[] {
  const normalized = String(rawText ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p\s*>/gi, '\n')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!normalized) return [];
  return normalized.split('\n').map((line) => line.trim());
}

/**
 * Plain-text sanitized hadith string for copying or single-line previews.
 */
export function sanitizeHadithPlainText(rawText: string): string {
  return splitSafeHadithLines(rawText).join('\n');
}
