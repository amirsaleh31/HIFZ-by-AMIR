import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';
import type { AppRoute } from '../types/navigation';

interface DashboardStats {
  totalSessions: number;
  memorizedAyahs: number;
  lastSurah: number | null;
  dueRevisions: number;
  recitationSessions: number;
  quizAttempts: number;
  badges: string[];
  recentSessions: Array<{ id: string; surahNumber: number; startAyah: number; endAyah: number; status: string }>;
}

export function DashboardPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user, profile, authReady, isAdmin } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const [progSnap, revSnap, recSnap, quizSnap, achSnap] = await Promise.all([
          getDocs(query(collection(db, 'memorization_progress'), where('ownerId', '==', user.uid), limit(50))),
          getDocs(query(collection(db, 'revision_records'), where('ownerId', '==', user.uid), limit(50))),
          getDocs(query(collection(db, 'recitation_sessions'), where('ownerId', '==', user.uid), limit(25))),
          getDocs(query(collection(db, 'quiz_attempts'), where('ownerId', '==', user.uid), limit(25))),
          getDocs(query(collection(db, 'achievements'), where('ownerId', '==', user.uid), limit(25))),
        ]);
        const memSum = progSnap.docs.reduce((acc, d) => acc + Number(d.data().memorizedCount || 0), 0);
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
          lastSurah: recent[0]?.surahNumber ?? null,
          dueRevisions: due,
          recitationSessions: recSnap.size,
          quizAttempts: quizSnap.size,
          badges: achSnap.docs.map((d) => String(d.data().titleAr)),
          recentSessions: recent,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'dashboard_queries');
      } finally {
        setLoading(false);
      }
    })();
  }, [authReady, user]);

  if (!authReady) return null;

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-editorial text-3xl font-bold">لوحة التقدم الشخصية</h1>
        <p className="mt-3 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
          سجّل الدخول لعرض إحصائياتك الحقيقية وسجل الحفظ والمراجعات المستحقة.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="mt-6 inline-flex min-h-[42px] items-center rounded-lg bg-[#1B5E4A] px-6 text-sm font-medium text-white cursor-pointer"
        >
          تسجيل الدخول
        </button>
      </div>
    );
  }

  const percent = stats ? ((stats.memorizedAyahs / 6236) * 100).toFixed(2) : '0.00';

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">لوحة المتعلم · بيانات حقيقية من Firestore</p>
          <h1 className="mt-1 font-editorial text-3xl font-bold sm:text-4xl">
            أهلًا {profile?.displayName || user.displayName || 'بك'}
          </h1>
        </div>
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

      {loading || !stats ? (
        <p className="mt-8 text-sm text-[#5A635E]">جاري قراءة سجلاتك...</p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'نسبة التقدم الكلية', val: `${percent}%` },
              { label: 'الآيات المسجلة كمحفوظة', val: String(stats.memorizedAyahs) },
              { label: 'المراجعات المستحقة الآن', val: String(stats.dueRevisions) },
              { label: 'الهدف اليومي', val: `${profile?.dailyAyahGoal ?? 5} آيات` },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
                <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">{k.label}</p>
                <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
              <h2 className="text-base font-semibold">آخر جلسات الحفظ</h2>
              {stats.recentSessions.length === 0 ? (
                <p className="mt-3 text-sm text-[#5A635E]">لم تُسجّل جلسات بعد.</p>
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
                <h3 className="text-xs font-medium text-[#5A635E]">الشارات المفتوحة فعليًا</h3>
                {stats.badges.length === 0 ? (
                  <p className="mt-2 text-xs text-[#6B746F]">ستظهر شاراتك هنا عند إتمام أول جلسة حفظ موثقة.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm text-[#1B5E4A] dark:text-[#4DA88A]">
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
