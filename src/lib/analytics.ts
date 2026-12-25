import type { GuestStoreState } from './guest-store';

export interface DailySeriesPoint {
  isoDate: string;
  labelAr: string;
  ayahs: number;
}

export interface AccuracySeriesPoint {
  id: string;
  labelAr: string;
  accuracyPct: number;
  createdAtIso: string;
}

export interface RealAnalyticsSummary {
  weeklyPoints: DailySeriesPoint[];
  monthlyPoints: DailySeriesPoint[];
  accuracyTrend: AccuracySeriesPoint[];
  avgAccuracyPct: number | null;
  totalRecitationMinutes: number;
  totalListeningMinutes: number;
  topMistakenWords: Array<{
    id: string;
    wordText: string;
    surahNumber: number;
    ayahNumber: number;
    errorCount: number;
    resolved: boolean;
  }>;
  recentSessions: Array<{
    id: string;
    kind: 'memorize' | 'recite';
    surahNumber: number;
    startAyah: number;
    endAyah: number;
    createdAtIso: string;
    detailAr: string;
    durationSec?: number;
  }>;
}

function formatDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Computes strictly real, locally/persisted analytics from user session history.
 * Never invents or simulates metrics; empty arrays stay empty with null averages.
 */
export function buildRealAnalyticsSummary(
  store: GuestStoreState,
  nowDate: Date = new Date(),
): RealAnalyticsSummary {
  const startOfToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const shortDay = new Intl.DateTimeFormat('ar-EG', { weekday: 'short' });
  const dayNum = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'numeric' });

  const weeklyPoints: DailySeriesPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(startOfToday);
    d.setDate(startOfToday.getDate() - i);
    const isoDate = formatDayKey(d);
    weeklyPoints.push({
      isoDate,
      labelAr: i === 0 ? 'اليوم' : shortDay.format(d),
      ayahs: Math.max(0, Number(store.dailyActivity[isoDate] || 0)),
    });
  }

  const monthlyPoints: DailySeriesPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(startOfToday);
    d.setDate(startOfToday.getDate() - i);
    const isoDate = formatDayKey(d);
    monthlyPoints.push({
      isoDate,
      labelAr: i === 0 ? 'اليوم' : dayNum.format(d),
      ayahs: Math.max(0, Number(store.dailyActivity[isoDate] || 0)),
    });
  }

  const sortedRecitations = [...store.recitationSessions]
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso))
    .slice(-12);

  const accuracyTrend: AccuracySeriesPoint[] = sortedRecitations.map((s) => ({
    id: s.id,
    labelAr: dayNum.format(new Date(s.createdAtIso)),
    accuracyPct: Math.round(Math.max(0, Math.min(1, s.matchRatio)) * 100),
    createdAtIso: s.createdAtIso,
  }));

  const avgAccuracyPct =
    accuracyTrend.length > 0
      ? Math.round(accuracyTrend.reduce((acc, p) => acc + p.accuracyPct, 0) / accuracyTrend.length)
      : null;

  const totalRecitationSec = store.recitationSessions.reduce(
    (acc, s) => acc + (typeof s.durationSec === 'number' && s.durationSec > 0 ? s.durationSec : 0),
    0,
  );

  const topMistakenWords = [...store.difficultWords]
    .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.errorCount - a.errorCount)
    .slice(0, 8)
    .map((w) => ({
      id: w.id,
      wordText: w.wordText,
      surahNumber: w.surahNumber,
      ayahNumber: w.ayahNumber,
      errorCount: w.errorCount,
      resolved: w.resolved,
    }));

  const combined: RealAnalyticsSummary['recentSessions'] = [
    ...store.sessions.map((s) => ({
      id: s.id,
      kind: 'memorize' as const,
      surahNumber: s.surahNumber,
      startAyah: s.startAyah,
      endAyah: s.endAyah,
      createdAtIso: s.createdAtIso,
      detailAr: `حفظ · إتقان ${s.masteryLevel}/5 · أخطاء ${s.mistakeCount}`,
    })),
    ...store.recitationSessions.map((r) => ({
      id: r.id,
      kind: 'recite' as const,
      surahNumber: r.surahNumber,
      startAyah: r.startAyah,
      endAyah: r.endAyah,
      createdAtIso: r.createdAtIso,
      detailAr: `تسميع · مطابقة ${Math.round(r.matchRatio * 100)}% · مراجعة ${r.wordsToReviewCount} · تلقين ${r.promptedCount}`,
      durationSec: r.durationSec,
    })),
  ]
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
    .slice(0, 12);

  return {
    weeklyPoints,
    monthlyPoints,
    accuracyTrend,
    avgAccuracyPct,
    totalRecitationMinutes: Math.round(totalRecitationSec / 60),
    totalListeningMinutes: Math.round((store.listeningSeconds || 0) / 60),
    topMistakenWords,
    recentSessions: combined,
  };
}

/**
 * Formats a concise, privacy-respecting shareable plain-text progress summary.
 * Contains NO private email, UID, or personal identifiers.
 */
export function buildShareableProgressText(params: {
  memorizedCount: number;
  streakDays: number;
  avgAccuracyPct: number | null;
  totalSessions: number;
  totalMinutes: number;
}): string {
  const lines = [
    'تقرير تقدّم الحفظ — HIFZ by AMIR (حِفْظ بواسطة أمير)',
    `الآيات المسجلة: ${params.memorizedCount}`,
    `سلسلة المواظبة: ${params.streakDays} يوم`,
    `إجمالي الجلسات المسجلة: ${params.totalSessions}`,
    `الوقت الإجمالي المسجل: ${params.totalMinutes} دقيقة`,
  ];
  if (params.avgAccuracyPct !== null) {
    lines.push(`متوسط دقة التسميع: ${params.avgAccuracyPct}%`);
  }
  lines.push('التطبيق مجاني تمامًا بدون إعلانات أو اشتراكات.');
  return lines.join('\n');
}
