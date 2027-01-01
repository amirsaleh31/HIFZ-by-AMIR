import {
  Bell,
  BookOpen,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Heart,
  HeartHandshake,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DhikrTasbihJourney } from '../components/dhikr/DhikrTasbihJourney';
import { QuranAyahReference } from '../components/kids/QuranAyahReference';
import { useAuth } from '../context/AuthContext';
import type { AppRoute } from '../types/navigation';
import { isAllowedOfficialUrl } from '../data/trustedIslamicSources';
import { fetchContentReviewDecisions, type ContentReviewDecision } from '../lib/content-governance';
import {
  DHIKR_CATEGORIES,
  getAllDhikrWithResolution,
  getApprovedDhikrItems,
  getEffectiveDhikrTarget,
  incrementDhikrCounter,
  loadLocalDhikrProgress,
  resetDhikrItemCounter,
  saveLocalDhikrProgress,
  setDhikrPersonalGoal,
  toggleDhikrFavorite,
  type DhikrCategoryId,
  type DhikrDailyProgress,
} from '../lib/dhikr-journey';
import { getScopedNotifiedDateKey } from '../lib/local-data-isolation';
import { syncDhikrProgressWithCloud } from '../lib/platform-sync';

export function shouldTriggerInSessionReminder(params: {
  enabled: boolean;
  reminderTime: string;
  now: Date;
  lastNotifiedDateKey: string | null;
}): { shouldFire: boolean; dateKey: string } {
  const year = params.now.getFullYear();
  const month = String(params.now.getMonth() + 1).padStart(2, '0');
  const day = String(params.now.getDate()).padStart(2, '0');
  const dateKey = `${year}-${month}-${day}`;
  if (!params.enabled) return { shouldFire: false, dateKey };
  if (params.lastNotifiedDateKey === dateKey) return { shouldFire: false, dateKey };
  const match = params.reminderTime.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return { shouldFire: false, dateKey };
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return { shouldFire: false, dateKey };
  const nowMinutes = params.now.getHours() * 60 + params.now.getMinutes();
  const targetMinutes = hh * 60 + mm;
  // Fire only at or within 5 minutes after the chosen time while the app is open
  return {
    shouldFire: nowMinutes >= targetMinutes && nowMinutes <= targetMinutes + 5,
    dateKey,
  };
}

interface DhikrPageProps {
  onNavigate?: (route: AppRoute) => void;
}

