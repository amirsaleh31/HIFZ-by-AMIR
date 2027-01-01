import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { CloudUpload, Copy, Printer, RefreshCw, Share2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HifzIntelligencePanel } from '../components/dashboard/HifzIntelligencePanel';
import { useAuth } from '../context/AuthContext';
import {
  buildRealAnalyticsSummary,
  buildShareableProgressText,
  type CloudAnalyticsInput,
} from '../lib/analytics';
import { formatAyahCount, formatDayCount, formatSignedAyahDelta } from '../lib/arabic-format';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError, isOfflineOrUnavailableError } from '../lib/firestore-errors';
import {
  buildAllCurriculumCourses,
  computeCourseCompletion,
  loadLocalCurriculumProgress,
} from '../lib/curriculum-engine';
import {
  computeStreakDays,
  hasPendingGuestData,
  loadGuestStore,
  syncGuestDataToCloud,
  type GuestStoreState,
} from '../lib/guest-store';
import { buildUnifiedProgressSnapshot } from '../lib/progression-engine';
import { loadLocalRewardProfile } from '../lib/rewards-system';
import type { AppRoute } from '../types/navigation';

interface DashboardStats {
  totalSessions: number;
  memorizedAyahs: number;
  completedSurahs: number;
  lastSurah: number | null;
  dueRevisions: number;
  recitationSessions: number;
  quizAttempts: number;
  badges: string[];
  recentSessions: Array<{ id: string; surahNumber: number; startAyah: number; endAyah: number; status: string }>;
}

type ChartWindow = 'weekly' | 'monthly';

