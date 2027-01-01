import { JUZ_STARTS, MUTASHABIHAT_ENTRIES } from '../data/quranMutashabihat';
import type { CloudAnalyticsInput } from './analytics';
import type { GuestStoreState } from './guest-store';
import type { QuranBundle } from './quran-loader';

export type SurahMasteryState = 'unstarted' | 'in_progress' | 'needs_review' | 'self_tracked_strong';

export interface SurahMasteryCell {
  surahNumber: number;
  nameAr: string;
  totalAyahs: number;
  memorizedAyahs: number;
  unresolvedErrors: number;
  hardReviewCount: number;
  dueReviewCount: number;
  progressPct: number;
  state: SurahMasteryState;
}

export interface JuzMasteryCell {
  juz: number;
  nameAr: string;
  startSurah: number;
  startAyah: number;
  coveredSurahs: number;
  totalSurahsInRange: number;
  hasNeedsReview: boolean;
  state: SurahMasteryState;
}

export interface QuranMasteryMapSummary {
  disclaimerAr: string;
  totalSurahs: 114;
  totalJuz: 30;
  startedSurahsCount: number;
  strongSurahsCount: number;
  needsReviewSurahsCount: number;
  totalMemorizedAyahs: number;
  overallCompletionPct: number;
  surahs: SurahMasteryCell[];
  juzList: JuzMasteryCell[];
}

export interface MemorizationFingerprint {
  hasEnoughData: boolean;
  strongSurahs: Array<{ surahNumber: number; nameAr: string; memorizedAyahs: number; avgAccuracyPct: number | null }>;
  focusSurahs: Array<{ surahNumber: number; nameAr: string; reasonAr: string; score: number }>;
  avgRecitationAccuracyPct: number | null;
  consistencyDays7d: number;
  recommendationAr: string;
}

export interface HifzRescuePlanDay {
  dayIndex: number;
  labelAr: string;
  hardReviews: number;
  overdueReviews: number;
  suggestedNewAyahs: number;
  estimatedMinutes: number;
}

export interface HifzRescuePlan {
  severity: 'calm' | 'moderate' | 'gentle_restart';
  headlineAr: string;
  guidanceAr: string;
  dailyMinutes: number;
  totalOverdueCount: number;
  totalHardCount: number;
  estimatedDaysToCatchUp: number;
  pauseNewMemorizationDays: number;
  schedule: HifzRescuePlanDay[];
}

export type QuranQuizMode = 'ayah_start' | 'ayah_middle' | 'ayah_transition' | 'mutashabihat';

export interface QuranQuizOption {
  id: string;
  labelAr: string;
  detailAr?: string;
}

export interface QuranQuizQuestion {
  id: string;
  mode: QuranQuizMode;
  surahNumber: number;
  surahNameAr: string;
  ayahNumber: number;
  promptAr: string;
  verseDisplayAr: string;
  options: QuranQuizOption[];
  correctOptionId: string;
  explanationAr: string;
  sourceNoteAr: string;
}

const DEFAULT_SURAH_NAMES: Record<number, string> = {
  1: 'الفاتحة',
  2: 'البقرة',
  3: 'آل عمران',
  4: 'النساء',
  5: 'المائدة',
  6: 'الأنعام',
  7: 'الأعراف',
  8: 'الأنفال',
  9: 'التوبة',
  10: 'يونس',
  18: 'الكهف',
  19: 'مريم',
  20: 'طه',
  36: 'يس',
  55: 'الرحمن',
  56: 'الواقعة',
  67: 'الملك',
  78: 'النبأ',
  112: 'الإخلاص',
  113: 'الفلق',
  114: 'الناس',
};

function getSafeSurahName(surahNumber: number, bundle?: QuranBundle | null): string {
  const fromBundle = bundle?.surahs.find((s) => s.number === surahNumber)?.name;
  if (fromBundle) return fromBundle;
  return DEFAULT_SURAH_NAMES[surahNumber] ?? `سورة ${surahNumber}`;
}