export function DhikrPage({ onNavigate }: DhikrPageProps) {
  const { user } = useAuth();
  const userId = user?.uid ?? null;

  const [activeMode, setActiveMode] = useState<'tasbih' | 'adhkar'>('tasbih');
  const [category, setCategory] = useState<DhikrCategoryId>('morning');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, ContentReviewDecision>>({});
  const [progress, setProgress] = useState<DhikrDailyProgress>(() => loadLocalDhikrProgress(userId));
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );
  const [reminderStatusMsg, setReminderStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const local = loadLocalDhikrProgress(userId);
    setProgress(local);
    if (user?.emailVerified) {
      void syncDhikrProgressWithCloud(user, local).then((res) => {
        setProgress(res.data);
        setSyncMessage(res.messageAr);
      });
    } else {
      setSyncMessage(user ? 'محفوظ محليًا. وثّق بريدك الإلكتروني لتفعيل المزامنة.' : 'محفوظ محليًا (وضع الزائر).');
    }
  }, [user, userId]);

  useEffect(() => {
    void fetchContentReviewDecisions().then(setDecisions).catch(() => setDecisions({}));
  }, []);

  useEffect(() => {
    if (!progress.reminderEnabled || notifPermission !== 'granted') return;
    const notifiedDateKey = getScopedNotifiedDateKey(userId);
    const checkNow = () => {
      let lastKey: string | null = null;
      try {
        lastKey = localStorage.getItem(notifiedDateKey);
      } catch {
        // ignore storage errors
      }
      const res = shouldTriggerInSessionReminder({
        enabled: progress.reminderEnabled,
        reminderTime: progress.reminderTime,
        now: new Date(),
        lastNotifiedDateKey: lastKey,
      });
      if (!res.shouldFire) return;
      try {
        localStorage.setItem(notifiedDateKey, res.dateKey);
      } catch {
        // ignore storage errors
      }
      try {
        new Notification('HIFZ by AMIR — تذكير ورد الذكر', {
          body: 'حان موعد وردك اليومي من الأذكار. اضغط للعودة إلى رحلة الذكر.',
          lang: 'ar',
          dir: 'rtl',
        });
      } catch {
        // Browser blocked inline Notification constructor
      }
    };
    checkNow();
    const timer = window.setInterval(checkNow, 30_000);
    return () => window.clearInterval(timer);
  }, [progress.reminderEnabled, progress.reminderTime, notifPermission, userId]);

  const handleRequestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      setReminderStatusMsg('متصفحك الحالي لا يدعم إشعارات الويب.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      setReminderStatusMsg(
        perm === 'granted'
          ? 'تم تفعيل إشعارات المتصفح أثناء فتح التطبيق فقط.'
          : perm === 'denied'
            ? 'تم رفض إذن الإشعارات من المتصفح. يمكنك تغييره من إعدادات الموقع.'
            : 'لم يُمنح إذن الإشعارات بعد.',
      );
    } catch {
      setReminderStatusMsg('تعذر طلب إذن الإشعارات حاليًا.');
    }
  };

  const allResolved = useMemo(() => getAllDhikrWithResolution(decisions), [decisions]);
  const totalCatalogCount = allResolved.length;
  const allApprovedItems = useMemo(() => allResolved.filter((it) => it.publish.visible), [allResolved]);
  const allApprovedCount = allApprovedItems.length;
  const autoPublishedCount = useMemo(
    () => allResolved.filter((it) => it.publish.state === 'auto_published').length,
    [allResolved],
  );
  const heldCount = totalCatalogCount - allApprovedCount;

  const categoryCounts = useMemo(() => {
    const map: Record<DhikrCategoryId, number> = {
      morning: 0,
      evening: 0,
      after_salah: 0,
      sleep: 0,
      wakeup: 0,
      duas: 0,
    };
    for (const item of allApprovedItems) {
      map[item.category] += 1;
    }
    return map;
  }, [allApprovedItems]);

  const approvedItems = useMemo(() => {
    const base = getApprovedDhikrItems(decisions, category);
    if (!favoritesOnly) return base;
    const favSet = new Set(progress.favoriteIds ?? []);
    return base.filter((it) => favSet.has(it.id));
  }, [decisions, category, favoritesOnly, progress.favoriteIds]);

  const recentHistoryCount = useMemo(() => Object.keys(progress.historyByDate ?? {}).length, [progress.historyByDate]);

  const updateProgress = (next: DhikrDailyProgress) => {
    setProgress(next);
    saveLocalDhikrProgress(next, userId);
  };

  const handleManualSync = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await syncDhikrProgressWithCloud(user, progress);
      setProgress(res.data);
      setSyncMessage(res.messageAr);
    } finally {
      setSyncing(false);
    }
  }, [progress, user]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Top Mode Switcher: Smart Dhikr Journey vs Verified Daily Adhkar */}
      <div
        role="tablist"
        aria-label="أوضاع قسم الذكر"
        className="flex flex-wrap gap-2 rounded-2xl border border-[#DCE3EE] bg-white p-2 dark:border-[#1F3350] dark:bg-[#0E1C31]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'tasbih'}
          onClick={() => setActiveMode('tasbih')}
          className={`flex-1 min-w-[180px] min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold cursor-pointer transition-colors ${
            activeMode === 'tasbih'
              ? 'bg-[#14120C] text-[#F3D88B] dark:bg-[#D4AF37] dark:text-[#14110A]'
              : 'text-[#3E5168] hover:bg-[#F3F6FB] dark:text-[#B8C7DB] dark:hover:bg-[#142640]'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>رحلة الذكر والتسبيح الذكي</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'adhkar'}
          onClick={() => setActiveMode('adhkar')}
          className={`flex-1 min-w-[180px] min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold cursor-pointer transition-colors ${
            activeMode === 'adhkar'
              ? 'bg-[#102A43] text-white dark:bg-[#1E3A5F] dark:text-[#F1F5FA]'
              : 'text-[#3E5168] hover:bg-[#F3F6FB] dark:text-[#B8C7DB] dark:hover:bg-[#142640]'
          }`}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>الأذكار المأثورة اليومية الموثقة</span>
        </button>
      </div>

      {activeMode === 'tasbih' ? (
        <DhikrTasbihJourney onNavigate={onNavigate} />
      ) : (
        <>
      <header className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">
          <HeartHandshake className="h-4 w-4" aria-hidden="true" />
          <span>رحلة الذكر المستقلة للكبار والأطفال</span>
        </p>
        <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
          الأذكار والأدعية المأثورة
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          تُنشر الأذكار الموثقة تلقائيًا دون انتظار موافقة يدوية لكل ذكر متى استوفت شروط المصدر والرقم والراوي والدرجة
          ورابط التحقق (أو النص القرآني الحرفي من Tanzil v1.1). وتبقى العناصر الضعيفة أو المختلف في درجتها أو غير
          المتحقَّق منها محجوبة عن العرض العام في قسم المراجعة.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#12694D]/30 bg-[#EAF4EF] px-3 py-1.5 font-semibold text-[#0D523C] dark:border-[#5CC4A0]/30 dark:bg-[#172B24] dark:text-[#A7DEC9]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>
              المتاح تلقائيًا: <strong className="tabular-nums">{autoPublishedCount}</strong> ذكرًا موثقًا
            </span>
          </span>
          {heldCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/70 bg-amber-50/70 px-3 py-1.5 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
              <span>
                محجوب قيد المراجعة / تعذر التحقق: <strong className="tabular-nums">{heldCount}</strong>
              </span>
            </span>
          )}
        </div>
      </header>

      {/* Reminder preferences (local-only, optional) + cloud sync */}
      <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCE3EE] bg-white px-5 py-4 text-xs dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex flex-wrap items-center gap-2">
          <Bell className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <label htmlFor="dhikr-reminder-toggle" className="font-medium">
            تفعيل تفضيل التذكير اليومي المحلي
          </label>
          <input
            id="dhikr-reminder-toggle"
            type="checkbox"
            checked={progress.reminderEnabled}
            onChange={(e) => updateProgress({ ...progress, reminderEnabled: e.target.checked, updatedAtMs: Date.now() })}
            className="h-4 w-4 accent-[#12694D]"
          />
          <input
            type="time"
            aria-label="وقت التذكير المفضل"
            value={progress.reminderTime}
            onChange={(e) => updateProgress({ ...progress, reminderTime: e.target.value, updatedAtMs: Date.now() })}
            className="rounded border border-[#C5D0E0] bg-transparent px-2 py-1 dark:border-[#2B4469]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="tabular-nums text-[#52667D] dark:text-[#94A9C4]">
            المنجز اليوم: <strong>{progress.completedIds.length}</strong> ذكرًا ·{' '}
            <strong>{progress.dateKey}</strong>
          </span>
          {user && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleManualSync()}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#12694D]/40 px-2.5 text-[11px] font-medium text-[#12694D] cursor-pointer disabled:opacity-50 dark:border-[#5CC4A0]/40 dark:text-[#7FD6B8]"
            >
              {syncing ? <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Cloud className="h-3 w-3" aria-hidden="true" />}
              <span>مزامنة</span>
            </button>
          )}
        </div>
        {syncMessage && (
          <p className="w-full text-[11px] text-[#52667D] dark:text-[#94A9C4]">{syncMessage}</p>
        )}
        <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-[#E4EAF3] pt-3 text-[11px] text-[#52667D] dark:border-[#1F3350] dark:text-[#94A9C4]">
          <span>
            يعمل التذكير عبر إشعار المتصفح <strong>أثناء فتح التطبيق فقط</strong>؛ الإشعارات في الخلفية بعد إغلاق
            التطبيق تتطلب خادم دفع مخصصًا غير متوفر في الباقة المجانية الحالية.
          </span>
          {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleRequestNotifPermission()}
              className="min-h-[30px] rounded-lg border border-[#12694D]/40 px-2.5 text-[11px] font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0]/40 dark:text-[#7FD6B8]"
            >
              طلب إذن إشعار المتصفح
            </button>
          )}
          {notifPermission === 'granted' && (
            <span className="font-semibold text-[#12694D] dark:text-[#7FD6B8]">إشعارات الجلسة مفعّلة</span>
          )}
          {reminderStatusMsg && <p className="w-full text-[#0D1B2E] dark:text-[#F1F5FA]">{reminderStatusMsg}</p>}
        </div>
      </section>

      {/* Category tabs & Favorites filter */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {DHIKR_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-medium cursor-pointer ${
              category === cat.id
                ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#1B7D5D] dark:bg-[#1B7D5D]'
                : 'border-[#C5D0E0] bg-white text-[#2B3F56] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#D2DCE9]'
            }`}
          >
            {cat.titleAr}{' '}
            <span className="tabular-nums opacity-80">({categoryCounts[cat.id]})</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setFavoritesOnly((prev) => !prev)}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium cursor-pointer ${
            favoritesOnly
              ? 'border-[#9A6E1B] bg-[#FAF4E8] text-[#7D5E24] dark:border-[#E0BC6D] dark:bg-[#282217] dark:text-[#F0D89C]'
              : 'border-[#C5D0E0] bg-white text-[#2B3F56] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#D2DCE9]'
          }`}
        >
          <Heart className="h-3.5 w-3.5" aria-hidden="true" />
          <span>المفضلة ({progress.favoriteIds?.length ?? 0})</span>
        </button>
        {recentHistoryCount > 0 && (
          <span className="mr-auto text-[11px] tabular-nums text-[#52667D] dark:text-[#94A9C4]">
            سجل آخر {recentHistoryCount} يومًا محفوظ محليًا
          </span>
        )}
      </div>

      {/* Category timing note */}
      {(() => {
        const meta = DHIKR_CATEGORIES.find((c) => c.id === category);
        if (!meta) return null;
        return (
          <p className="mt-4 text-xs text-[#52667D] dark:text-[#94A9C4]">
            <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">{meta.titleAr}:</strong> {meta.descriptionAr} ·{' '}
            <span>الوقت المأثور: {meta.recommendedTimeAr}.</span>
          </p>
        );
      })()}

      {approvedItems.length === 0 ? (
        <section className="mt-6 rounded-xl border border-amber-300/70 bg-amber-50/70 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
          <p className="inline-flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {favoritesOnly
                ? 'لا توجد أذكار مفضلة ضمن هذا القسم بعد.'
                : 'لا توجد أذكار موثقة معروضة في هذا القسم حاليًا'}
            </span>
          </p>
          <p className="mt-2 text-xs leading-6">
            {favoritesOnly
              ? 'أضف أي ذكر موثق إلى المفضلة بالضغط على زر «مفضلة» ليظهر هنا بسرعة.'
              : `يضم الكتالوج الكلي ${totalCatalogCount} عنصرًا (المعروض تلقائيًا الآن: ${allApprovedCount}، والمحجوب للمراجعة: ${heldCount}).`}
          </p>
        </section>
      ) : (
        <div className="mt-5 grid gap-4">
          {approvedItems.map((item) => {
            const count = progress.countsById[item.id] ?? 0;
            const { shariaCount, personalGoal, targetCount } = getEffectiveDhikrTarget(progress, item);
            const done = count >= targetCount;
            const isFav = (progress.favoriteIds ?? []).includes(item.id);
            const v = item.verification;
            const safeUrl = v && isAllowedOfficialUrl(v.verificationUrl) ? v.verificationUrl : null;
            const isQuran = v?.status === 'auto_published_quran' || Boolean(item.quranRef);

            return (
              <article
                key={item.id}
                className="rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                          isQuran
                            ? 'bg-[#FAF3E6] text-[#7A5411] dark:bg-[#2A2419] dark:text-[#E9CD8C]'
                            : 'bg-[#EAF4EF] text-[#0D523C] dark:bg-[#172B24] dark:text-[#A7DEC9]'
                        }`}
                      >
                        {isQuran ? (
                          <BookOpen className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>
                          {item.publish.state === 'manually_approved'
                            ? 'معتمد يدويًا'
                            : isQuran
                              ? 'منشور تلقائيًا · قرآن كريم'
                              : 'منشور تلقائيًا · حديث ثابت'}
                        </span>
                      </span>
                      {v?.gradeAr && (
                        <span className="text-[11px] font-medium text-[#7A5411] dark:text-[#E9CD8C]">
                          {v.gradeAr}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                      {item.titleAr}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateProgress(toggleDhikrFavorite(progress, item.id))}
                      aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                      className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-[11px] cursor-pointer ${
                        isFav
                          ? 'border-[#9A6E1B] bg-[#FAF4E8] text-[#7D5E24] dark:border-[#E0BC6D] dark:bg-[#282217] dark:text-[#F0D89C]'
                          : 'border-[#C5D0E0] text-[#52667D] dark:border-[#2B4469] dark:text-[#94A9C4]'
                      }`}
                    >
                      <Heart className="h-3 w-3" aria-hidden="true" />
                      <span>{isFav ? 'مفضل' : 'مفضلة'}</span>
                    </button>
                    {done && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>تم الورد</span>
                      </span>
                    )}
                  </div>
                </div>

                {item.quranRef ? (
                  <div className="mt-3">
                    <QuranAyahReference quranRef={item.quranRef} />
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl border border-[#E4EAF3] bg-[#FAF8F3] px-4 py-3.5 font-editorial text-xl leading-[2.1] text-[#0D1B2E] dark:border-[#26322D] dark:bg-[#131B17] dark:text-[#F1F5FA]">
                    {item.textAr}
                  </p>
                )}

                {item.simpleMeaningAr && (
                  <p className="mt-3 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                    <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">المعنى:</strong> {item.simpleMeaningAr}
                  </p>
                )}

                {/* Complete Source & Verification Card */}
                <div className="mt-3 grid gap-1.5 rounded-lg border border-[#E4EAF3] bg-[#F8FAFC] p-3.5 text-xs leading-6 text-[#455A72] sm:grid-cols-2 dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#A9BCD4]">
                  <p>
                    <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">المصدر واسم الكتاب:</strong>{' '}
                    {v?.sourceBookAr ?? item.sourceRef}
                  </p>
                  <p>
                    <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">الرقم / الموضع:</strong>{' '}
                    {v?.referenceNumberAr ?? '—'}
                  </p>
                  {v?.narratorAr && (
                    <p>
                      <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">الراوي:</strong> {v.narratorAr}
                    </p>
                  )}
                  <p>
                    <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">درجة الحديث / الثبوت:</strong>{' '}
                    {v?.gradeAr ?? '—'}
                  </p>
                  <p>
                    <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">العدد المأثور الثابت:</strong>{' '}
                    <span className="tabular-nums font-semibold">{shariaCount}</span>
                  </p>
                  {safeUrl && (
                    <p className="flex items-center">
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#12694D] hover:underline dark:text-[#7FD6B8]"
                      >
                        <span>رابط التحقق: {v?.verificationSourceNameAr}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </p>
                  )}
                  {v?.textIntegrityNoteAr && (
                    <p className="sm:col-span-2 text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                      ملاحظة توثيقية: {v.textIntegrityNoteAr}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => updateProgress(incrementDhikrCounter(progress, item))}
                    className="min-h-[40px] rounded-lg bg-[#12694D] px-5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 dark:bg-[#1B7D5D]"
                  >
                    تسجيل تكرار ({count}/{targetCount})
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                    <span>هدف شخصي (منفصل عن العدد المأثور):</span>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      placeholder={String(shariaCount)}
                      value={personalGoal ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        updateProgress(
                          setDhikrPersonalGoal(progress, item.id, raw ? Number(raw) : null),
                        );
                      }}
                      className="h-8 w-16 rounded border border-[#C5D0E0] bg-transparent px-2 text-xs tabular-nums dark:border-[#2B4469]"
                    />
                  </label>
                  {count > 0 && (
                    <button
                      type="button"
                      onClick={() => updateProgress(resetDhikrItemCounter(progress, item.id))}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3 text-xs cursor-pointer dark:border-[#2B4469]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تصفير</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
