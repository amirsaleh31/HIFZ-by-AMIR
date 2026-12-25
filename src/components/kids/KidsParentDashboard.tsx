import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Award, Clock, Lock, Plus, ShieldCheck, Trash2, Unlock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AQIDAH_LESSONS } from '../../data/kidsAqidahAndWorship';
import { ADHKAR_ITEMS, MANNERS_LESSONS } from '../../data/kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from '../../data/kidsProphetsAndSeerah';
import { db } from '../../lib/firebase';
import { handleFirestoreError, isOfflineOrUnavailableError, OperationType } from '../../lib/firestore-errors';
import { loadGuestStore } from '../../lib/guest-store';
import {
  analyzeQuizPerformance,
  getTotalCompletedCount,
  getWeeklyTotalMinutes,
  hashParentPin,
  verifyParentPin,
} from '../../lib/kids-progress';
import { AGE_GROUPS, type KidsAgeGroup, type KidsLocalProgress } from '../../types/kids';
import type { AppRoute } from '../../types/navigation';

interface FamilyChild {
  id: string;
  childNickname: string;
  dailySmallGoal: number;
  memorizedAyahs: number;
  badgesCount: number;
}

interface KidsParentDashboardProps {
  progress: KidsLocalProgress;
  onUpdateSettings: (patch: Partial<Pick<KidsLocalProgress, 'ageGroup' | 'dailyGoalMinutes' | 'preferredTime' | 'parentPinHash'>>) => void;
  onOpenCertificate: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function KidsParentDashboard({
  progress,
  onUpdateSettings,
  onOpenCertificate,
  onNavigate,
}: KidsParentDashboardProps) {
  const { user, authReady } = useAuth();
  const [unlocked, setUnlocked] = useState(!progress.parentPinHash);
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);