function getSafeTotalAyahs(surahNumber: number, bundle?: QuranBundle | null): number {
  const fromBundle = bundle?.surahs.find((s) => s.number === surahNumber)?.numberOfAyahs;
  if (fromBundle && fromBundle > 0) return fromBundle;
  return 0;
}

function formatDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Builds an honest 114-Surah and 30-Juz self-tracking map from REAL user records.
 * Clearly labeled as personal self-tracking rather than formal Sharia certification.
 */
export function buildQuranMasteryMap(
  store: GuestStoreState,
  cloud?: CloudAnalyticsInput,
  bundle?: QuranBundle | null,
  nowDate: Date = new Date(),
): QuranMasteryMapSummary {
  const nowIso = nowDate.toISOString();
  const bySurah = new Map<
    number,
    { memorizedAyahs: number; hasMemorizedStatus: boolean; unresolvedErrors: number; hardReviewCount: number; dueReviewCount: number }
  >();

  const ensure = (num: number) => {
    let row = bySurah.get(num);
    if (!row) {
      row = { memorizedAyahs: 0, hasMemorizedStatus: false, unresolvedErrors: 0, hardReviewCount: 0, dueReviewCount: 0 };
      bySurah.set(num, row);
    }
    return row;
  };

  if (cloud && cloud.progressDocs.length > 0) {
    for (const p of cloud.progressDocs) {
      if (p.surahNumber < 1 || p.surahNumber > 114) continue;
      const row = ensure(p.surahNumber);
      row.memorizedAyahs += Math.max(0, Number(p.memorizedCount || 0));
      if (p.status === 'memorized' || (p.masteryLevel ?? 0) >= 4) row.hasMemorizedStatus = true;
    }
  } else {
    for (const s of store.sessions) {
      if (s.surahNumber < 1 || s.surahNumber > 114) continue;
      const row = ensure(s.surahNumber);
      row.memorizedAyahs += Math.max(0, Number(s.memorizedCount || 0));
      if (s.status === 'memorized' || (s.masteryLevel ?? 0) >= 4) row.hasMemorizedStatus = true;
    }
  }

  const revs =
    cloud && cloud.revisionDocs.length > 0 ? cloud.revisionDocs : store.revisions;
  for (const r of revs) {
    if (r.surahNumber < 1 || r.surahNumber > 114) continue;
    const row = ensure(r.surahNumber);
    if (r.needsHardReview) row.hardReviewCount += 1;
    if (r.dueDateIso <= nowIso || r.needsHardReview) row.dueReviewCount += 1;
  }

  const words =
    cloud && cloud.difficultWordDocs.length > 0 ? cloud.difficultWordDocs : store.difficultWords;
  for (const w of words) {
    if (w.resolved || w.surahNumber < 1 || w.surahNumber > 114) continue;
    const row = ensure(w.surahNumber);
    row.unresolvedErrors += Math.max(1, Number(w.errorCount || 1));
  }

  const surahs: SurahMasteryCell[] = [];
  let startedSurahsCount = 0;
  let strongSurahsCount = 0;
  let needsReviewSurahsCount = 0;
  let totalMemorizedAyahs = 0;

  for (let num = 1; num <= 114; num++) {
    const info = bySurah.get(num);
    const totalAyahs = getSafeTotalAyahs(num, bundle);
    const rawMem = info?.memorizedAyahs ?? 0;
    const cappedMem = totalAyahs > 0 ? Math.min(totalAyahs, rawMem) : rawMem;
    const unresolvedErrors = info?.unresolvedErrors ?? 0;
    const hardReviewCount = info?.hardReviewCount ?? 0;
    const dueReviewCount = info?.dueReviewCount ?? 0;
    const progressPct = totalAyahs > 0 ? Math.min(100, Math.round((cappedMem / totalAyahs) * 100)) : cappedMem > 0 ? 10 : 0;

    let state: SurahMasteryState = 'unstarted';
    if (cappedMem > 0 || unresolvedErrors > 0 || hardReviewCount > 0 || dueReviewCount > 0) {
      startedSurahsCount += 1;
      if (hardReviewCount > 0 || unresolvedErrors >= 2 || dueReviewCount >= 2) {
        state = 'needs_review';
        needsReviewSurahsCount += 1;
      } else if ((info?.hasMemorizedStatus && unresolvedErrors === 0 && hardReviewCount === 0) || progressPct >= 95) {
        state = 'self_tracked_strong';
        strongSurahsCount += 1;
      } else {
        state = 'in_progress';
      }
    }

    totalMemorizedAyahs += cappedMem;
    surahs.push({
      surahNumber: num,
      nameAr: getSafeSurahName(num, bundle),
      totalAyahs,
      memorizedAyahs: cappedMem,
      unresolvedErrors,
      hardReviewCount,
      dueReviewCount,
      progressPct,
      state,
    });
  }

  const juzList: JuzMasteryCell[] = JUZ_STARTS.map((j, idx) => {
    const nextStart = JUZ_STARTS[idx + 1];
    const endSurah = nextStart ? nextStart.surah : 114;
    const range = surahs.filter((s) => s.surahNumber >= j.surah && s.surahNumber <= endSurah);
    const coveredSurahs = range.filter((s) => s.state !== 'unstarted').length;
    const hasNeedsReview = range.some((s) => s.state === 'needs_review');
    const allStrong = range.length > 0 && range.every((s) => s.state === 'self_tracked_strong');
    const state: SurahMasteryState =
      coveredSurahs === 0
        ? 'unstarted'
        : hasNeedsReview
          ? 'needs_review'
          : allStrong
            ? 'self_tracked_strong'
            : 'in_progress';

    return {
      juz: j.juz,
      nameAr: j.nameAr,
      startSurah: j.surah,
      startAyah: j.ayah,
      coveredSurahs,
      totalSurahsInRange: range.length,
      hasNeedsReview,
      state,
    };
  });

  return {
    disclaimerAr:
      'خريطة متابعة ذاتية مبنية على جلساتك المسجّلة فقط، وليست شهادة إتقان أو إجازة قرآنية رسمية.',
    totalSurahs: 114,
    totalJuz: 30,
    startedSurahsCount,
    strongSurahsCount,
    needsReviewSurahsCount,
    totalMemorizedAyahs,
    overallCompletionPct: Math.min(100, Number(((totalMemorizedAyahs / 6236) * 100).toFixed(2))),
    surahs,
    juzList,
  };
}

