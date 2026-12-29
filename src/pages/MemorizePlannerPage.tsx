import { ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { AppRoute, AudienceMode } from '../types/navigation';

interface MemorizePlannerPageProps {
  onNavigate: (route: AppRoute) => void;
}

const TOTAL_AYAHS_HAFS = 6236;
const LOCAL_PLAN_KEY = 'hifz_memorize_plan_v1';

export interface MemorizePlanCalculation {
  weeklyAyahs: number;
  monthlyAyahs: number;
  totalStudyDays: number;
  totalWeeks: number;
  totalMonths: string;
}

export function computeMemorizePlan(params: {
  dailyAyahs: number;
  daysPerWeek: number;
  targetAyahs: number;
}): MemorizePlanCalculation {
  const safeDaily = Math.max(1, Math.min(100, Math.round(params.dailyAyahs)));
  const safeDays = Math.max(1, Math.min(7, Math.round(params.daysPerWeek)));
  const safeTarget = Math.max(1, Math.min(TOTAL_AYAHS_HAFS, Math.round(params.targetAyahs)));
  const weeklyAyahs = safeDaily * safeDays;
  const monthlyAyahs = Math.round(weeklyAyahs * 4.33);
  const totalStudyDays = Math.ceil(safeTarget / safeDaily);
  const totalWeeks = Math.ceil(safeTarget / weeklyAyahs);
  const totalMonths = (totalWeeks / 4.33).toFixed(1);
  return {
    weeklyAyahs,
    monthlyAyahs,
    totalStudyDays,
    totalWeeks,
    totalMonths,
  };
}

export function MemorizePlannerPage({ onNavigate }: MemorizePlannerPageProps) {
  const { user, profile, settings, saveProfile, saveSettings } = useAuth();
  const [audience, setAudience] = useState<AudienceMode>('adults');
  const [dailyAyahs, setDailyAyahs] = useState<number>(5);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(5);
  const [targetAyahs, setTargetAyahs] = useState<number>(TOTAL_AYAHS_HAFS);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCAL_PLAN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{
          audience: AudienceMode;
          dailyAyahs: number;
          daysPerWeek: number;
          targetAyahs: number;
        }>;
        if (parsed.audience === 'kids' || parsed.audience === 'adults') setAudience(parsed.audience);
        if (typeof parsed.dailyAyahs === 'number' && parsed.dailyAyahs >= 1) {
          setDailyAyahs(Math.min(30, Math.round(parsed.dailyAyahs)));
        }
        if (typeof parsed.daysPerWeek === 'number' && parsed.daysPerWeek >= 1) {
          setDaysPerWeek(Math.min(7, Math.round(parsed.daysPerWeek)));
        }
        if (typeof parsed.targetAyahs === 'number' && parsed.targetAyahs >= 20) {
          setTargetAyahs(Math.min(TOTAL_AYAHS_HAFS, Math.round(parsed.targetAyahs)));
        }
        return;
      }
    } catch {
      // ignore storage errors
    }
    if (profile?.dailyAyahGoal) setDailyAyahs(Math.min(30, Math.max(1, profile.dailyAyahGoal)));
    if (settings?.weeklyPlanDays) setDaysPerWeek(Math.min(7, Math.max(1, settings.weeklyPlanDays)));
  }, [profile?.dailyAyahGoal, settings?.weeklyPlanDays]);

  const handleAudienceChange = (mode: AudienceMode) => {
    setAudience(mode);
    if (mode === 'kids') {
      setDailyAyahs(2);
      setDaysPerWeek(5);
      setTargetAyahs(564); // Approx Juz Amma scope label avoided — keep adjustable numeric value
    } else {
      setDailyAyahs(5);
      setDaysPerWeek(5);
      setTargetAyahs(TOTAL_AYAHS_HAFS);
    }
  };

  const plan = useMemo(
    () => computeMemorizePlan({ dailyAyahs, daysPerWeek, targetAyahs }),
    [dailyAyahs, daysPerWeek, targetAyahs],
  );

  const handleSavePlan = async () => {
    setSaving(true);
    setSaveFeedback(null);
    const localPayload = {
      audience,
      dailyAyahs,
      daysPerWeek,
      targetAyahs,
      updatedAtIso: new Date().toISOString(),
    };
    try {
      localStorage.setItem(LOCAL_PLAN_KEY, JSON.stringify(localPayload));
    } catch {
      // ignore storage errors
    }
    try {
      if (user?.emailVerified) {
        await Promise.all([
          saveProfile({ dailyAyahGoal: dailyAyahs }),
          saveSettings({ weeklyPlanDays: daysPerWeek }),
        ]);
        setSaveFeedback('تم حفظ خطة الحفظ محليًا ومزامنتها مع هدفك اليومي في الحساب.');
      } else {
        setSaveFeedback(
          user
            ? 'تم حفظ الخطة محليًا. وثّق بريدك الإلكتروني لمزامنتها مع الحساب.'
            : 'تم حفظ خطة الحفظ محليًا على هذا الجهاز (وضع الزائر).',
        );
      }
    } catch {
      setSaveFeedback('تم حفظ الخطة محليًا على هذا الجهاز. تعذرت المزامنة السحابية حاليًا.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">نظام الحفظ · رواية حفص عن عاصم</p>
        <h1 className="mt-2 font-editorial text-3xl font-bold text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
          تخطيط الحفظ وحماية النص القرآني
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          خطط وتيرة حفظك اليومية والأسبوعية والشهرية بدقة، ثم انتقل مباشرةً إلى صفحة الحفظ لتطبيق الخطة على النص القرآني
          الموثق (رواية حفص عن عاصم).
        </p>
      </div>

      {/* Verified Quran Source Notice */}
      <div className="mt-8 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] p-6 dark:border-[#3D3628] dark:bg-[#1E1C17]">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
              نص المصحف موثق ومطابق للمصدر الأصلي
            </h2>
            <p className="mt-1.5 text-sm leading-7 text-[#3E5168] dark:text-[#B5AEA0]">
              تعتمد المنصة حصريًا على نص{' '}
              <strong className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">Tanzil v1.1 (حفص عن عاصم)</strong>{' '}
              المطابق حرفيًا دون أي تعديل أو توليد بالذكاء الاصطناعي.
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('memorize')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#12694D] cursor-pointer hover:underline dark:text-[#5CC4A0]"
              >
                <span>الانتقال إلى صفحة الحفظ</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sources')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52667D] cursor-pointer hover:underline dark:text-[#94A9C4]"
              >
                <span>راجع سياسة المصادر والتحقق</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Working Local Plan Calculator */}
      <section className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="rounded-xl border border-[#DCE3EE] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-7 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">حاسبة خطة الحفظ التقديرية</h2>
            <div className="inline-flex rounded-lg bg-[#F1EFE9] p-1 dark:bg-[#07111F]" role="group" aria-label="اختر الفئة">
              <button
                type="button"
                onClick={() => handleAudienceChange('adults')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  audience === 'adults'
                    ? 'bg-[#FFFFFF] text-[#0D1B2E] shadow-xs dark:bg-[#24302B] dark:text-[#F1F5FA]'
                    : 'text-[#52667D] hover:text-[#0D1B2E] dark:text-[#94A9C4] dark:hover:text-[#F1F5FA]'
                }`}
              >
                كبار
              </button>
              <button
                type="button"
                onClick={() => handleAudienceChange('kids')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  audience === 'kids'
                    ? 'bg-[#FFFFFF] text-[#0D1B2E] shadow-xs dark:bg-[#24302B] dark:text-[#F1F5FA]'
                    : 'text-[#52667D] hover:text-[#0D1B2E] dark:text-[#94A9C4] dark:hover:text-[#F1F5FA]'
                }`}
              >
                أطفال
              </button>
            </div>
          </div>

          <div className="mt-8 space-y-7">
            <div>
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="daily-ayahs" className="font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">
                  عدد الآيات اليومية
                </label>
                <span className="font-mono text-sm font-medium text-[#12694D] tabular-nums dark:text-[#5CC4A0]">
                  {dailyAyahs} آية / يوم
                </span>
              </div>
              <input
                id="daily-ayahs"
                type="range"
                min={1}
                max={30}
                value={dailyAyahs}
                onChange={(e) => setDailyAyahs(Number(e.target.value))}
                className="mt-3 w-full accent-[#12694D] cursor-pointer dark:accent-[#5CC4A0]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="days-per-week" className="font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">
                  أيام الحفظ في الأسبوع
                </label>
                <span className="font-mono text-sm font-medium text-[#12694D] tabular-nums dark:text-[#5CC4A0]">
                  {daysPerWeek} أيام / أسبوع
                </span>
              </div>
              <input
                id="days-per-week"
                type="range"
                min={1}
                max={7}
                value={daysPerWeek}
                onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                className="mt-3 w-full accent-[#12694D] cursor-pointer dark:accent-[#5CC4A0]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="target-ayahs" className="font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">
                  إجمالي الآيات المستهدفة
                </label>
                <span className="font-mono text-sm font-medium text-[#12694D] tabular-nums dark:text-[#5CC4A0]">
                  {targetAyahs.toLocaleString('en-US')} آية
                </span>
              </div>
              <input
                id="target-ayahs"
                type="range"
                min={20}
                max={TOTAL_AYAHS_HAFS}
                step={10}
                value={targetAyahs}
                onChange={(e) => setTargetAyahs(Number(e.target.value))}
                className="mt-3 w-full accent-[#12694D] cursor-pointer dark:accent-[#5CC4A0]"
              />
              <p className="mt-2 text-xs text-[#5A6E85] dark:text-[#8398B5]">
                ملاحظة: الحساب تقديري يعتمد فقط على إجمالي عدد آيات رواية حفص (6,236 آية وفق العد الكوفي) دون احتساب أيام
                المراجعة المخصصة.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#DCE3EE] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <div>
            <h2 className="text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">ملخص الخطة الحسابية</h2>
            <dl className="mt-6 divide-y divide-[#DCE3EE] dark:divide-[#1F3350]">
              <div className="flex items-baseline justify-between py-3.5">
                <dt className="text-sm text-[#52667D] dark:text-[#94A9C4]">الحصيلة الأسبوعية</dt>
                <dd className="font-mono text-base font-semibold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
                  {plan.weeklyAyahs} آية
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-3.5">
                <dt className="text-sm text-[#52667D] dark:text-[#94A9C4]">الحصيلة الشهرية التقريبية</dt>
                <dd className="font-mono text-base font-semibold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
                  {plan.monthlyAyahs} آية
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-3.5">
                <dt className="text-sm text-[#52667D] dark:text-[#94A9C4]">عدد أيام الحفظ الفعلية</dt>
                <dd className="font-mono text-base font-semibold text-[#0D1B2E] tabular-nums dark:text-[#F1F5FA]">
                  {plan.totalStudyDays} يومًا
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-3.5">
                <dt className="text-sm text-[#52667D] dark:text-[#94A9C4]">المدة الكلية المتوقعة</dt>
                <dd className="font-mono text-base font-semibold text-[#12694D] tabular-nums dark:text-[#5CC4A0]">
                  {plan.totalWeeks} أسبوعًا (~{plan.totalMonths} شهر)
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSavePlan()}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#12694D] px-4 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] disabled:opacity-50 dark:bg-[#1B7D5D]"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'جاري حفظ الخطة...' : 'تطبيق الخطة وحفظ الهدف اليومي'}</span>
            </button>
            {saveFeedback && (
              <p role="status" className="rounded-lg bg-[#EAF1F8] px-3 py-2 text-xs text-[#0D523C] dark:bg-[#172822] dark:text-[#B4E4D1]">
                {saveFeedback}
              </p>
            )}
            <p className="text-xs leading-6 text-[#5A6E85] dark:text-[#8398B5]">
              يمكنك حفظ خطتك محليًا في وضع الزائر أو مزامنتها تلقائيًا عند تسجيل الدخول بحساب موثّق.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
