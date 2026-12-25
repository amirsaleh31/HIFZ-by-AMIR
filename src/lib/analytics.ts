import { formatAyahCount, formatCleanRevisionsCount } from './arabic-format';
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

export interface CloudAnalyticsInput {
  progressDocs: Array<{
    surahNumber: number;
    startAyah: number;
    endAyah: number;
    status: string;
    memorizedCount: number;
    mistakeCount: number;
    masteryLevel?: number;
  }>;
  revisionDocs: Array<{
    id: string;
    surahNumber: number;
    startAyah: number;
    endAyah: number;
    dueDateIso: string;
    needsHardReview: boolean;
    qualityScore: number;
  }>;
  recitationDocs: Array<{
    id: string;
    surahNumber: number;
    startAyah: number;
    endAyah: number;
    matchRatio: number;
    wordsToReviewCount: number;
    createdAtIso?: string;
  }>;
  difficultWordDocs: Array<{
    id: string;
    wordText: string;
    surahNumber: number;
    ayahNumber: number;
    errorCount: number;
    resolved: boolean;
  }>;
}

export interface RealAnalyticsSummary {
  weeklyPoints: DailySeriesPoint[];
  monthlyPoints: DailySeriesPoint[];
  accuracyTrend: AccuracySeriesPoint[];
  avgAccuracyPct: number | null;
  totalRecitationMinutes: number;
  totalListeningMinutes: number;
  totalConfirmedMistakes: number;
  reviewCompletionRatePct: number | null;
  periodComparison: {
    current7dAyahs: number;
    previous7dAyahs: number;
    deltaAyahs: number;
  };
  weakestSurahs: Array<{
    surahNumber: number;
    unresolvedErrors: number;
    hardReviewCount: number;
  }>;
  mostImprovedRanges: Array<{
    surahNumber: number;
    startAyah: number;
    endAyah: number;
    labelAr: string;
  }>;
  ayahsNeedingReview: Array<{
    id: string;
    surahNumber: number;
    startAyah: number;
    endAyah: number;
    reasonAr: string;
  }>;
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
 * Computes strictly real, locally/persisted analytics from user session history
 * and optional Firestore cloud snapshots.
 * Never invents or simulates metrics; empty arrays stay empty with null averages.
 */
export function buildRealAnalyticsSummary(
  store: GuestStoreState,
  nowDate: Date = new Date(),
  cloud?: CloudAnalyticsInput,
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

  let previous7dAyahs = 0;
  for (let i = 13; i >= 7; i--) {
    const d = new Date(startOfToday);
    d.setDate(startOfToday.getDate() - i);
    const isoDate = formatDayKey(d);
    previous7dAyahs += Math.max(0, Number(store.dailyActivity[isoDate] || 0));
  }
  const current7dAyahs = weeklyPoints.reduce((acc, p) => acc + p.ayahs, 0);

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

  const rawRecitations: Array<{ id: string; matchRatio: number; createdAtIso: string }> =
    cloud && cloud.recitationDocs.length > 0
      ? cloud.recitationDocs.map((r) => ({
          id: r.id,
          matchRatio: r.matchRatio,
          createdAtIso: r.createdAtIso || '',
        }))
      : store.recitationSessions.map((r) => ({
          id: r.id,
          matchRatio: r.matchRatio,
          createdAtIso: r.createdAtIso,
        }));

  const sortedRecitations = [...rawRecitations]
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso))
    .slice(-12);

  const accuracyTrend: AccuracySeriesPoint[] = sortedRecitations.map((s) => {
    const d = s.createdAtIso ? new Date(s.createdAtIso) : null;
    const validDate = d && !Number.isNaN(d.getTime());
    return {
      id: s.id,
      labelAr: validDate ? dayNum.format(d) : 'جلسة',
      accuracyPct: Math.round(Math.max(0, Math.min(1, s.matchRatio)) * 100),
      createdAtIso: s.createdAtIso,
    };
  });

  const avgAccuracyPct =
    accuracyTrend.length > 0
      ? Math.round(accuracyTrend.reduce((acc, p) => acc + p.accuracyPct, 0) / accuracyTrend.length)
      : null;

  const totalRecitationSec = store.recitationSessions.reduce(
    (acc, s) => acc + (typeof s.durationSec === 'number' && s.durationSec > 0 ? s.durationSec : 0),
    0,
  );

  // Merge difficult words (cloud + guest deduplicated by surah:ayah:wordText)
  const wordSource =
    cloud && cloud.difficultWordDocs.length > 0
      ? [
          ...cloud.difficultWordDocs,
          ...store.difficultWords.map((w) => ({
            id: w.id,
            wordText: w.wordText,
            surahNumber: w.surahNumber,
            ayahNumber: w.ayahNumber,
            errorCount: w.errorCount,
            resolved: w.resolved,
          })),
        ]
      : store.difficultWords.map((w) => ({
          id: w.id,
          wordText: w.wordText,
          surahNumber: w.surahNumber,
          ayahNumber: w.ayahNumber,
          errorCount: w.errorCount,
          resolved: w.resolved,
        }));

  const dedupWords = new Map<string, (typeof wordSource)[number]>();
  for (const w of wordSource) {
    const key = `${w.surahNumber}:${w.ayahNumber}:${w.wordText}`;
    const existing = dedupWords.get(key);
    if (!existing || w.errorCount > existing.errorCount) {
      dedupWords.set(key, w);
    }
  }
  const mergedWords = Array.from(dedupWords.values());
  const totalConfirmedMistakes = mergedWords.reduce((acc, w) => acc + Math.max(0, w.errorCount), 0);

  const topMistakenWords = [...mergedWords]
    .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.errorCount - a.errorCount)
    .slice(0, 8);

  // Review completion rate & unified "آيات تحتاج مراجعة"
  const revSource =
    cloud && cloud.revisionDocs.length > 0
      ? cloud.revisionDocs
      : store.revisions.map((r) => ({
          id: r.id,
          surahNumber: r.surahNumber,
          startAyah: r.startAyah,
          endAyah: r.endAyah,
          dueDateIso: r.dueDateIso,
          needsHardReview: r.needsHardReview,
          qualityScore: r.qualityScore,
        }));
  const nowIso = nowDate.toISOString();
  const completedReviews = revSource.filter((r) => !r.needsHardReview && r.dueDateIso > nowIso).length;
  const reviewCompletionRatePct =
    revSource.length > 0 ? Math.round((completedReviews / revSource.length) * 100) : null;

  // Weakest surahs
  const surahStats = new Map<number, { unresolvedErrors: number; hardReviewCount: number }>();
  for (const w of mergedWords) {
    if (w.resolved) continue;
    const prev = surahStats.get(w.surahNumber) ?? { unresolvedErrors: 0, hardReviewCount: 0 };
    prev.unresolvedErrors += Math.max(1, w.errorCount);
    surahStats.set(w.surahNumber, prev);
  }
  for (const r of revSource) {
    if (!r.needsHardReview && r.qualityScore >= 3) continue;
    const prev = surahStats.get(r.surahNumber) ?? { unresolvedErrors: 0, hardReviewCount: 0 };
    prev.hardReviewCount += 1;
    surahStats.set(r.surahNumber, prev);
  }
  const weakestSurahs = Array.from(surahStats.entries())
    .map(([surahNumber, st]) => ({ surahNumber, ...st }))
    .sort((a, b) => b.unresolvedErrors + b.hardReviewCount * 2 - (a.unresolvedErrors + a.hardReviewCount * 2))
    .slice(0, 5);

  // Most-improved ranges (resolved mistakes or clean strong/mastered records)
  const improvedList: RealAnalyticsSummary['mostImprovedRanges'] = [];
  if (cloud) {
    for (const p of cloud.progressDocs) {
      if (p.status === 'memorized' || (p.masteryLevel ?? 0) >= 4) {
        improvedList.push({
          surahNumber: p.surahNumber,
          startAyah: p.startAyah,
          endAyah: p.endAyah,
          labelAr: `متقن (${formatAyahCount(p.memorizedCount)})`,
        });
      }
    }
  } else {
    for (const r of store.revisions) {
      if ((r.consecutiveClean ?? 0) >= 2 && !r.needsHardReview) {
        improvedList.push({
          surahNumber: r.surahNumber,
          startAyah: r.startAyah,
          endAyah: r.endAyah,
          labelAr: formatCleanRevisionsCount(r.consecutiveClean ?? 0),
        });
      }
    }
  }
  const mostImprovedRanges = improvedList.slice(0, 5);

  const ayahsNeedingReview: RealAnalyticsSummary['ayahsNeedingReview'] = revSource
    .filter((r) => r.needsHardReview || r.dueDateIso <= nowIso)
    .slice(0, 8)
    .map((r) => ({
      id: r.id,
      surahNumber: r.surahNumber,
      startAyah: r.startAyah,
      endAyah: r.endAyah,
      reasonAr: r.needsHardReview ? 'تحتاج تثبيتًا عاجلًا' : 'مستحقة للمراجعة اليوم',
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
    totalConfirmedMistakes,
    reviewCompletionRatePct,
    periodComparison: {
      current7dAyahs,
      previous7dAyahs,
      deltaAyahs: current7dAyahs - previous7dAyahs,
    },
    weakestSurahs,
    mostImprovedRanges,
    ayahsNeedingReview,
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