  // Preserved Firestore family_accounts state
  const [children, setChildren] = useState<FamilyChild[]>([]);
  const [nickname, setNickname] = useState('');
  const [goal, setGoal] = useState(2);
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadChildren = useCallback(async () => {
    if (!user) {
      setChildren([]);
      return;
    }
    try {
      const q = query(collection(db, 'family_accounts'), where('parentUid', '==', user.uid), limit(20));
      const snap = await getDocs(q);
      setChildren(
        snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            childNickname: String(x.childNickname || 'طفل'),
            dailySmallGoal: Number(x.dailySmallGoal || 2),
            memorizedAyahs: Number(x.memorizedAyahs || 0),
            badgesCount: Number(x.badgesCount || 0),
          };
        }),
      );
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        setMsg('أنت غير متصل بخادم قاعدة البيانات حاليًا؛ يمكنك متابعة استخدام لوحة التقدم المحلية.');
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'family_accounts');
    }
  }, [user]);

  useEffect(() => {
    if (authReady && unlocked) void loadChildren();
  }, [authReady, unlocked, loadChildren]);

  const handleUnlockPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      setPinMsg('يرجى إدخال رمز مكون من ٤ أرقام فقط.');
      return;
    }
    const ok = await verifyParentPin(pinInput, progress.parentPinHash);
    if (ok) {
      setUnlocked(true);
      setPinInput('');
      setPinMsg(null);
    } else {
      setPinMsg('رمز ولي الأمر غير صحيح، يرجى المحاولة مرة أخرى.');
    }
  };

  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setPinMsg('يجب أن يتكون الرمز من ٤ أرقام (مثال: 2026).');
      return;
    }
    const hashed = await hashParentPin(newPin);
    onUpdateSettings({ parentPinHash: hashed });
    setNewPin('');
    setUnlocked(true);
    setPinMsg('تم حفظ رمز ولي الأمر مشفّرًا (SHA-256) محليًا دون تخزينه كنص واضح.');
  };

  const handleRemovePin = () => {
    onUpdateSettings({ parentPinHash: null });
    setUnlocked(true);
    setPinMsg('تم إلغاء قفل رمز ولي الأمر لهذا الجهاز.');
  };

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      setMsg('يجب تسجيل الدخول وتوثيق البريد الإلكتروني لإضافة ملف طفل بإشراف ولي الأمر.');
      return;
    }
    if (!consent) {
      setMsg('يجب تأكيد موافقة ولي الأمر والخصوصية المشددة أولًا.');
      return;
    }
    try {
      await addDoc(collection(db, 'family_accounts'), {
        parentUid: user.uid,
        childNickname: nickname.trim().slice(0, 60),
        dailySmallGoal: Math.max(1, Math.min(30, goal)),
        parentalConsentConfirmed: true,
        privacyRestricted: true,
        memorizedAyahs: 0,
        badgesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNickname('');
      setConsent(false);
      setMsg('تمت إضافة ملف الطفل بإعدادات خصوصية مشددة دون جمع أي بيانات شخصية غير ضرورية.');
      await loadChildren();
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        setMsg('تعذر الحفظ الآن لأن الاتصال بقاعدة البيانات غير متاح.');
        return;
      }
      handleFirestoreError(error, OperationType.CREATE, 'family_accounts');
    }
  };

  const handleLogSmallWin = async (c: FamilyChild) => {
    if (!user || !user.emailVerified) return;
    const nextAyahs = Math.min(6236, c.memorizedAyahs + c.dailySmallGoal);
    const nextBadges = Math.min(500, Math.floor(nextAyahs / 5));
    try {
      await updateDoc(doc(db, 'family_accounts', c.id), {
        childNickname: c.childNickname,
        dailySmallGoal: c.dailySmallGoal,
        memorizedAyahs: nextAyahs,
        badgesCount: nextBadges,
        updatedAt: serverTimestamp(),
      });
      await loadChildren();
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        setMsg('تعذر تحديث السجل حاليًا لعدم توفر الاتصال.');
        return;
      }
      handleFirestoreError(error, OperationType.UPDATE, `family_accounts/${c.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'family_accounts', id));
      await loadChildren();
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        setMsg('تعذر الحذف حاليًا لعدم توفر الاتصال.');
        return;
      }
      handleFirestoreError(error, OperationType.DELETE, `family_accounts/${id}`);
    }
  };

  const perf = analyzeQuizPerformance(progress.quizAttempts);
  const totalCompleted = getTotalCompletedCount(progress);
  const weeklyMinutes = getWeeklyTotalMinutes(progress);
  const guestSnapshot = loadGuestStore();
  const localMemorizedAyahs = guestSnapshot.sessions.reduce((acc, s) => acc + s.memorizedCount, 0);
  const cloudMemorizedAyahs = children.reduce((acc, c) => acc + c.memorizedAyahs, 0);
  const activeDifficultWords = guestSnapshot.difficultWords.filter((w) => !w.resolved).slice(0, 6);

  const reviewSummary = [
    {
      label: 'العقيدة الإسلامية',
      total: AQIDAH_LESSONS.length,
      pending: AQIDAH_LESSONS.filter((x) => x.reviewStatus === 'pending_review').length,
    },
    {
      label: 'الآداب والأخلاق',
      total: MANNERS_LESSONS.length,
      pending: MANNERS_LESSONS.filter((x) => x.reviewStatus === 'pending_review').length,
    },
    {
      label: 'قصص الأنبياء',
      total: PROPHETS_STORIES.length,
      pending: PROPHETS_STORIES.filter((x) => x.reviewStatus === 'pending_review').length,
    },
    {
      label: 'السيرة النبوية للأطفال',
      total: KIDS_SEERAH_STAGES.length,
      pending: KIDS_SEERAH_STAGES.filter((x) => x.reviewStatus === 'pending_review').length,
    },
    {
      label: 'الأذكار والأدعية',
      total: ADHKAR_ITEMS.length,
      pending: ADHKAR_ITEMS.filter((x) => x.reviewStatus === 'pending_review').length,
    },
  ];

  if (!unlocked && progress.parentPinHash) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-[#E5E2DA] bg-white p-6 text-center dark:border-[#28332F] dark:bg-[#18201D]">
        <Lock className="mx-auto h-9 w-9 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
        <h2 className="mt-3 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">لوحة ولي الأمر محمية</h2>
        <p className="mt-2 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">
          أدخل رمز ولي الأمر المكون من ٤ أرقام للوصول إلى الإعدادات وتقارير تقدم الطفل.
        </p>
        <form onSubmit={(e) => void handleUnlockPin(e)} className="mt-4 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            className="h-11 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-4 text-center text-lg tracking-[0.5em] tabular-nums dark:border-[#2E3B36]"
          />
          {pinMsg && <p className="text-xs text-[#8C6D2F] dark:text-[#DEC388]">{pinMsg}</p>}
          <button
            type="submit"
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#1B5E4A] px-4 text-sm font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
          >
            <Unlock className="h-4 w-4" aria-hidden="true" />
            <span>فتح لوحة ولي الأمر</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Progress & Analytics Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">الدروس والخطوات المكتملة</p>
          <p className="mt-1 font-editorial text-2xl font-bold text-[#1B5E4A] tabular-nums dark:text-[#4DA88A]">
            {totalCompleted}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">متوسط الاختبارات والألعاب</p>
          <p className="mt-1 font-editorial text-2xl font-bold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">
            {perf.averagePercent}%
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">وقت التعلم خلال ٧ أيام</p>
          <p className="mt-1 font-editorial text-2xl font-bold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">
            {weeklyMinutes} دقيقة
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">سلسلة الاستمرارية الهادئة</p>
          <p className="mt-1 font-editorial text-2xl font-bold text-[#9C7A3C] tabular-nums dark:text-[#DEC388]">
            {progress.streakDays} يوم
          </p>
        </div>
      </div>

      {/* Strengths & review topics */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <h3 className="text-sm font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">نقاط القوة (٧٥٪ فأكثر)</h3>
          {perf.strongTopics.length === 0 ? (
            <p className="mt-2 text-xs text-[#5A635E] dark:text-[#9BA8A1]">ستظهر هنا المواضيع المتقنة بعد حل أول اختبار.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm text-[#38403C] dark:text-[#C5CFC9]">
              {perf.strongTopics.map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <h3 className="text-sm font-semibold text-[#7D602B] dark:text-[#DEC388]">مواضيع مقترحة للمراجعة الهادئة</h3>
          {perf.reviewTopics.length === 0 ? (
            <p className="mt-2 text-xs text-[#5A635E] dark:text-[#9BA8A1]">لا توجد مواضيع تحتاج إعادة مراجعة حاليًا.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm text-[#38403C] dark:text-[#C5CFC9]">
              {perf.reviewTopics.map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Quran Memorization & Difficult Words Summary (Read-only, private to parent PIN view) */}
      <section className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
        <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">ملخص حفظ القرآن والمواضع الصعبة</h3>
        <p className="mt-1.5 text-xs text-[#5A635E] tabular-nums dark:text-[#9BA8A1]">
          آيات مسجلة في ملفات الأطفال: <strong>{cloudMemorizedAyahs}</strong> · آيات مسجلة محليًا على الجهاز:{' '}
          <strong>{localMemorizedAyahs}</strong>
        </p>
        {activeDifficultWords.length === 0 ? (
          <p className="mt-2.5 text-xs text-[#6B746F] dark:text-[#8A9890]">
            لا توجد كلمات قرآنية صعبة تحتاج مراجعة حاليًا.
          </p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2 text-xs">
            {activeDifficultWords.map((w) => (
              <li
                key={w.id}
                className="rounded-lg border border-[#E7DCC4] bg-[#FAF6EC] px-3 py-1.5 text-[#5B4D30] dark:border-[#433926] dark:bg-[#221E15] dark:text-[#DEC388]"
              >
                <strong className="font-editorial text-sm">{w.wordText}</strong> (سورة {w.surahNumber} · آية{' '}
                {w.ayahNumber})
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Child Learning Preferences & PIN */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">إعدادات تعلم الطفل</h3>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">الفئة العمرية للطفل</label>
              <select
                value={progress.ageGroup}
                onChange={(e) => onUpdateSettings({ ageGroup: e.target.value as KidsAgeGroup })}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36] dark:bg-[#131917]"
              >
                {AGE_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label} — {g.subtitle}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">الهدف اليومي (دقائق)</label>
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={progress.dailyGoalMinutes}
                  onChange={(e) =>
                    onUpdateSettings({ dailyGoalMinutes: Math.max(5, Math.min(90, Number(e.target.value) || 15)) })
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">الوقت المفضل للتعلم</label>
                <input
                  type="time"
                  value={progress.preferredTime}
                  onChange={(e) => onUpdateSettings({ preferredTime: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCertificate}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#9C7A3C] px-4 text-xs font-medium text-[#7D602B] cursor-pointer hover:bg-[#FAF6EC] dark:border-[#C7A667] dark:text-[#DEC388]"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>فتح شهادة الإنجاز القابلة للطباعة</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">حماية لوحة ولي الأمر برمز PIN</h3>
          </div>
          <p className="mt-2 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">
            يُحفظ الرمز محليًا بعد تشفيره بتقنية SHA-256، ولا نرسل أو نخزن أي رمز صريح.
          </p>
          <form onSubmit={(e) => void handleSaveNewPin(e)} className="mt-4 flex flex-wrap gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="رمز من ٤ أرقام"
              className="h-10 flex-1 min-w-[140px] rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
            />
            <button
              type="submit"
              className="h-10 rounded-lg bg-[#1B5E4A] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
            >
              {progress.parentPinHash ? 'تحديث الرمز' : 'تعيين رمز'}
            </button>
            {progress.parentPinHash && (
              <button
                type="button"
                onClick={handleRemovePin}
                className="h-10 rounded-lg border border-[#D4CFC3] px-3 text-xs font-medium text-[#5A635E] cursor-pointer dark:border-[#2E3B36] dark:text-[#A3B0A9]"
              >
                إلغاء القفل
              </button>
            )}
          </form>
          {pinMsg && <p className="mt-2.5 text-xs text-[#1B5E4A] dark:text-[#4DA88A]">{pinMsg}</p>}
        </div>
      </section>

      {/* Preserved Firestore family_accounts CRUD */}
      <section className="rounded-xl border border-[#E5E2DA] bg-white p-5 sm:p-6 dark:border-[#28332F] dark:bg-[#18201D]">
        <h3 className="text-lg font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
          ملفات الأطفال السحابية المقيدة بالخصوصية (Firestore)
        </h3>
        <p className="mt-1 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">
          لا نجمع أسماء كاملة أو صورًا أو موقعًا جغرافيًا أو محادثات عامة؛ يكفي لقب رمزي بإشراف ولي الأمر.
        </p>

        {!user ? (
          <p className="mt-3 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
            سجّل الدخول كولي أمر لإضافة ملفات أطفالك ومزامنة أهدافهم بأمان.{' '}
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="underline text-[#1B5E4A] cursor-pointer dark:text-[#4DA88A]"
            >
              تسجيل الدخول
            </button>
          </p>
        ) : (
          <>
            <form onSubmit={(e) => void handleAddChild(e)} className="mt-5 grid gap-4 sm:grid-cols-4 sm:items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
                  لقب الطفل (دون بيانات شخصية)
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">هدف يومي صغير (آيات)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={goal}
                  onChange={(e) => setGoal(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1B5E4A] px-4 text-sm font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>إضافة</span>
              </button>
              <label className="flex items-center gap-2 text-xs text-[#4C5550] sm:col-span-4 dark:text-[#A3B0A9]">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="h-4 w-4 accent-[#1B5E4A]"
                />
                <span>أؤكد موافقتي كولي أمر على إنشاء هذا الملف بإعدادات الخصوصية المشددة.</span>
              </label>
            </form>

            {msg && <p className="mt-3 text-xs text-[#1B5E4A] dark:text-[#4DA88A]">{msg}</p>}

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {children.map((c) => (
                <div key={c.id} className="rounded-xl border border-[#EAE7DF] p-5 dark:border-[#25302C]">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{c.childNickname}</h4>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c.id)}
                      aria-label="حذف ملف الطفل"
                      className="text-red-700 cursor-pointer dark:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-[#5A635E] tabular-nums dark:text-[#9BA8A1]">
                    الهدف اليومي: {c.dailySmallGoal} آيات · المحفوظ: {c.memorizedAyahs} · الشارات: {c.badgesCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleLogSmallWin(c)}
                    className="mt-4 inline-flex min-h-[36px] items-center rounded-lg border border-[#1B5E4A] px-3 text-xs font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A]"
                  >
                    تسجيل إنجاز اليوم (+{c.dailySmallGoal} آيات)
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Religious Content Review Transparency Panel */}
      <section className="rounded-xl border border-[#E7DCC4] bg-[#FAF6EC] p-5 dark:border-[#3A3222] dark:bg-[#221E15]">
        <div className="flex items-center gap-2 text-[#7D602B] dark:text-[#DEC388]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <h3 className="text-sm font-semibold">شفافية مراجعة المحتوى الشرعي للأطفال</h3>
        </div>
        <p className="mt-1.5 text-xs leading-6 text-[#5B4D30] dark:text-[#D5C39C]">
          الآيات القرآنية تُحمّل حرفيًا من نسخة Tanzil v1.1 المتحقَّق منها ببصمة SHA-256. أما الشروحات والقصص التربوية
          الآتية فهي موثقة بالمصادر وتحمل حالة «بانتظار مراجعة متخصص شرعي» قبل الإطلاق الرسمي الواسع:
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {reviewSummary.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[#E2D4B7] bg-white/80 p-3 dark:border-[#433926] dark:bg-[#191610]"
            >
              <p className="text-xs font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{item.label}</p>
              <p className="mt-1 text-[11px] text-[#6B5A34] tabular-nums dark:text-[#DEC388]">
                الإجمالي: {item.total} · قيد المراجعة: {item.pending}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
