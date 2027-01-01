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
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  buildGovernedCatalog,
  GOVERNED_CATEGORY_LABELS_AR,
  type GovernedCategory,
} from '../../lib/content-governance';
import { loadLocalCurriculumProgress } from '../../lib/curriculum-engine';
import { getTodayDateKey, loadLocalDhikrProgress } from '../../lib/dhikr-journey';
import { db } from '../../lib/firebase';
import { handleFirestoreError, isOfflineOrUnavailableError, OperationType } from '../../lib/firestore-errors';
import { loadGuestStore } from '../../lib/guest-store';
import {
  analyzeQuizPerformance,
  clearPinLockoutState,
  getPinLockoutRemainingSeconds,
  getTotalCompletedCount,
  getWeeklyTotalMinutes,
  hashParentPin,
  isLegacyParentPinHash,
  MAX_PIN_ATTEMPTS,
  recordPinFailure,
  verifyParentPin,
} from '../../lib/kids-progress';
import { loadLocalRewardProfile } from '../../lib/rewards-system';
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
  const lockoutScopeUid = user?.uid ?? 'guest';
  const [lockRemainingSec, setLockRemainingSec] = useState<number>(() =>
    getPinLockoutRemainingSeconds(user?.uid ?? 'guest'),
  );

  const parentPinHashRef = useRef(progress.parentPinHash);
  parentPinHashRef.current = progress.parentPinHash;

  useEffect(() => {
    setLockRemainingSec(getPinLockoutRemainingSeconds(lockoutScopeUid));
    setUnlocked(!parentPinHashRef.current);
    setPinInput('');
    setNewPin('');
    setPinMsg(null);
  }, [lockoutScopeUid]);

  useEffect(() => {
    if (lockRemainingSec <= 0) return;
    const timer = window.setInterval(() => {
      const rem = getPinLockoutRemainingSeconds(lockoutScopeUid);
      setLockRemainingSec(rem);
      if (rem <= 0) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockRemainingSec, lockoutScopeUid]);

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
    const nowMs = Date.now();
    const remainingSec = getPinLockoutRemainingSeconds(lockoutScopeUid, nowMs);
    if (remainingSec > 0) {
      setLockRemainingSec(remainingSec);
      setPinMsg(`تم إيقاف المحاولات مؤقتًا حمايةً للأطفال. أعد المحاولة بعد ${remainingSec} ثانية (قفل محفوظ محليًا حتى بعد تحديث الصفحة).`);
      return;
    }
    if (!/^\d{4,6}$/.test(pinInput)) {
      setPinMsg('يرجى إدخال رمز مكون من ٤ إلى ٦ أرقام فقط.');
      return;
    }
    const ok = await verifyParentPin(pinInput, progress.parentPinHash);
    if (ok) {
      if (isLegacyParentPinHash(progress.parentPinHash)) {
        const upgraded = await hashParentPin(pinInput);
        onUpdateSettings({ parentPinHash: upgraded });
      }
      clearPinLockoutState(lockoutScopeUid);
      setLockRemainingSec(0);
      setUnlocked(true);
      setPinInput('');
      setPinMsg(null);
    } else {
      const result = recordPinFailure(lockoutScopeUid, nowMs);
      if (result.justLocked) {
        setLockRemainingSec(result.lockDurationSeconds);
        setPinMsg(
          `تجاوزت الحد المسموح (${MAX_PIN_ATTEMPTS} محاولات). تم قفل الإدخال لمدة ${result.lockDurationSeconds} ثانية.`,
        );
      } else {
        setPinMsg(`رمز ولي الأمر غير صحيح (المحاولة ${result.state.failedAttempts} من ${MAX_PIN_ATTEMPTS}).`);
      }
    }
  };

  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinMsg('يجب أن يتكون الرمز من ٤ إلى ٦ أرقام (يفضّل ٦ أرقام لحماية أقوى).');
      return;
    }
    const hashed = await hashParentPin(newPin);
    onUpdateSettings({ parentPinHash: hashed });
    setNewPin('');
    setUnlocked(true);
    setPinMsg('تم حفظ رمز ولي الأمر بتجزئة آمنة (PBKDF2 مع ملح عشوائي) محليًا دون تخزينه كنص واضح.');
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
        parentalConsentVersion: 'v1.0-local-notice',
        parentalConsentAt: serverTimestamp(),
        privacyRestricted: true,
        memorizedAyahs: 0,
        badgesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNickname('');
      setConsent(false);
      setMsg('تمت إضافة ملف الطفل بإعدادات خصوصية مشددة وإشعار موافقة موثّق بالوقت (ملاحظة: التحقق القانوني من هوية ولي الأمر يتطلب مراجعة خارجية مستقلة).');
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

  const governedCatalog = buildGovernedCatalog();
  const governedCategories: GovernedCategory[] = [
    'aqidah',
    'worship',
    'prophets',
    'seerah_kids',
    'manners',
    'adhkar',
    'games',
  ];
  const reviewSummary = governedCategories.map((cat) => {
    const items = governedCatalog.filter((x) => x.category === cat);
    return {
      label: GOVERNED_CATEGORY_LABELS_AR[cat],
      total: items.length,
      pending: items.filter((x) => x.defaultStatus === 'pending_review').length,
    };
  });

  if (!unlocked && progress.parentPinHash) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-[#DCE3EE] bg-white p-6 text-center dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <Lock className="mx-auto h-9 w-9 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
        <h2 className="mt-3 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">لوحة ولي الأمر محمية</h2>
        <p className="mt-2 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
          أدخل رمز ولي الأمر المكون من ٤ إلى ٦ أرقام للوصول إلى الإعدادات وتقارير تقدم الطفل.
        </p>
        <form onSubmit={(e) => void handleUnlockPin(e)} className="mt-4 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pinInput}
            disabled={lockRemainingSec > 0}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="••••••"
            className="h-11 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-4 text-center text-lg tracking-[0.5em] tabular-nums disabled:opacity-50 dark:border-[#2B4469]"
          />
          {lockRemainingSec > 0 && (
            <p className="text-xs font-medium text-[#A34232] dark:text-[#F09A8E]">
              الإدخال مقفول مؤقتًا ({lockRemainingSec} ثانية متبقية — محفوظ حتى بعد تحديث الصفحة).
            </p>
          )}
          {pinMsg && <p className="text-xs text-[#8C6D2F] dark:text-[#E9CD8C]">{pinMsg}</p>}
          <button
            type="submit"
            disabled={lockRemainingSec > 0}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#12694D] px-4 text-sm font-medium text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed dark:bg-[#1B7D5D]"
          >
            <Unlock className="h-4 w-4" aria-hidden="true" />
            <span>{lockRemainingSec > 0 ? `مقفول (${lockRemainingSec}ث)` : 'فتح لوحة ولي الأمر'}</span>
          </button>
          <p className="text-[11px] leading-5 text-[#66798F] dark:text-[#8DA2BA]">
            ملاحظة: رمز ولي الأمر قفل راحة محلي لحماية الإعدادات على هذا المتصفح وليس تشفيرًا ضد مسح بيانات المتصفح.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Progress & Analytics Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">الدروس والخطوات المكتملة</p>
          <p className="mt-1 font-editorial text-2xl font-bold text-[#12694D] tabular-nums dark:text-[#5CC4A0]">
            {totalCompleted}
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">متوسط الاختبارات والألعاب</p>
          <p className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
            {perf.averagePercent}%
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">وقت التعلم خلال ٧ أيام</p>
          <p className="mt-1 font-editorial text-2xl font-bold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
            {weeklyMinutes} دقيقة
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">سلسلة الاستمرارية الهادئة</p>
          <p className="mt-1 font-editorial text-2xl font-bold text-[#9A6E1B] tabular-nums dark:text-[#E9CD8C]">
            {progress.streakDays} يوم
          </p>
        </div>
      </div>

      {/* Strengths & review topics */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <h3 className="text-sm font-semibold text-[#12694D] dark:text-[#5CC4A0]">نقاط القوة (٧٥٪ فأكثر)</h3>
          {perf.strongTopics.length === 0 ? (
            <p className="mt-2 text-xs text-[#52667D] dark:text-[#94A9C4]">ستظهر هنا المواضيع المتقنة بعد حل أول اختبار.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm text-[#38403C] dark:text-[#C5D3E4]">
              {perf.strongTopics.map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <h3 className="text-sm font-semibold text-[#7A5411] dark:text-[#E9CD8C]">مواضيع مقترحة للمراجعة الهادئة</h3>
          {perf.reviewTopics.length === 0 ? (
            <p className="mt-2 text-xs text-[#52667D] dark:text-[#94A9C4]">لا توجد مواضيع تحتاج إعادة مراجعة حاليًا.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm text-[#38403C] dark:text-[#C5D3E4]">
              {perf.reviewTopics.map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Quran Memorization & Difficult Words Summary (Read-only, private to parent PIN view) */}
      <section className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">ملخص حفظ القرآن والمواضع الصعبة</h3>
        <p className="mt-1.5 text-xs text-[#52667D] tabular-nums dark:text-[#94A9C4]">
          آيات مسجلة في ملفات الأطفال: <strong>{cloudMemorizedAyahs}</strong> · آيات مسجلة محليًا على الجهاز:{' '}
          <strong>{localMemorizedAyahs}</strong>
        </p>
        {activeDifficultWords.length === 0 ? (
          <p className="mt-2.5 text-xs text-[#5A6E85] dark:text-[#8398B5]">
            لا توجد كلمات قرآنية صعبة تحتاج مراجعة حاليًا.
          </p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2 text-xs">
            {activeDifficultWords.map((w) => (
              <li
                key={w.id}
                className="rounded-lg border border-[#E7DCC4] bg-[#FAF6EC] px-3 py-1.5 text-[#5B4D30] dark:border-[#433926] dark:bg-[#221E15] dark:text-[#E9CD8C]"
              >
                <strong className="font-editorial text-sm">{w.wordText}</strong> (سورة {w.surahNumber} · آية{' '}
                {w.ayahNumber})
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Read-only Family Learning Overview (Minimal Data, Non-punitive) */}
      {(() => {
        const curriculumProgress = loadLocalCurriculumProgress(user?.uid ?? null);
        const dhikrProgress = loadLocalDhikrProgress(user?.uid ?? null);
        const rewardProfile = loadLocalRewardProfile(user?.uid ?? null);
        const todayKey = getTodayDateKey();
        const completedDhikrToday =
          dhikrProgress.dateKey === todayKey
            ? dhikrProgress.completedIds.length
            : (dhikrProgress.historyByDate?.[todayKey] ?? 0);
        return (
          <section className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
              ملخص رحلة الأسرة والتعلم على هذا الجهاز (للقراءة فقط)
            </h3>
            <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
              مؤشرات هادئة بدون مقارنة أو ضغط؛ النقاط والهدايا الرقمية محلية للتحفيز الشخصي فقط (client-reported).
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs tabular-nums">
              <div className="rounded-lg border border-[#E4EAF3] bg-[#F0F4FA] p-3 dark:border-[#1F3350] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">دروس المسارات المكتملة</p>
                <p className="mt-1 text-lg font-bold text-[#12694D] dark:text-[#5CC4A0]">
                  {curriculumProgress.completedLessonIds.length}
                </p>
              </div>
              <div className="rounded-lg border border-[#E4EAF3] bg-[#F0F4FA] p-3 dark:border-[#1F3350] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">أذكار اليوم (هادئ دون إلزام)</p>
                <p className="mt-1 text-lg font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">{completedDhikrToday}</p>
              </div>
              <div className="rounded-lg border border-[#E4EAF3] bg-[#F0F4FA] p-3 dark:border-[#1F3350] dark:bg-[#0B1728]">
                <p className="text-[#52667D] dark:text-[#94A9C4]">نقاط التحفيز / «كنوزي»</p>
                <p className="mt-1 text-lg font-bold text-[#9A6E1B] dark:text-[#E9CD8C]">
                  {rewardProfile.motivationalPoints} · {rewardProfile.treasures.length} هدية
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('courses')}
                className="min-h-[34px] rounded-lg border border-[#C5D0E0] px-3 text-xs cursor-pointer hover:bg-[#F0F4FA] dark:border-[#2B4469] dark:hover:bg-[#1F2E28]"
              >
                المسارات والمناهج
              </button>
              <button
                type="button"
                onClick={() => onNavigate('dhikr')}
                className="min-h-[34px] rounded-lg border border-[#C5D0E0] px-3 text-xs cursor-pointer hover:bg-[#F0F4FA] dark:border-[#2B4469] dark:hover:bg-[#1F2E28]"
              >
                رحلة الذكر
              </button>
              <button
                type="button"
                onClick={() => onNavigate('challenges')}
                className="min-h-[34px] rounded-lg border border-[#C5D0E0] px-3 text-xs cursor-pointer hover:bg-[#F0F4FA] dark:border-[#2B4469] dark:hover:bg-[#1F2E28]"
              >
                التحديات وكنوزي
              </button>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="min-h-[34px] rounded-lg border border-[#C5D0E0] px-3 text-xs cursor-pointer hover:bg-[#F0F4FA] dark:border-[#2B4469] dark:hover:bg-[#1F2E28]"
              >
                مخطّط الحفظ
              </button>
            </div>
          </section>
        );
      })()}

      {/* Child Learning Preferences & PIN */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">إعدادات تعلم الطفل</h3>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">الفئة العمرية للطفل</label>
              <select
                value={progress.ageGroup}
                onChange={(e) => onUpdateSettings({ ageGroup: e.target.value as KidsAgeGroup })}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm dark:border-[#2B4469] dark:bg-[#0B1728]"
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
                <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">الهدف اليومي (دقائق)</label>
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={progress.dailyGoalMinutes}
                  onChange={(e) =>
                    onUpdateSettings({ dailyGoalMinutes: Math.max(5, Math.min(90, Number(e.target.value) || 15)) })
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm tabular-nums dark:border-[#2B4469]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">الوقت المفضل للتعلم</label>
                <input
                  type="time"
                  value={progress.preferredTime}
                  onChange={(e) => onUpdateSettings({ preferredTime: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm tabular-nums dark:border-[#2B4469]"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCertificate}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#9A6E1B] px-4 text-xs font-medium text-[#7A5411] cursor-pointer hover:bg-[#FAF6EC] dark:border-[#C7A667] dark:text-[#E9CD8C]"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>فتح شهادة الإنجاز القابلة للطباعة</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">حماية لوحة ولي الأمر برمز PIN</h3>
          </div>
          <p className="mt-2 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
            يُحفظ الرمز محليًا بعد اشتقاقه بخوارزمية PBKDF2-HMAC-SHA256 (١٠٠ ألف تكرار مع ملح عشوائي)، ولا نرسل أو نخزن أي رمز صريح.
          </p>
          <form onSubmit={(e) => void handleSaveNewPin(e)} className="mt-4 flex flex-wrap gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="رمز من ٤ إلى ٦ أرقام"
              className="h-10 flex-1 min-w-[140px] rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm tabular-nums dark:border-[#2B4469]"
            />
            <button
              type="submit"
              className="h-10 rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
            >
              {progress.parentPinHash ? 'تحديث الرمز' : 'تعيين رمز'}
            </button>
            {progress.parentPinHash && (
              <button
                type="button"
                onClick={handleRemovePin}
                className="h-10 rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium text-[#52667D] cursor-pointer dark:border-[#2B4469] dark:text-[#B8C7DB]"
              >
                إلغاء القفل
              </button>
            )}
          </form>
          {pinMsg && <p className="mt-2.5 text-xs text-[#12694D] dark:text-[#5CC4A0]">{pinMsg}</p>}
        </div>
      </section>

      {/* Preserved Firestore family_accounts CRUD */}
      <section className="rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <h3 className="text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
          ملفات الأطفال السحابية المقيدة بالخصوصية (Firestore)
        </h3>
        <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
          لا نجمع أسماء كاملة أو صورًا أو موقعًا جغرافيًا أو محادثات عامة؛ يكفي لقب رمزي بإشراف ولي الأمر.
        </p>

        {!user ? (
          <p className="mt-3 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
            سجّل الدخول كولي أمر لإضافة ملفات أطفالك ومزامنة أهدافهم بأمان.{' '}
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="underline text-[#12694D] cursor-pointer dark:text-[#5CC4A0]"
            >
              تسجيل الدخول
            </button>
          </p>
        ) : (
          <>
            <form onSubmit={(e) => void handleAddChild(e)} className="mt-5 grid gap-4 sm:grid-cols-4 sm:items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
                  لقب الطفل (دون بيانات شخصية)
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm dark:border-[#2B4469]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">هدف يومي صغير (آيات)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={goal}
                  onChange={(e) => setGoal(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm tabular-nums dark:border-[#2B4469]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#12694D] px-4 text-sm font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>إضافة</span>
              </button>
              <label className="flex items-center gap-2 text-xs text-[#3E5168] sm:col-span-4 dark:text-[#B8C7DB]">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="h-4 w-4 accent-[#12694D]"
                />
                <span>أؤكد موافقتي كولي أمر على إنشاء هذا الملف بإعدادات الخصوصية المشددة.</span>
              </label>
            </form>

            {msg && <p className="mt-3 text-xs text-[#12694D] dark:text-[#5CC4A0]">{msg}</p>}

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {children.map((c) => (
                <div key={c.id} className="rounded-xl border border-[#E4EAF3] p-5 dark:border-[#182942]">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{c.childNickname}</h4>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c.id)}
                      aria-label="حذف ملف الطفل"
                      className="text-red-700 cursor-pointer dark:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-[#52667D] tabular-nums dark:text-[#94A9C4]">
                    الهدف اليومي: {c.dailySmallGoal} آيات · المحفوظ: {c.memorizedAyahs} · الشارات: {c.badgesCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleLogSmallWin(c)}
                    className="mt-4 inline-flex min-h-[36px] items-center rounded-lg border border-[#12694D] px-3 text-xs font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0] dark:text-[#5CC4A0]"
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
        <div className="flex items-center gap-2 text-[#7A5411] dark:text-[#E9CD8C]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <h3 className="text-sm font-semibold">شفافية مراجعة المحتوى الشرعي للأطفال</h3>
        </div>
        <p className="mt-1.5 text-xs leading-6 text-[#5B4D30] dark:text-[#D5C39C]">
          الآيات القرآنية تُحمّل حرفيًا من نسخة Tanzil v1.1 المتحقَّق منها ببصمة SHA-256. أما الشروحات والقصص التربوية
          الآتية فهي موثقة بالمصادر وتحمل حالة «بانتظار مراجعة متخصص شرعي» قبل الإطلاق الرسمي الواسع:
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {reviewSummary.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[#E2D4B7] bg-white/80 p-3 dark:border-[#433926] dark:bg-[#191610]"
            >
              <p className="text-xs font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{item.label}</p>
              <p className="mt-1 text-[11px] text-[#6B5A34] tabular-nums dark:text-[#E9CD8C]">
                الإجمالي: {item.total} · قيد المراجعة: {item.pending}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
