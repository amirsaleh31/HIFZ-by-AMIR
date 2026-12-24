import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { CloudUpload, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { formatAyahCount, formatDayCount } from '../lib/arabic-format';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError, isOfflineOrUnavailableError } from '../lib/firestore-errors';
import {
  computeStreakDays,
  hasPendingGuestData,
  loadGuestStore,
  syncGuestDataToCloud,
  type GuestStoreState,
} from '../lib/guest-store';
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

const WEEKDAY_LABELS = ['أح', 'إث', 'ثل', 'أر', 'خم', 'جم', 'سب'];

export function DashboardPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user, profile, authReady, isAdmin } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [guestStore, setGuestStore] = useState<GuestStoreState>(() => loadGuestStore());
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    const local = loadGuestStore();
    setGuestStore(local);

    if (!user) {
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
      const [progSnap, revSnap, recSnap, quizSnap, achSnap] = await Promise.all([
        getDocs(query(collection(db, 'memorization_progress'), where('ownerId', '==', user.uid), limit(50))),
        getDocs(query(collection(db, 'revision_records'), where('ownerId', '==', user.uid), limit(50))),
        getDocs(query(collection(db, 'recitation_sessions'), where('ownerId', '==', user.uid), limit(25))),
        getDocs(query(collection(db, 'quiz_attempts'), where('ownerId', '==', user.uid), limit(25))),
        getDocs(query(collection(db, 'achievements'), where('ownerId', '==', user.uid), limit(25))),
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

  if (!authReady) return null;

  const percent = stats ? ((stats.memorizedAyahs / 6236) * 100).toFixed(2) : '0.00';
  const streakDays = computeStreakDays(guestStore.dailyActivity);
  const listeningHours = (guestStore.listeningSeconds / 3600).toFixed(1);
  const hasPendingLocal = Boolean(user && hasPendingGuestData(guestStore));

  // Build 7-day activity chart bars
  const weeklyBars = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const value = guestStore.dailyActivity[key] || 0;
    return { key, label: WEEKDAY_LABELS[d.getDay()], value };
  });
  const maxBar = Math.max(5, ...weeklyBars.map((b) => b.value));

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
            {user ? 'لوحة المتعلم الشخصية' : 'لوحة المتعلم · وضع الزائر (محليًا على جهازك)'}
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-bold sm:text-4xl">
            أهلًا {user ? profile?.displayName || user.displayName || 'بك' : 'بضيفنا الكريم'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {!user && (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
            >
              إنشاء حساب للمزامنة
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[#D4CFC3] px-4 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36]"
            >
              لوحة الإدارة
            </button>
          )}
        </div>
      </div>

      {/* Guest-to-Cloud One-Click Sync Banner */}
      {hasPendingLocal && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1B5E4A]/30 bg-[#EEF4F1] px-5 py-4 dark:border-[#4DA88A]/40 dark:bg-[#16241F]">
          <div className="text-xs sm:text-sm text-[#144838] dark:text-[#B4E4D1]">
            لديك <strong>{guestStore.sessions.length}</strong> جلسة حفظ و<strong>{guestStore.revisions.length}</strong>{' '}
            مراجعة محفوظة محليًا من وضع الزائر بانتظار المزامنة إلى حسابك.
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncGuest()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer disabled:opacity-60 dark:bg-[#2F7D63]"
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
          className={`mt-4 rounded-lg border px-4 py-2.5 text-xs ${
            syncMsg.type === 'ok'
              ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]'
              : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
          }`}
        >
          {syncMsg.text}
        </p>
      )}

      {loading || !stats ? (
        <p className="mt-8 text-sm text-[#5A635E]">جاري قراءة سجلاتك...</p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'نسبة إنجاز خطة الحفظ', val: `${percent}%` },
              { label: 'إجمالي الآيات المحفوظة', val: formatAyahCount(stats.memorizedAyahs) },
              { label: 'المراجعات المطلوبة الآن', val: String(stats.dueRevisions) },
              { label: 'أيام الاستمرار', val: formatDayCount(streakDays) },
              { label: 'السور التي أُتقنت منها نطاقات', val: String(stats.completedSurahs) },
              { label: 'الهدف اليومي', val: formatAyahCount(profile?.dailyAyahGoal ?? guestStore.plan.dailyAyahGoal) },
              { label: 'ساعات الاستماع المسجلة', val: `${listeningHours} س` },
              { label: 'اختبارات التجويد', val: String(stats.quizAttempts) },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
                <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">{k.label}</p>
                <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{k.val}</p>
              </div>
            ))}
          </div>

          {/* Weekly Progress Bar Chart */}
          <section className="mt-8 rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">التقدم خلال آخر ٧ أيام</h2>
              <span className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">إجمالي الآيات المتدرب عليها يوميًا</span>
            </div>
            <div className="mt-6 grid grid-cols-7 gap-2 items-end h-36">
              {weeklyBars.map((bar) => {
                const heightPct = bar.value > 0 ? Math.max(12, Math.round((bar.value / maxBar) * 100)) : 4;
                return (
                  <div key={bar.key} className="flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[11px] font-medium text-[#5A635E] tabular-nums dark:text-[#9BA8A1]">
                      {bar.value}
                    </span>
                    <div
                      className={`w-full max-w-[38px] rounded-t-md transition-all ${
                        bar.value > 0
                          ? 'bg-[#1B5E4A] dark:bg-[#4DA88A]'
                          : 'bg-[#E5E2DA] dark:bg-[#28332F]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">{bar.label}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
              <h2 className="text-base font-semibold">آخر جلسات الحفظ</h2>
              {stats.recentSessions.length === 0 ? (
                <p className="mt-3 text-sm text-[#5A635E]">لم تُسجّل جلسات بعد. ابدأ الآن من قسم الحفظ.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#E5E2DA] text-sm dark:divide-[#28332F]">
                  {stats.recentSessions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between py-2.5 tabular-nums">
                      <span>
                        سورة {s.surahNumber} · الآيات {s.startAyah}–{s.endAyah}
                      </span>
                      <span className="text-xs text-[#5A635E]">
                        {s.status === 'memorized' ? 'متقن' : s.status === 'learning' ? 'قيد الحفظ' : 'مراجعة'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
              <h2 className="text-base font-semibold">ملخص النشاط والشارات</h2>
              <p className="mt-3 text-sm text-[#4C5550] tabular-nums dark:text-[#A3B0A9]">
                جلسات التسميع: {stats.recitationSessions} · اختبارات التجويد: {stats.quizAttempts} · آخر سورة:{' '}
                {stats.lastSurah ? `رقم ${stats.lastSurah}` : 'لا يوجد'}
              </p>
              <div className="mt-4 border-t border-[#E5E2DA] pt-4 dark:border-[#28332F]">
                <h3 className="text-xs font-medium text-[#5A635E]">الإنجازات والشارات</h3>
                {stats.badges.length === 0 ? (
                  <p className="mt-2 text-xs text-[#6B746F]">ستظهر شاراتك هنا عند إتمام أول جلسة حفظ.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm text-[#1B5E4A] dark:text-[#7ED3B6]">
                    {stats.badges.map((b) => (
                      <li key={b}>• {b}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
