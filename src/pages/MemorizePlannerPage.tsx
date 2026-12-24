import { ArrowLeft, Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AppRoute, AudienceMode } from '../types/navigation';

interface MemorizePlannerPageProps {
  onNavigate: (route: AppRoute) => void;
}

const TOTAL_AYAHS_HAFS = 6236;

export function MemorizePlannerPage({ onNavigate }: MemorizePlannerPageProps) {
  const [audience, setAudience] = useState<AudienceMode>('adults');
  const [dailyAyahs, setDailyAyahs] = useState<number>(5);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(5);
  const [targetAyahs, setTargetAyahs] = useState<number>(TOTAL_AYAHS_HAFS);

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

  const plan = useMemo(() => {
    const safeDaily = Math.max(1, dailyAyahs);
    const safeDays = Math.max(1, Math.min(7, daysPerWeek));
    const safeTarget = Math.max(1, Math.min(TOTAL_AYAHS_HAFS, targetAyahs));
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
  }, [dailyAyahs, daysPerWeek, targetAyahs]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">نظام الحفظ · رواية حفص عن عاصم</p>
        <h1 className="mt-2 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
          تخطيط الحفظ وحماية النص القرآني
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
          خطط وتيرة حفظك اليومية والأسبوعية والشهرية بدقة، ثم انتقل مباشرةً إلى صفحة الحفظ لتطبيق الخطة على النص القرآني
          الموثق (رواية حفص عن عاصم).
        </p>
      </div>

      {/* Verified Quran Source Notice */}
      <div className="mt-8 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] p-6 dark:border-[#3D3628] dark:bg-[#1E1C17]">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
              نص المصحف موثق ومطابق للمصدر الأصلي
            </h2>
            <p className="mt-1.5 text-sm leading-7 text-[#4C5550] dark:text-[#B5AEA0]">
              تعتمد المنصة حصريًا على نص{' '}
              <strong className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">Tanzil v1.1 (حفص عن عاصم)</strong>{' '}
              المطابق حرفيًا دون أي تعديل أو توليد بالذكاء الاصطناعي.
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('memorize')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B5E4A] cursor-pointer hover:underline dark:text-[#4DA88A]"
              >
                <span>الانتقال إلى صفحة الحفظ</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sources')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A635E] cursor-pointer hover:underline dark:text-[#9BA8A1]"
              >
                <span>راجع سياسة المصادر والتحقق</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Working Local Plan Calculator */}
      <section className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-7 dark:border-[#28332F] dark:bg-[#18201D]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-[#1E2421] dark:text-[#EDF1EE]">حاسبة خطة الحفظ التقديرية</h2>
            <div className="inline-flex rounded-lg bg-[#F1EFE9] p-1 dark:bg-[#111614]" role="group" aria-label="اختر الفئة">
              <button
                type="button"
                onClick={() => handleAudienceChange('adults')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  audience === 'adults'
                    ? 'bg-[#FFFFFF] text-[#1E2421] shadow-xs dark:bg-[#24302B] dark:text-[#EDF1EE]'
                    : 'text-[#5A635E] hover:text-[#1E2421] dark:text-[#9BA8A1] dark:hover:text-[#EDF1EE]'
                }`}
              >
                كبار
              </button>
              <button
                type="button"
                onClick={() => handleAudienceChange('kids')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  audience === 'kids'
                    ? 'bg-[#FFFFFF] text-[#1E2421] shadow-xs dark:bg-[#24302B] dark:text-[#EDF1EE]'
                    : 'text-[#5A635E] hover:text-[#1E2421] dark:text-[#9BA8A1] dark:hover:text-[#EDF1EE]'
                }`}
              >
                أطفال
              </button>
            </div>
          </div>

          <div className="mt-8 space-y-7">
            <div>
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="daily-ayahs" className="font-medium text-[#1E2421] dark:text-[#EDF1EE]">
                  عدد الآيات اليومية
                </label>
                <span className="font-mono text-sm font-medium text-[#1B5E4A] tabular-nums dark:text-[#4DA88A]">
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
                className="mt-3 w-full accent-[#1B5E4A] cursor-pointer dark:accent-[#4DA88A]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="days-per-week" className="font-medium text-[#1E2421] dark:text-[#EDF1EE]">
                  أيام الحفظ في الأسبوع
                </label>
                <span className="font-mono text-sm font-medium text-[#1B5E4A] tabular-nums dark:text-[#4DA88A]">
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
                className="mt-3 w-full accent-[#1B5E4A] cursor-pointer dark:accent-[#4DA88A]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="target-ayahs" className="font-medium text-[#1E2421] dark:text-[#EDF1EE]">
                  إجمالي الآيات المستهدفة
                </label>
                <span className="font-mono text-sm font-medium text-[#1B5E4A] tabular-nums dark:text-[#4DA88A]">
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
                className="mt-3 w-full accent-[#1B5E4A] cursor-pointer dark:accent-[#4DA88A]"
              />
              <p className="mt-2 text-xs text-[#6B746F] dark:text-[#86948C]">
                ملاحظة: الحساب تقديري يعتمد فقط على إجمالي عدد آيات رواية حفص (6,236 آية وفق العد الكوفي) دون احتساب أيام
                المراجعة المخصصة.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <div>
            <h2 className="text-lg font-semibold text-[#1E2421] dark:text-[#EDF1EE]">ملخص الخطة الحسابية</h2>
            <dl className="mt-6 divide-y divide-[#E5E2DA] dark:divide-[#28332F]">
              <div className="flex items-baseline justify-between py-3.5">
                <dt className="text-sm text-[#5A635E] dark:text-[#9BA8A1]">الحصيلة الأسبوعية</dt>
                <dd className="font-mono text-base font-semibold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">
                  {plan.weeklyAyahs} آية
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-3.5">
                <dt className="text-sm text-[#5A635E] dark:text-[#9BA8A1]">الحصيلة الشهرية التقريبية</dt>
                <dd className="font-mono text-base font-semibold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">
                  {plan.monthlyAyahs} آية
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-3.5">
                <dt className="text-sm text-[#5A635E] dark:text-[#9BA8A1]">عدد أيام الحفظ الفعلية</dt>
                <dd className="font-mono text-base font-semibold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">
                  {plan.totalStudyDays} يومًا
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-3.5">
                <dt className="text-sm text-[#5A635E] dark:text-[#9BA8A1]">المدة الكلية المتوقعة</dt>
                <dd className="font-mono text-base font-semibold text-[#1B5E4A] tabular-nums dark:text-[#4DA88A]">
                  {plan.totalWeeks} أسبوعًا (~{plan.totalMonths} شهر)
                </dd>
              </div>
            </dl>
          </div>

          <p className="mt-6 text-xs leading-6 text-[#6B746F] dark:text-[#86948C]">
            يمكنك حفظ خطتك محليًا في وضع الزائر أو مزامنتها تلقائيًا عند تسجيل الدخول إلى حسابك.
          </p>
        </div>
      </section>
    </div>
  );
}
