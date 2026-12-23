import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Eye, EyeOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';
import { loadVerifiedQuran, type VerifiedQuranState } from '../lib/quran-loader';
import { computeNextRevision } from '../lib/spaced-repetition';
import type { AppRoute } from '../types/navigation';

interface RevisionItem {
  id: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  intervalDays: number;
  easeFactor: number;
  qualityScore: number;
  dueDateIso: string;
  needsHardReview: boolean;
}

export function ReviewPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user, authReady } = useAuth();
  const [quran, setQuran] = useState<VerifiedQuranState | null>(null);
  const [items, setItems] = useState<RevisionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRevisions = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const q = query(
        collection(db, 'revision_records'),
        where('ownerId', '==', user.uid),
        limit(50),
      );
      const snap = await getDocs(q);
      const rows: RevisionItem[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          surahNumber: Number(x.surahNumber),
          startAyah: Number(x.startAyah),
          endAyah: Number(x.endAyah),
          intervalDays: Number(x.intervalDays || 1),
          easeFactor: Number(x.easeFactor || 2.5),
          qualityScore: Number(x.qualityScore || 0),
          dueDateIso: String(x.dueDateIso || new Date().toISOString()),
          needsHardReview: Boolean(x.needsHardReview),
        };
      });
      rows.sort((a, b) => a.dueDateIso.localeCompare(b.dueDateIso));
      setItems(rows);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'revision_records');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadVerifiedQuran().then(setQuran).catch(() => {});
  }, []);

  useEffect(() => {
    if (authReady) void loadRevisions();
  }, [authReady, loadRevisions]);

  const handleGrade = async (item: RevisionItem, quality: number) => {
    if (!user || !user.emailVerified) return;
    setBusyId(item.id);
    const next = computeNextRevision(item.intervalDays, item.easeFactor, quality);
    try {
      await updateDoc(doc(db, 'revision_records', item.id), {
        startAyah: item.startAyah,
        endAyah: item.endAyah,
        intervalDays: next.intervalDays,
        easeFactor: next.easeFactor,
        qualityScore: quality,
        dueDateIso: next.dueDateIso,
        needsHardReview: next.needsHardReview,
        updatedAt: serverTimestamp(),
      });
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                intervalDays: next.intervalDays,
                easeFactor: next.easeFactor,
                qualityScore: quality,
                dueDateIso: next.dueDateIso,
                needsHardReview: next.needsHardReview,
              }
            : row,
        ),
      );
      setRevealed((r) => ({ ...r, [item.id]: false }));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `revision_records/${item.id}`);
    } finally {
      setBusyId(null);
    }
  };

  if (!authReady) return null;

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-editorial text-3xl font-bold">نظام المراجعة المتباعدة</h1>
        <p className="mt-3 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
          سجّل الدخول لعرض المراجعات المستحقة اليوم وجدولة الآيات الصعبة المرتبطة بحسابك على الموقع وتطبيق Android.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="mt-6 inline-flex min-h-[42px] items-center rounded-lg bg-[#1B5E4A] px-6 text-sm font-medium text-white cursor-pointer hover:bg-[#144838]"
        >
          تسجيل الدخول
        </button>
      </div>
    );
  }

  const nowIso = new Date().toISOString();
  const dueItems = items.filter((i) => i.dueDateIso <= nowIso || i.needsHardReview);
  const upcomingItems = items.filter((i) => i.dueDateIso > nowIso && !i.needsHardReview);

  const renderCard = (item: RevisionItem) => {
    const surah = quran?.bundle.surahs.find((s) => s.number === item.surahNumber);
    const verses = surah?.ayahs.filter((a) => a.number >= item.startAyah && a.number <= item.endAyah) ?? [];
    const isShown = Boolean(revealed[item.id]);

    return (
      <article
        key={item.id}
        className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-editorial text-xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              {surah ? surah.name : `سورة رقم ${item.surahNumber}`} · الآيات {item.startAyah}–{item.endAyah}
            </h3>
            <p className="mt-1 text-xs text-[#6B746F] tabular-nums dark:text-[#86948C]">
              الفاصل الحالي: {item.intervalDays} يوم · الموعد: {new Date(item.dueDateIso).toLocaleDateString('ar-EG')}
              {item.needsHardReview ? ' · تحتاج مراجعة مكثفة' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRevealed((p) => ({ ...p, [item.id]: !p[item.id] }))}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36]"
          >
            {isShown ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{isShown ? 'إخفاء الآيات' : 'إظهار للتحقق'}</span>
          </button>
        </div>

        {isShown && verses.length > 0 && (
          <div className="mt-4 rounded-lg bg-[#F7F6F2] p-5 dark:bg-[#111614]">
            {verses.map((v) => (
              <p key={v.number} className="font-editorial text-xl leading-[2.1] dark:text-[#EDF1EE]">
                {v.text} <span className="font-sans text-sm text-[#9C7A3C] tabular-nums">﴿{v.number}﴾</span>
              </p>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { q: 1, label: 'أخطأت فيها (إعادة غدًا)' },
            { q: 3, label: 'بصعوبة' },
            { q: 4, label: 'جيد' },
            { q: 5, label: 'متقن جدًا' },
          ].map((btn) => (
            <button
              key={btn.q}
              type="button"
              disabled={busyId === item.id}
              onClick={() => handleGrade(item, btn.q)}
              className="min-h-[36px] rounded-lg border border-[#D4CFC3] px-3 text-xs font-medium cursor-pointer hover:border-[#1B5E4A] hover:text-[#1B5E4A] disabled:opacity-60 dark:border-[#2E3B36] dark:hover:border-[#4DA88A] dark:hover:text-[#4DA88A]"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-editorial text-3xl font-bold sm:text-4xl">المراجعة المتباعدة وتثبيت المحفوظ</h1>
      <p className="mt-2 text-sm text-[#5A635E] dark:text-[#9BA8A1]">
        تُعاد الآيات التي تواجه فيها صعوبة تلقائيًا إلى قائمة المراجعة القريبة.
      </p>

      {loading ? (
        <p className="mt-8 text-sm text-[#5A635E]">جاري تحميل جدول المراجعات...</p>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#E5E2DA] bg-white p-8 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-sm text-[#4C5550] dark:text-[#A3B0A9]">
            لا توجد مراجعات مسجلة بعد. ابدأ بتسجيل جلسة من قسم الحفظ لتظهر هنا تلقائيًا.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('memorize')}
            className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer"
          >
            الانتقال إلى قسم الحفظ
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          <section>
            <h2 className="text-base font-semibold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">
              مستحقة أو تحتاج تثبيت ({dueItems.length})
            </h2>
            <div className="mt-4 space-y-4">
              {dueItems.length ? dueItems.map(renderCard) : <p className="text-sm text-[#5A635E]">لا توجد مراجعات عاجلة الآن.</p>}
            </div>
          </section>

          <section>
            <h2 className="text-base font-semibold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">
              مجدولة لاحقًا ({upcomingItems.length})
            </h2>
            <div className="mt-4 space-y-4">
              {upcomingItems.length ? upcomingItems.map(renderCard) : <p className="text-sm text-[#5A635E]">لا توجد مراجعات مجدولة لاحقًا.</p>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