/**
 * Generates the learner's real memorization fingerprint from recorded activity.
 */
export function buildMemorizationFingerprint(
  store: GuestStoreState,
  cloud?: CloudAnalyticsInput,
  bundle?: QuranBundle | null,
  nowDate: Date = new Date(),
): MemorizationFingerprint {
  const map = buildQuranMasteryMap(store, cloud, bundle, nowDate);
  const startToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());

  let consistencyDays7d = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(startToday);
    d.setDate(startToday.getDate() - i);
    if ((store.dailyActivity[formatDayKey(d)] || 0) > 0) consistencyDays7d += 1;
  }

  const recs = cloud && cloud.recitationDocs.length > 0 ? cloud.recitationDocs : store.recitationSessions;
  const avgRecitationAccuracyPct =
    recs.length > 0
      ? Math.round(
          (recs.reduce((acc, r) => acc + Math.max(0, Math.min(1, r.matchRatio)), 0) / recs.length) * 100,
        )
      : null;

  const accuracyBySurah = new Map<number, number[]>();
  for (const r of recs) {
    const list = accuracyBySurah.get(r.surahNumber) ?? [];
    list.push(Math.round(Math.max(0, Math.min(1, r.matchRatio)) * 100));
    accuracyBySurah.set(r.surahNumber, list);
  }

  const strongSurahs = map.surahs
    .filter((s) => s.state === 'self_tracked_strong' || (s.memorizedAyahs >= 5 && s.unresolvedErrors === 0 && s.hardReviewCount === 0))
    .map((s) => {
      const accs = accuracyBySurah.get(s.surahNumber);
      const avg = accs && accs.length > 0 ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) : null;
      return { surahNumber: s.surahNumber, nameAr: s.nameAr, memorizedAyahs: s.memorizedAyahs, avgAccuracyPct: avg };
    })
    .sort((a, b) => b.memorizedAyahs - a.memorizedAyahs)
    .slice(0, 4);

  const focusSurahs = map.surahs
    .filter((s) => s.unresolvedErrors > 0 || s.hardReviewCount > 0 || s.dueReviewCount > 0)
    .map((s) => {
      const score = s.hardReviewCount * 3 + s.unresolvedErrors * 2 + s.dueReviewCount;
      const reasonAr =
        s.hardReviewCount > 0
          ? `${s.hardReviewCount} مراجعة صعبة`
          : s.unresolvedErrors > 0
            ? `${s.unresolvedErrors} خطأ غير مثبّت`
            : `${s.dueReviewCount} مراجعة مستحقة`;
      return { surahNumber: s.surahNumber, nameAr: s.nameAr, reasonAr, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  const hasEnoughData = map.startedSurahsCount > 0 || recs.length > 0;
  let recommendationAr = 'ابدأ بجلسة حفظ قصيرة (٣ إلى ٥ آيات) مع جلسة تسميع واحدة ليتشكّل ملف بصمة الحفظ الخاص بك.';
  if (focusSurahs.length > 0) {
    recommendationAr = `الأولوية الحالية لتثبيت ${focusSurahs[0].nameAr} (${focusSurahs[0].reasonAr}) قبل زيادة محفوظ جديد.`;
  } else if (strongSurahs.length > 0 && consistencyDays7d >= 4) {
    recommendationAr = `ثبات رائع (${consistencyDays7d} أيام هذا الأسبوع). حافظ على مراجعة ${strongSurahs[0].nameAr} وأضف وردًا جديدًا هادئًا.`;
  } else if (hasEnoughData) {
    recommendationAr = 'واصل جلسات قصيرة ثابتة كل يوم؛ الانتظام أهم من كثرة الآيات في جلسة واحدة.';
  }

  return {
    hasEnoughData,
    strongSurahs,
    focusSurahs,
    avgRecitationAccuracyPct,
    consistencyDays7d,
    recommendationAr,
  };
}

/**
 * HIFZ Rescue / Return-After-Break Planner.
 * Zero-guilt, realistic catch-up scheduling based on real overdue items and available daily minutes.
 */
export function buildHifzRescuePlan(params: {
  overdueCount: number;
  hardReviewCount: number;
  availableDailyMinutes: number;
}): HifzRescuePlan {
  const dailyMinutes = Math.max(5, Math.min(90, Math.floor(params.availableDailyMinutes || 15)));
  const totalHard = Math.max(0, Math.floor(params.hardReviewCount || 0));
  const totalOverdue = Math.max(0, Math.floor(params.overdueCount || 0));
  const regularOverdue = Math.max(0, totalOverdue - totalHard);

  // Realistic pace: ~4 minutes per review range when returning gently
  const capacityPerDay = Math.max(1, Math.floor(dailyMinutes / 4));
  const totalWork = totalHard + regularOverdue;

  if (totalWork === 0) {
    return {
      severity: 'calm',
      headlineAr: 'لا توجد متأخرات — جدولك متوازن اليوم',
      guidanceAr: 'يمكنك متابعة وردك اليومي الهادئ دون الحاجة لخطة إنقاذ.',
      dailyMinutes,
      totalOverdueCount: 0,
      totalHardCount: 0,
      estimatedDaysToCatchUp: 0,
      pauseNewMemorizationDays: 0,
      schedule: [
        {
          dayIndex: 1,
          labelAr: 'اليوم',
          hardReviews: 0,
          overdueReviews: 0,
          suggestedNewAyahs: dailyMinutes >= 15 ? 5 : 3,
          estimatedMinutes: Math.min(dailyMinutes, 15),
        },
      ],
    };
  }

  const estimatedDaysToCatchUp = Math.min(14, Math.max(1, Math.ceil(totalWork / capacityPerDay)));
  const pauseNewMemorizationDays = totalWork >= 6 || totalHard >= 3 ? Math.min(estimatedDaysToCatchUp, 5) : 0;
  const severity: HifzRescuePlan['severity'] =
    totalWork >= 10 || totalHard >= 4 ? 'gentle_restart' : 'moderate';

  let remainingHard = totalHard;
  let remainingOverdue = regularOverdue;
  const schedule: HifzRescuePlanDay[] = [];

  for (let d = 1; d <= estimatedDaysToCatchUp; d++) {
    let slots = capacityPerDay;
    const hardToday = Math.min(remainingHard, slots);
    remainingHard -= hardToday;
    slots -= hardToday;

    const overdueToday = Math.min(remainingOverdue, slots);
    remainingOverdue -= overdueToday;

    const itemsToday = hardToday + overdueToday;
    const allowNew = d > pauseNewMemorizationDays && itemsToday < capacityPerDay;
    schedule.push({
      dayIndex: d,
      labelAr: d === 1 ? 'اليوم' : d === 2 ? 'غدًا' : `اليوم ${d}`,
      hardReviews: hardToday,
      overdueReviews: overdueToday,
      suggestedNewAyahs: allowNew ? (dailyMinutes >= 20 ? 3 : 2) : 0,
      estimatedMinutes: Math.min(dailyMinutes, Math.max(5, itemsToday * 4 + (allowNew ? 5 : 0))),
    });
  }

  return {
    severity,
    headlineAr:
      severity === 'gentle_restart'
        ? `عودة هادئة خلال ${estimatedDaysToCatchUp} أيام دون ضغط`
        : `تدارك المتأخرات بسهولة خلال ${estimatedDaysToCatchUp} يوم/أيام`,
    guidanceAr:
      pauseNewMemorizationDays > 0
        ? `أوقف الحفظ الجديد مؤقتًا لمدة ${pauseNewMemorizationDays} أيام وركّز على التثبيت فقط، فالمراجعة أولى من التكديس.`
        : 'ابدأ بالمقاطع الصعبة أولًا، ثم أتمم المراجعات المستحقة بهدوء.',
    dailyMinutes,
    totalOverdueCount: totalOverdue,
    totalHardCount: totalHard,
    estimatedDaysToCatchUp,
    pauseNewMemorizationDays,
    schedule,
  };
}

function deterministicPickIndex(seed: number, mod: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return Math.abs(Math.floor(x)) % Math.max(1, mod);
}

function shuffleWithSeed<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = deterministicPickIndex(seed + i * 17, i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Generates interactive Quran mastery drills strictly from the verbatim SHA-256 verified
 * Tanzil v1.1 bundle and classical MUTASHABIHAT_ENTRIES pointers. NEVER alters or fabricates Quran text.
 */
export function buildQuranQuizQuestions(params: {
  bundle: QuranBundle;
  mode: QuranQuizMode;
  surahFilter?: number | null;
  limit?: number;
  seed?: number;
}): QuranQuizQuestion[] {
  const { bundle, mode, surahFilter = null, limit = 5, seed = 42 } = params;
  const maxQ = Math.max(1, Math.min(10, limit));

  if (mode === 'mutashabihat') {
    const pool = MUTASHABIHAT_ENTRIES.filter((entry) =>
      surahFilter ? entry.refs.some((r) => r.surah === surahFilter) : true,
    );
    const active = pool.length > 0 ? pool : MUTASHABIHAT_ENTRIES;
    const picked = shuffleWithSeed(active, seed).slice(0, maxQ);
    const questions: QuranQuizQuestion[] = [];

    picked.forEach((entry, idx) => {
      const targetRef = entry.refs[0];
      const surah = bundle.surahs.find((s) => s.number === targetRef.surah);
      const ayah = surah?.ayahs.find((a) => a.number === targetRef.ayah);
      if (!surah || !ayah) return;

      const distractorPool = bundle.surahs.filter(
        (s) => s.number !== targetRef.surah && s.numberOfAyahs >= 5,
      );
      const distractors = shuffleWithSeed(distractorPool, seed + idx * 31).slice(0, 3);
      const rawOptions: QuranQuizOption[] = [
        { id: `s-${surah.number}`, labelAr: `${surah.name} · آية ${ayah.number}` },
        ...distractors.map((ds) => ({
          id: `s-${ds.number}`,
          labelAr: `${ds.name}`,
        })),
      ];

      questions.push({
        id: `q-mut-${entry.id}-${idx}`,
        mode: 'mutashabihat',
        surahNumber: surah.number,
        surahNameAr: surah.name,
        ayahNumber: ayah.number,
        promptAr: `في أي سورة يرد هذا الموضع من المتشابهات: «${entry.title}»؟`,
        verseDisplayAr: ayah.text,
        options: shuffleWithSeed(rawOptions, seed + idx * 13),
        correctOptionId: `s-${surah.number}`,
        explanationAr: entry.differenceNote,
        sourceNoteAr: entry.sourceRef,
      });
    });
    return questions;
  }

  // Pick candidate surahs (focused on surahFilter if chosen, else popular memorization surahs with >= 3 ayahs)
  const preferredPool = surahFilter
    ? bundle.surahs.filter((s) => s.number === surahFilter && s.ayahs.length >= 2)
    : bundle.surahs.filter((s) => s.ayahs.length >= 4 && s.number >= 78 || [1, 2, 18, 36, 55, 67].includes(s.number));
  const pool = preferredPool.length > 0 ? preferredPool : bundle.surahs.filter((s) => s.ayahs.length >= 3);
  const questions: QuranQuizQuestion[] = [];

  for (let i = 0; i < maxQ; i++) {
    const surah = pool[deterministicPickIndex(seed + i * 29, pool.length)];
    if (!surah || surah.ayahs.length < 2) continue;

    if (mode === 'ayah_start') {
      const idx = deterministicPickIndex(seed + i * 41, surah.ayahs.length);
      const ayah = surah.ayahs[idx];
      const words = ayah.text.split(/\s+/).filter(Boolean);
      if (words.length < 3) continue;
      const startHint = words.slice(0, Math.min(3, Math.floor(words.length / 2))).join(' ');
      const restText = words.slice(Math.min(3, Math.floor(words.length / 2)), Math.min(9, words.length)).join(' ');

      const distractors: QuranQuizOption[] = [];
      for (let d = 1; d <= 12 && distractors.length < 3; d++) {
        const other = surah.ayahs[(idx + d * 2) % surah.ayahs.length];
        if (!other || other.number === ayah.number) continue;
        const oWords = other.text.split(/\s+/).filter(Boolean);
        const oStart = Math.min(3, Math.floor(oWords.length / 2));
        const snippet = oWords.slice(oStart, Math.min(9, oWords.length)).join(' ');
        if (snippet && snippet !== restText && !distractors.some((x) => x.labelAr === snippet)) {
          distractors.push({ id: `opt-${other.number}`, labelAr: snippet });
        }
      }
      if (distractors.length < 2) continue;

      questions.push({
        id: `q-start-${surah.number}-${ayah.number}-${i}`,
        mode,
        surahNumber: surah.number,
        surahNameAr: surah.name,
        ayahNumber: ayah.number,
        promptAr: `أكمل بداية الآية (${ayah.number}) من سورة ${surah.name}:`,
        verseDisplayAr: `${startHint} ...`,
        options: shuffleWithSeed([{ id: `opt-${ayah.number}`, labelAr: restText }, ...distractors], seed + i * 7),
        correctOptionId: `opt-${ayah.number}`,
        explanationAr: `النص الكامل للآية (${ayah.number}) من سورة ${surah.name}: ${ayah.text}`,
        sourceNoteAr: 'نص Tanzil v1.1 الموثق حرفيًا (رواية حفص عن عاصم)',
      });
    } else if (mode === 'ayah_middle') {
      const candidates = surah.ayahs.filter((a) => a.text.split(/\s+/).filter(Boolean).length >= 5);
      if (candidates.length < 2) continue;
      const idx = deterministicPickIndex(seed + i * 53, candidates.length);
      const ayah = candidates[idx];
      const words = ayah.text.split(/\s+/).filter(Boolean);
      const blankIdx = Math.max(1, Math.min(words.length - 2, Math.floor(words.length / 2)));
      const missingWord = words[blankIdx];
      const masked = words.map((w, wi) => (wi === blankIdx ? '________' : w)).join(' ');

      const distractors: QuranQuizOption[] = [];
      for (let d = 1; d <= 15 && distractors.length < 3; d++) {
        const other = candidates[(idx + d) % candidates.length];
        const oWords = other.text.split(/\s+/).filter(Boolean);
        const w = oWords[deterministicPickIndex(seed + d * 11 + i, oWords.length)];
        if (w && w !== missingWord && !distractors.some((x) => x.labelAr === w)) {
          distractors.push({ id: `w-${d}`, labelAr: w });
        }
      }
      if (distractors.length < 2) continue;

      questions.push({
        id: `q-mid-${surah.number}-${ayah.number}-${i}`,
        mode,
        surahNumber: surah.number,
        surahNameAr: surah.name,
        ayahNumber: ayah.number,
        promptAr: `اختر الكلمة الناقصة في الآية (${ayah.number}) من سورة ${surah.name}:`,
        verseDisplayAr: masked,
        options: shuffleWithSeed([{ id: 'w-correct', labelAr: missingWord }, ...distractors], seed + i * 19),
        correctOptionId: 'w-correct',
        explanationAr: `الكلمة الصحيحة هي «${missingWord}».`,
        sourceNoteAr: 'نص Tanzil v1.1 الموثق حرفيًا (رواية حفص عن عاصم)',
      });
    } else {
      // ayah_transition: given ayah N, pick ayah N+1 verbatim
      if (surah.ayahs.length < 4) continue;
      const idx = deterministicPickIndex(seed + i * 37, surah.ayahs.length - 1);
      const current = surah.ayahs[idx];
      const next = surah.ayahs[idx + 1];

      const distractors: QuranQuizOption[] = [];
      for (let d = 2; d <= 14 && distractors.length < 3; d++) {
        const other = surah.ayahs[(idx + d) % surah.ayahs.length];
        if (!other || other.number === current.number || other.number === next.number) continue;
        if (!distractors.some((x) => x.labelAr === other.text)) {
          distractors.push({ id: `n-${other.number}`, labelAr: other.text });
        }
      }
      if (distractors.length < 2) continue;

      questions.push({
        id: `q-trans-${surah.number}-${current.number}-${i}`,
        mode,
        surahNumber: surah.number,
        surahNameAr: surah.name,
        ayahNumber: current.number,
        promptAr: `ما الآية التي تلي الآية (${current.number}) من سورة ${surah.name}؟`,
        verseDisplayAr: current.text,
        options: shuffleWithSeed([{ id: `n-${next.number}`, labelAr: next.text }, ...distractors], seed + i * 23),
        correctOptionId: `n-${next.number}`,
        explanationAr: `الآية (${next.number}) هي التي تلي الآية (${current.number}) مباشرةً في سورة ${surah.name}.`,
        sourceNoteAr: 'نص Tanzil v1.1 الموثق حرفيًا (رواية حفص عن عاصم)',
      });
    }
  }

  return questions;
}