export function DashboardPage({
  onNavigate,
  onOpenMemorize,
}: {
  onNavigate: (route: AppRoute) => void;
  onOpenMemorize?: (surah: number, ayah: number) => void;
}) {
  const { user, profile, authReady, isAdmin, staffRole } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [cloudInput, setCloudInput] = useState<CloudAnalyticsInput | undefined>(undefined);
  const [guestStore, setGuestStore] = useState<GuestStoreState>(() => loadGuestStore());
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [chartWindow, setChartWindow] = useState<ChartWindow>('weekly');
  const [shareOpen, setShareOpen] = useState(false);
  const [shareConsent, setShareConsent] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    const local = loadGuestStore();
    setGuestStore(local);

    if (!user) {
      setCloudInput(undefined);
      const memSum = local.sessions.reduce((acc, s) => acc + s.memorizedCount, 0);
      const surahSet = new Set(local.sessions.filter((s) => s.status === 'memorized').map((s) => s.surahNumber));
      const nowIso = new Date().toISOString();
      const due = local.revisions.filter((r) => r.dueDateIso <= nowIso || r.needsHardReview).length;
      setStats({
        totalSessions: local.sessions.length,
        memorizedAyahs: memSum,
        completedSurahs: surahSet.size,
        lastSurah: local.sessions[0]?.surahNumber ?? null,
        dueRevisions: due,
        recitationSessions: local.recitationSessions.length,
        quizAttempts: 0,
        badges: local.achievements,
        recentSessions: local.sessions.slice(0, 8).map((s) => ({
          id: s.id,
          surahNumber: s.surahNumber,
          startAyah: s.startAyah,
          endAyah: s.endAyah,
          status: s.status,
        })),
      });
      setLoading(false);
      return;
    }

    try {
      const [progSnap, revSnap, recSnap, quizSnap, achSnap, wordsSnap] = await Promise.all([
        getDocs(query(collection(db, 'memorization_progress'), where('ownerId', '==', user.uid), limit(50))),
        getDocs(query(collection(db, 'revision_records'), where('ownerId', '==', user.uid), limit(50))),
        getDocs(query(collection(db, 'recitation_sessions'), where('ownerId', '==', user.uid), limit(25))),
        getDocs(query(collection(db, 'quiz_attempts'), where('ownerId', '==', user.uid), limit(25))),
        getDocs(query(collection(db, 'achievements'), where('ownerId', '==', user.uid), limit(25))),
        getDocs(query(collection(db, 'difficult_words'), where('ownerId', '==', user.uid), limit(100))),
      ]);
      const memSum = progSnap.docs.reduce((acc, d) => acc + Number(d.data().memorizedCount || 0), 0);
      const surahSet = new Set(
        progSnap.docs
          .filter((d) => String(d.data().status) === 'memorized')
          .map((d) => Number(d.data().surahNumber)),
      );
      const nowIso = new Date().toISOString();
      const due = revSnap.docs.filter((d) => {
        const x = d.data();
        return String(x.dueDateIso || '') <= nowIso || Boolean(x.needsHardReview);
      }).length;
      const recent = progSnap.docs.slice(0, 8).map((d) => {
        const x = d.data();
        return {
          id: d.id,
          surahNumber: Number(x.surahNumber),
          startAyah: Number(x.startAyah),
          endAyah: Number(x.endAyah),
          status: String(x.status),
        };
      });
      setCloudInput({
        progressDocs: progSnap.docs.map((d) => {
          const x = d.data();
          return {
            surahNumber: Number(x.surahNumber),
            startAyah: Number(x.startAyah),
            endAyah: Number(x.endAyah),
            status: String(x.status || ''),
            memorizedCount: Number(x.memorizedCount || 0),
            mistakeCount: Number(x.mistakeCount || 0),
            masteryLevel: Number(x.masteryLevel || 0),
          };
        }),
        revisionDocs: revSnap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            surahNumber: Number(x.surahNumber),
            startAyah: Number(x.startAyah),
            endAyah: Number(x.endAyah),
            dueDateIso: String(x.dueDateIso || ''),
            needsHardReview: Boolean(x.needsHardReview),
            qualityScore: Number(x.qualityScore || 0),
          };
        }),
        recitationDocs: recSnap.docs.map((d) => {
          const x = d.data();
          const created = x.createdAt && typeof x.createdAt.toDate === 'function'
            ? x.createdAt.toDate().toISOString()
            : '';
          return {
            id: d.id,
            surahNumber: Number(x.surahNumber),
            startAyah: Number(x.startAyah),
            endAyah: Number(x.endAyah),
            matchRatio: Number(x.matchRatio || 0),
            wordsToReviewCount: Number(x.wordsToReviewCount || 0),
            createdAtIso: created,
          };
        }),
        difficultWordDocs: wordsSnap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            wordText: String(x.wordText || ''),
            surahNumber: Number(x.surahNumber),
            ayahNumber: Number(x.ayahNumber),
            errorCount: Number(x.errorCount || 1),
            resolved: Boolean(x.resolved),
          };
        }),
      });
      setStats({
        totalSessions: progSnap.size,
        memorizedAyahs: memSum,
        completedSurahs: surahSet.size,
        lastSurah: recent[0]?.surahNumber ?? null,
        dueRevisions: due,
        recitationSessions: recSnap.size,
        quizAttempts: quizSnap.size,
        badges: achSnap.docs.map((d) => String(d.data().titleAr)),
        recentSessions: recent,
      });
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        setSyncMsg({ type: 'err', text: 'أنت غير متصل بخادم البيانات حاليًا؛ تم عرض الإحصاءات المحلية المتاحة.' });
        setStats({
          totalSessions: local.sessions.length,
          memorizedAyahs: local.sessions.reduce((acc, s) => acc + s.memorizedCount, 0),
          completedSurahs: 0,
          lastSurah: local.sessions[0]?.surahNumber ?? null,
          dueRevisions: local.revisions.length,
          recitationSessions: local.recitationSessions.length,
          quizAttempts: 0,
          badges: local.achievements,
          recentSessions: local.sessions.slice(0, 8),
        });
      } else {
        handleFirestoreError(error, OperationType.LIST, 'dashboard_queries');
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady) void loadDashboard();
  }, [authReady, loadDashboard]);

  const handleSyncGuest = async () => {
    if (!user) return;
    setSyncing(true);
    setSyncMsg(null);
    try {
      const result = await syncGuestDataToCloud(user);
      setSyncMsg({ type: 'ok', text: result.message });
      await loadDashboard();
    } catch (err) {
      setSyncMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذرت مزامنة بيانات الزائر حاليًا.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const analytics = useMemo(
    () => buildRealAnalyticsSummary(guestStore, new Date(), cloudInput),
    [guestStore, cloudInput],
  );

  const unifiedSnapshot = useMemo(() => {
    const uid = user?.uid ?? null;
    const curriculumProg = loadLocalCurriculumProgress(uid);
    const rewardProfile = loadLocalRewardProfile(uid);
    const courses = buildAllCurriculumCourses();
    const completedCoursesCount = courses.filter(
      (c) => computeCourseCompletion(c.lessons, curriculumProg.completedLessonIds).isCompleted,
    ).length;
    const avgQuizPercent =
      curriculumProg.attempts.length > 0
        ? Math.round(
            curriculumProg.attempts.reduce((sum, a) => sum + a.percent, 0) /
              curriculumProg.attempts.length,
          )
        : 0;
    return buildUnifiedProgressSnapshot({
      memorizedAyahs: stats?.memorizedAyahs ?? 0,
      completedSurahs: stats?.completedSurahs ?? 0,
      dueTodayCount: stats?.dueRevisions ?? 0,
      completedRevisionsCount: cloudInput?.revisionDocs?.length ?? guestStore.revisions.length,
      completedLessonsCount: curriculumProg.completedLessonIds.length,
      avgQuizPercent,
      completedCoursesCount,
      totalAvailableCoursesCount: courses.length,
      currentStageId: 'foundation',
      motivationalPoints: rewardProfile.motivationalPoints,
      unlockedGiftsCount: rewardProfile.claimedGiftIds.length,
    });
  }, [user?.uid, stats, cloudInput, guestStore.revisions.length]);

  if (!authReady) return null;

  const percent = stats ? ((stats.memorizedAyahs / 6236) * 100).toFixed(2) : '0.00';
  const streakDays = computeStreakDays(guestStore.dailyActivity);
  const listeningHours = (guestStore.listeningSeconds / 3600).toFixed(1);
  const totalTrackedMinutes = analytics.totalRecitationMinutes + analytics.totalListeningMinutes;
  const hasPendingLocal = Boolean(user && hasPendingGuestData(guestStore));

  const chartPoints = chartWindow === 'weekly' ? analytics.weeklyPoints : analytics.monthlyPoints;
  const maxBar = Math.max(5, ...chartPoints.map((b) => b.ayahs));
  const chartWidth = 640;
  const chartHeight = 160;
  const barStep = chartWidth / Math.max(1, chartPoints.length);
  const barWidth = Math.max(6, Math.min(34, barStep * 0.62));

  const shareText = buildShareableProgressText({
    memorizedCount: stats?.memorizedAyahs ?? 0,
    streakDays,
    avgAccuracyPct: analytics.avgAccuracyPct,
    totalSessions: (stats?.totalSessions ?? 0) + (stats?.recitationSessions ?? 0),
    totalMinutes: totalTrackedMinutes,
  });

  const handleCopyShare = async () => {
    if (!shareConsent) {
      setShareFeedback('يرجى تأكيد موافقتك أولًا قبل نسخ أو مشاركة ملخص التقدم.');
      return;
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setShareFeedback('تم نسخ ملخص التقدم بدون أي بيانات شخصية.');
    } catch {
      setShareFeedback('تعذر النسخ التلقائي؛ يمكنك تحديد النص أعلاه ونسخه يدويًا.');
    }
  };

  const handleNativeShare = async () => {
    if (!shareConsent) {
      setShareFeedback('يرجى تأكيد موافقتك أولًا قبل المشاركة.');
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'تقرير تقدّم الحفظ — HIFZ by AMIR', text: shareText });
        setShareFeedback('تمت مشاركة الملخص بنجاح.');
      } catch {
        // user cancelled share sheet
      }
    } else {
      await handleCopyShare();
    }
  };

  // Build SVG polyline points for accuracy trend
  const accTrend = analytics.accuracyTrend;
  const accSvgWidth = 640;
  const accSvgHeight = 130;
  const accPolyline = accTrend
    .map((pt, idx) => {
      const x =
        accTrend.length === 1 ? accSvgWidth / 2 : 24 + (idx / (accTrend.length - 1)) * (accSvgWidth - 48);
      const y = accSvgHeight - 20 - (pt.accuracyPct / 100) * (accSvgHeight - 36);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
            {user ? 'لوحة المتعلم الشخصية' : 'لوحة المتعلم · وضع الزائر (محليًا على جهازك)'}
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-bold leading-[1.45] sm:text-4xl">
            أهلًا {user ? profile?.displayName || user.displayName || 'بك' : 'بضيفنا الكريم'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>طباعة / PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShareConsent(false);
              setShareFeedback(null);
              setShareOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#9A6E1B] px-3.5 text-xs font-medium text-[#7A5411] cursor-pointer hover:bg-[#FAF6EC] dark:border-[#E0BC6D] dark:text-[#F0D89C]"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>مشاركة ملخص</span>
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
            >
              إنشاء حساب للمزامنة
            </button>
          )}
          {(isAdmin || staffRole === 'scholar_reviewer' || staffRole === 'researcher') && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[#C5D0E0] px-4 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
            >
              {isAdmin ? 'لوحة الإدارة' : 'بوابة المراجعة الشرعية'}
            </button>
          )}
        </div>
      </div>

      {/* Guest-to-Cloud One-Click Sync Banner */}
      {hasPendingLocal && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#12694D]/30 bg-[#EAF1F8] px-5 py-4 print:hidden dark:border-[#5CC4A0]/40 dark:bg-[#16241F]">
          <div className="text-xs sm:text-sm text-[#0D523C] dark:text-[#B4E4D1]">
            لديك <strong>{guestStore.sessions.length}</strong> جلسة حفظ و<strong>{guestStore.revisions.length}</strong>{' '}
            مراجعة محفوظة محليًا من وضع الزائر بانتظار المزامنة إلى حسابك.
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncGuest()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer disabled:opacity-60 dark:bg-[#1B7D5D]"
          >
            {syncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{syncing ? 'جارٍ المزامنة...' : 'مزامنة بيانات الزائر الآن'}</span>
          </button>
        </div>
      )}

      {syncMsg && (
        <p
          className={`mt-4 rounded-lg border px-4 py-2.5 text-xs print:hidden ${
            syncMsg.type === 'ok'
              ? 'border-[#12694D]/30 bg-[#EAF1F8] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#132540] dark:text-[#A3DCC7]'
              : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
          }`}
        >
          {syncMsg.text}
        </p>
      )}

      {loading || !stats ? (
        <p className="mt-8 text-sm text-[#52667D]">جاري قراءة سجلاتك...</p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'نسبة إنجاز خطة الحفظ', val: `${percent}%` },
              { label: 'إجمالي الآيات المحفوظة', val: formatAyahCount(stats.memorizedAyahs) },
              { label: 'المراجعات المطلوبة الآن', val: String(stats.dueRevisions) },
              { label: 'أيام الاستمرار', val: formatDayCount(streakDays) },
              { label: 'متوسط دقة التسميع', val: analytics.avgAccuracyPct !== null ? `${analytics.avgAccuracyPct}%` : '—' },
              { label: 'إجمالي الأخطاء المؤكدة', val: String(analytics.totalConfirmedMistakes) },
              { label: 'نسبة إتمام المراجعة', val: analytics.reviewCompletionRatePct !== null ? `${analytics.reviewCompletionRatePct}%` : '—' },
              {
                label: 'مقارنة آخر ٧ أيام بالسابقة',
                val: formatSignedAyahDelta(analytics.periodComparison.deltaAyahs),
              },
              { label: 'وقت التسميع والاستماع', val: `${totalTrackedMinutes} د` },
              { label: 'ساعات الاستماع المسجلة', val: `${listeningHours} س` },
              { label: 'الهدف اليومي', val: formatAyahCount(profile?.dailyAyahGoal ?? guestStore.plan.dailyAyahGoal) },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">{k.label}</p>
                <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{k.val}</p>
              </div>
            ))}
          </div>

          {/* Unified 6-Dimension Platform Summary */}
          <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">مسارات المنصة الموحّدة (٦ أبعاد منفصلة)</h2>
                <p className="mt-0.5 text-xs text-[#52667D] dark:text-[#94A9C4]">
                  تُقاس كل مهارة باستقلالية دون خلط حفظ القرآن بنقاط التحفيز. نقاط المكافآت مسجّلة محليًا (
                  <span className="font-mono">client-reported</span>) وليست محصّنة ضد التلاعب ولا ترتبط بالأجر أو
                  الإيمان.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className="min-h-[32px] rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
                >
                  المسارات
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('dhikr')}
                  className="min-h-[32px] rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
                >
                  الأذكار
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('challenges')}
                  className="min-h-[32px] rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
                >
                  التحديات والمجموعات
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="min-h-[32px] rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
                >
                  خطة الحفظ
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('verify-certificate')}
                  className="min-h-[32px] rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469]"
                >
                  الشهادات
                </button>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              <div className="rounded-lg border border-[#E4EAF3] bg-[#FCFBFA] p-3.5 dark:border-[#182942] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">١. حفظ القرآن الكريم</p>
                <p className="mt-1 font-semibold tabular-nums">
                  {formatAyahCount(unifiedSnapshot.quranMemorization.memorizedAyahs)} ·{' '}
                  {unifiedSnapshot.quranMemorization.completedSurahs} سورة متقنة
                </p>
              </div>
              <div className="rounded-lg border border-[#E4EAF3] bg-[#FCFBFA] p-3.5 dark:border-[#182942] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">٢. المراجعة المتباعدة (SM-2)</p>
                <p className="mt-1 font-semibold tabular-nums">
                  مطلوب الآن: {unifiedSnapshot.quranRevision.dueTodayCount} · السجل:{' '}
                  {unifiedSnapshot.quranRevision.completedRevisionsCount}
                </p>
              </div>
              <div className="rounded-lg border border-[#E4EAF3] bg-[#FCFBFA] p-3.5 dark:border-[#182942] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">٣. تقدّم الدروس</p>
                <p className="mt-1 font-semibold tabular-nums">
                  {unifiedSnapshot.lessonProgress.completedLessonsCount} درس مكتمل · متوسط الاختبارات:{' '}
                  {unifiedSnapshot.lessonProgress.avgQuizPercent}%
                </p>
              </div>
              <div className="rounded-lg border border-[#E4EAF3] bg-[#FCFBFA] p-3.5 dark:border-[#182942] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">٤. إتمام المناهج</p>
                <p className="mt-1 font-semibold tabular-nums">
                  {unifiedSnapshot.courseMastery.completedCoursesCount} من{' '}
                  {unifiedSnapshot.courseMastery.totalAvailableCoursesCount} منهج متاح
                </p>
              </div>
              <div className="rounded-lg border border-[#E4EAF3] bg-[#FCFBFA] p-3.5 dark:border-[#182942] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">٥. الجاهزية للمرحلة التالية</p>
                <p className="mt-1 font-semibold">
                  {unifiedSnapshot.stageReadiness.readyForNext
                    ? `جاهز: ${unifiedSnapshot.stageReadiness.nextStage?.titleAr ?? ''}`
                    : 'قيد البناء حسب الإتقان (وليس العمر)'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E4EAF3] bg-[#FCFBFA] p-3.5 dark:border-[#182942] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">٦. النقاط التحفيزية (client-reported)</p>
                <p className="mt-1 font-semibold tabular-nums">
                  {unifiedSnapshot.rewards.motivationalPoints} نقطة · هدايا مختارة:{' '}
                  {unifiedSnapshot.rewards.unlockedGiftsCount}
                </p>
              </div>
            </div>
          </section>

          {/* HIFZ Intelligence, Rescue Plan, 114-Surah Map & Verbatim Quiz */}
          <HifzIntelligencePanel
            store={guestStore}
            cloudInput={cloudInput}
            dueRevisions={stats.dueRevisions}
            onNavigate={onNavigate}
            onOpenMemorize={onOpenMemorize}
          />

          {/* Weekly / Monthly SVG Activity Chart (Zero paid libraries) */}
          <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">
                  {chartWindow === 'weekly' ? 'التقدم خلال آخر ٧ أيام' : 'التقدم خلال آخر ٣٠ يومًا'}
                </h2>
                <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">
                  بيانات حقيقية مسجلة من جلساتك فقط دون أي أرقام تقديرية.
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#DCE3EE] p-1 text-xs print:hidden dark:border-[#1F3350]">
                <button
                  type="button"
                  onClick={() => setChartWindow('weekly')}
                  className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                    chartWindow === 'weekly'
                      ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                      : 'text-[#52667D] dark:text-[#B8C7DB]'
                  }`}
                >
                  أسبوعي (٧ أيام)
                </button>
                <button
                  type="button"
                  onClick={() => setChartWindow('monthly')}
                  className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                    chartWindow === 'monthly'
                      ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                      : 'text-[#52667D] dark:text-[#B8C7DB]'
                  }`}
                >
                  شهري (٣٠ يومًا)
                </button>
              </div>
            </div>

            <div className="mt-5 w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="h-44 w-full min-w-[320px]"
                role="img"
                aria-label={chartWindow === 'weekly' ? 'مخطط النشاط الأسبوعي' : 'مخطط النشاط الشهري'}
              >
                <line x1="0" y1="128" x2={chartWidth} y2="128" stroke="#DCE3EE" strokeWidth="1" />
                {chartPoints.map((pt, idx) => {
                  const barH = pt.ayahs > 0 ? Math.max(8, Math.round((pt.ayahs / maxBar) * 102)) : 3;
                  const x = idx * barStep + (barStep - barWidth) / 2;
                  const y = 128 - barH;
                  const showLabel = chartWindow === 'weekly' || idx % 5 === 0 || idx === chartPoints.length - 1;
                  return (
                    <g key={pt.isoDate}>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={barH}
                        rx="3"
                        className={pt.ayahs > 0 ? 'fill-[#12694D] dark:fill-[#5CC4A0]' : 'fill-[#DCE3EE] dark:fill-[#1F3350]'}
                      >
                        <title>{`${pt.labelAr}: ${pt.ayahs} آيات`}</title>
                      </rect>
                      {chartWindow === 'weekly' && pt.ayahs > 0 && (
                        <text
                          x={x + barWidth / 2}
                          y={y - 5}
                          textAnchor="middle"
                          fontSize="11"
                          className="fill-[#3E5168] dark:fill-[#C5D3E4]"
                        >
                          {pt.ayahs}
                        </text>
                      )}
                      {showLabel && (
                        <text
                          x={x + barWidth / 2}
                          y="148"
                          textAnchor="middle"
                          fontSize="10"
                          className="fill-[#5A6E85] dark:fill-[#8398B5]"
                        >
                          {pt.labelAr}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Accuracy % Trend SVG Line Chart */}
          <section className="mt-6 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">مسار دقة التسميع (%)</h2>
              <span className="text-xs text-[#52667D] dark:text-[#94A9C4]">
                آخر {accTrend.length} جلسة تسميع محفوظة
              </span>
            </div>
            {accTrend.length === 0 ? (
              <p className="mt-4 text-sm text-[#52667D] dark:text-[#94A9C4]">
                لا توجد جلسات تسميع محفوظة بعد. أكمل جلسة في قسم التسميع الذكي ليظهر مسار الدقة الحقيقي هنا.
              </p>
            ) : (
              <div className="mt-4 w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${accSvgWidth} ${accSvgHeight}`}
                  className="h-36 w-full min-w-[320px]"
                  role="img"
                  aria-label="مسار دقة التسميع"
                >
                  {[0, 50, 100].map((val) => {
                    const y = accSvgHeight - 20 - (val / 100) * (accSvgHeight - 36);
                    return (
                      <g key={val}>
                        <line x1="20" y1={y} x2={accSvgWidth - 20} y2={y} stroke="#E4EAF3" strokeDasharray="3 3" />
                        <text x="16" y={y + 4} fontSize="9" textAnchor="end" className="fill-[#5A6E85]">
                          {val}%
                        </text>
                      </g>
                    );
                  })}
                  {accTrend.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#9A6E1B"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={accPolyline}
                    />
                  )}
                  {accTrend.map((pt, idx) => {
                    const x =
                      accTrend.length === 1
                        ? accSvgWidth / 2
                        : 24 + (idx / (accTrend.length - 1)) * (accSvgWidth - 48);
                    const y = accSvgHeight - 20 - (pt.accuracyPct / 100) * (accSvgHeight - 36);
                    return (
                      <g key={pt.id}>
                        <circle cx={x} cy={y} r="4.5" className="fill-[#12694D] dark:fill-[#5CC4A0]">
                          <title>{`${pt.labelAr}: ${pt.accuracyPct}%`}</title>
                        </circle>
                        <text
                          x={x}
                          y={accSvgHeight - 4}
                          fontSize="9"
                          textAnchor="middle"
                          className="fill-[#5A6E85] dark:fill-[#8398B5]"
                        >
                          {pt.labelAr}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </section>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            {/* Most-Mistaken Words */}
            <section className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <h2 className="text-base font-semibold">أكثر الكلمات والآيات حاجةً للمراجعة</h2>
              {analytics.topMistakenWords.length === 0 ? (
                <p className="mt-3 text-sm text-[#52667D]">لا توجد كلمات صعبة مسجلة حتى الآن.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#DCE3EE] text-sm dark:divide-[#1F3350]">
                  {analytics.topMistakenWords.map((w) => (
                    <li key={w.id} className="flex items-center justify-between py-2.5 gap-3">
                      <span>
                        <strong className="font-editorial text-lg">{w.wordText}</strong>{' '}
                        <span className="text-xs text-[#5A6E85] tabular-nums">
                          (سورة {w.surahNumber} · آية {w.ayahNumber})
                        </span>
                      </span>
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          w.resolved ? 'text-[#12694D] dark:text-[#7FD6B8]' : 'text-red-700 dark:text-red-300'
                        }`}
                      >
                        {w.resolved ? 'مثبّتة ✓' : `${w.errorCount} أخطاء`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Session History Drill-Down */}
            <section className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <h2 className="text-base font-semibold">سجل الجلسات التفصيلي</h2>
              {analytics.recentSessions.length === 0 && stats.recentSessions.length === 0 ? (
                <p className="mt-3 text-sm text-[#52667D]">لم تُسجّل جلسات بعد. ابدأ الآن من قسم الحفظ أو التسميع.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#DCE3EE] text-sm dark:divide-[#1F3350]">
                  {(analytics.recentSessions.length > 0
                    ? analytics.recentSessions
                      : stats.recentSessions.map((s) => ({
                          id: s.id,
                          kind: 'memorize' as const,
                          surahNumber: s.surahNumber,
                          startAyah: s.startAyah,
                          endAyah: s.endAyah,
                          createdAtIso: '',
                          detailAr: s.status === 'memorized' ? 'متقن' : s.status === 'learning' ? 'قيد الحفظ' : 'مراجعة',
                          durationSec: undefined as number | undefined,
                        }))
                  ).map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-medium tabular-nums">
                          سورة {s.surahNumber} · الآيات {s.startAyah}–{s.endAyah}
                        </p>
                        <p className="text-[11px] text-[#5A6E85] dark:text-[#8398B5]">
                          {s.detailAr}
                          {s.durationSec ? ` · ${Math.max(1, Math.round(s.durationSec / 60))} د` : ''}
                        </p>
                      </div>
                      {s.createdAtIso && (
                        <span className="text-[11px] text-[#52667D] tabular-nums">
                          {new Date(s.createdAtIso).toLocaleDateString('ar-EG')}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Dedicated "آيات تحتاج مراجعة" + Weakest Surahs + Most Improved */}
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <section className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <h2 className="text-base font-semibold">آيات تحتاج مراجعة</h2>
              {analytics.ayahsNeedingReview.length === 0 ? (
                <p className="mt-3 text-xs text-[#52667D] dark:text-[#94A9C4]">
                  لا توجد آيات متأخرة أو حرجة حاليًا. واصل المراجعة بهدوء!
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#DCE3EE] text-xs dark:divide-[#1F3350]">
                  {analytics.ayahsNeedingReview.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                      <span className="font-medium tabular-nums">
                        سورة {item.surahNumber} · {item.startAyah}–{item.endAyah}
                      </span>
                      <span className="text-[#9A6E1B] dark:text-[#F0D89C]">{item.reasonAr}</span>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => onNavigate('review')}
                className="mt-4 inline-flex min-h-[34px] items-center rounded-lg border border-[#12694D] px-3 text-xs font-medium text-[#12694D] cursor-pointer print:hidden dark:border-[#5CC4A0] dark:text-[#7FD6B8]"
              >
                فتح خطة المراجعة
              </button>
            </section>

            <section className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <h2 className="text-base font-semibold">السور الأكثر حاجةً للتثبيت</h2>
              {analytics.weakestSurahs.length === 0 ? (
                <p className="mt-3 text-xs text-[#52667D] dark:text-[#94A9C4]">
                  لم تُسجّل نقاط ضعف متكررة في السور حتى الآن.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#DCE3EE] text-xs dark:divide-[#1F3350]">
                  {analytics.weakestSurahs.map((s) => (
                    <li key={s.surahNumber} className="flex items-center justify-between gap-2 py-2.5 tabular-nums">
                      <span className="font-medium">سورة رقم {s.surahNumber}</span>
                      <span className="text-red-700 dark:text-red-300">
                        {s.unresolvedErrors} خطأ · {s.hardReviewCount} مراجعة صعبة
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <h2 className="text-base font-semibold">النطاقات الأكثر تحسّنًا وإتقانًا</h2>
              {analytics.mostImprovedRanges.length === 0 ? (
                <p className="mt-3 text-xs text-[#52667D] dark:text-[#94A9C4]">
                  ستظهر هنا النطاقات التي تحقّق مراجعات نظيفة متتالية.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#DCE3EE] text-xs dark:divide-[#1F3350]">
                  {analytics.mostImprovedRanges.map((r, i) => (
                    <li key={`${r.surahNumber}-${r.startAyah}-${i}`} className="flex items-center justify-between gap-2 py-2.5">
                      <span className="font-medium tabular-nums">
                        سورة {r.surahNumber} · {r.startAyah}–{r.endAyah}
                      </span>
                      <span className="text-[#12694D] dark:text-[#7FD6B8]">{r.labelAr}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="mt-6 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <h2 className="text-base font-semibold">ملخص النشاط والشارات</h2>
            <p className="mt-2 text-sm text-[#3E5168] tabular-nums dark:text-[#B8C7DB]">
              جلسات التسميع: {stats.recitationSessions} · وقت التسميع: {analytics.totalRecitationMinutes} د ·
              اختبارات التجويد: {stats.quizAttempts} · آخر سورة: {stats.lastSurah ? `رقم ${stats.lastSurah}` : 'لا يوجد'}
            </p>
            <div className="mt-4 border-t border-[#DCE3EE] pt-4 dark:border-[#1F3350]">
              <h3 className="text-xs font-medium text-[#52667D]">الإنجازات والشارات</h3>
              {stats.badges.length === 0 ? (
                <p className="mt-2 text-xs text-[#5A6E85]">ستظهر شاراتك هنا عند إتمام أول جلسة حفظ.</p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-3 text-sm text-[#12694D] dark:text-[#7FD6B8]">
                  {stats.badges.map((b) => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}

      {/* Consent-Based Shareable Summary Modal */}
      {shareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="مشاركة ملخص التقدم"
          onClick={() => setShareOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden backdrop-blur-[2px]"
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#DFD9CB] bg-white p-5 shadow-2xl dark:border-[#2C3A34] dark:bg-[#141A18]"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-editorial text-2xl font-bold leading-[1.4]">مشاركة ملخص التقدم</h2>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="إغلاق"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE3EE] cursor-pointer dark:border-[#2B4469]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#52667D] dark:text-[#94A9C4]">
              لا يتضمن الملخص أي بريد إلكتروني أو معرّف حساب أو بيانات شخصية.
            </p>
            <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-[#E4EAF3] bg-[#F0F4FA] p-3.5 font-sans text-xs leading-6 text-[#0D1B2E] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#F1F5FA]">
              {shareText}
            </pre>
            <label className="mt-3 flex items-start gap-2 text-xs text-[#3E5168] cursor-pointer dark:text-[#B8C7DB]">
              <input
                type="checkbox"
                checked={shareConsent}
                onChange={(e) => setShareConsent(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#12694D]"
              />
              <span>أوافق على مشاركة أو نسخ هذا الملخص العام لإنجازي.</span>
            </label>
            {shareFeedback && (
              <p role="status" className="mt-2.5 text-xs text-[#12694D] dark:text-[#7FD6B8]">
                {shareFeedback}
              </p>
            )}
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCopyShare()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3.5 text-xs font-medium cursor-pointer dark:border-[#2B4469]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>نسخ النص</span>
              </button>
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مشاركة</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
