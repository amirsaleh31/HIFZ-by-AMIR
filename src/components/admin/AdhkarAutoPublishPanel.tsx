import { AlertTriangle, CheckCircle2, ExternalLink, HelpCircle, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { isAllowedOfficialUrl } from '../../data/trustedIslamicSources';
import type { ContentReviewDecision } from '../../lib/content-governance';
import {
  getAllDhikrWithResolution,
  type DhikrCatalogWithResolution,
} from '../../lib/dhikr-journey';
import { DHIKR_VERIFICATION_STATUS_LABELS_AR } from '../../lib/dhikr-verification';

type PanelFilter = 'auto_published' | 'unverified' | 'needs_review' | 'all';

interface AdhkarAutoPublishPanelProps {
  decisions: Record<string, ContentReviewDecision>;
}

export function AdhkarAutoPublishPanel({ decisions }: AdhkarAutoPublishPanelProps) {
  const [filter, setFilter] = useState<PanelFilter>('auto_published');
  const rows = useMemo(() => getAllDhikrWithResolution(decisions), [decisions]);

  const stats = useMemo(() => {
    let autoPublished = 0;
    let manuallyApproved = 0;
    let unverified = 0;
    let needsReview = 0;
    for (const r of rows) {
      if (r.publish.state === 'auto_published') autoPublished += 1;
      else if (r.publish.state === 'manually_approved') manuallyApproved += 1;
      else if (r.publish.state === 'held_unverified') unverified += 1;
      else needsReview += 1;
    }
    return { autoPublished, manuallyApproved, unverified, needsReview, total: rows.length };
  }, [rows]);

  const filteredRows = useMemo<DhikrCatalogWithResolution[]>(() => {
    if (filter === 'all') return rows;
    if (filter === 'auto_published') {
      return rows.filter(
        (r) => r.publish.state === 'auto_published' || r.publish.state === 'manually_approved',
      );
    }
    if (filter === 'unverified') {
      return rows.filter((r) => r.publish.state === 'held_unverified');
    }
    return rows.filter(
      (r) =>
        r.publish.state === 'held_needs_review' ||
        r.publish.state === 'manually_held' ||
        r.publish.state === 'manually_rejected',
    );
  }, [rows, filter]);

  return (
    <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
        <div>
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            <ShieldCheck className="h-6 w-6 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
            <span>قسم الأذكار: التوثيق والنشر التلقائي</span>
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
            لا تُشترط موافقتك اليدوية لنشر الذكر الذي استوفى شروط التوثيق الآلي من مصدر أولي موثوق (القرآن من Tanzil v1.1،
            أو حديث صحيح/حسن بالكتاب والرقم والراوي والدرجة ورابط التحقق). تُحفظ العناصر غير المتحقَّق منها أو الضعيفة أو
            المختلف في درجتها محجوبة للمراجعة دون حذف.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#EAF4EF] px-3 py-1.5 text-[#0D523C] dark:bg-[#172B24] dark:text-[#A7DEC9]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>منشور تلقائيًا: {stats.autoPublished}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FBEAE9] px-3 py-1.5 text-[#8A2C27] dark:bg-[#2D1817] dark:text-[#F4A7A3]">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تعذر التحقق: {stats.unverified}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FAF3E6] px-3 py-1.5 text-[#705320] dark:bg-[#282013] dark:text-[#E7CE98]">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تحتاج مراجعة: {stats.needsReview}</span>
          </span>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            ['auto_published', `المنشورة تلقائيًا (${stats.autoPublished + stats.manuallyApproved})`],
            ['unverified', `تعذر التحقق منها (${stats.unverified})`],
            ['needs_review', `تحتاج مراجعة لاحقًا (${stats.needsReview})`],
            ['all', `جميع الأذكار (${stats.total})`],
          ] as Array<[PanelFilter, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-[36px] rounded-lg border px-3.5 text-xs font-medium cursor-pointer ${
              filter === key
                ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#1B7D5D] dark:bg-[#1B7D5D]'
                : 'border-[#C5D0E0] bg-[#F5F7FB] text-[#2B3F56] dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#D2DCE9]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5 max-h-[560px] space-y-3 overflow-y-auto pl-1">
        {filteredRows.map((item) => {
          const v = item.verification;
          const safeUrl = v && isAllowedOfficialUrl(v.verificationUrl) ? v.verificationUrl : null;
          const badgeClass = item.publish.visible
            ? 'bg-[#EAF4EF] text-[#0D523C] dark:bg-[#172B24] dark:text-[#A7DEC9]'
            : item.publish.state === 'held_unverified'
              ? 'bg-[#FBEAE9] text-[#8A2C27] dark:bg-[#2D1817] dark:text-[#F4A7A3]'
              : 'bg-[#FAF3E6] text-[#705320] dark:bg-[#282013] dark:text-[#E7CE98]';

          return (
            <div
              key={item.id}
              className="rounded-xl border border-[#E4EAF3] bg-[#FCFBFA] p-4 text-xs dark:border-[#182942] dark:bg-[#0B1728]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-[#9A6E1B] dark:text-[#E9CD8C]">
                    <span className="font-mono">{item.id}</span> ·{' '}
                    {item.legacySource === 'kids_adhkar' ? 'سجل أصلي محفوظ' : 'إضافة موثقة كاملة النص'}
                  </p>
                  <h3 className="mt-0.5 text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    {item.titleAr}
                  </h3>
                </div>
                <span className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${badgeClass}`}>
                  {v ? DHIKR_VERIFICATION_STATUS_LABELS_AR[v.status] : 'غير مصنف'}
                </span>
              </div>

              <p className="mt-2 rounded-lg border border-[#E4EAF3] bg-white px-3 py-2 text-xs leading-6 text-[#0D1B2E] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#E2EBF5]">
                {item.quranRef ? `[آية قرآنية تُعرض حرفيًا من Tanzil v1.1: ${item.quranRef.label}]` : item.textAr}
              </p>

              <div className="mt-2.5 grid gap-1 text-[11px] leading-5 text-[#455A72] sm:grid-cols-2 dark:text-[#A9BCD4]">
                <p>
                  <strong>المصدر والكتاب:</strong> {v?.sourceBookAr ?? item.sourceRef}
                </p>
                <p>
                  <strong>الرقم / الموضع:</strong> {v?.referenceNumberAr ?? '—'}
                </p>
                {v?.narratorAr && (
                  <p>
                    <strong>الراوي:</strong> {v.narratorAr}
                  </p>
                )}
                <p>
                  <strong>درجة الحديث / الثبوت:</strong> {v?.gradeAr ?? '—'}
                </p>
                <p className="sm:col-span-2">
                  <strong>{item.publish.visible ? 'سبب النشر التلقائي:' : 'سبب الحجب:'}</strong>{' '}
                  {item.publish.reasonAr}
                </p>
                {safeUrl && (
                  <p className="sm:col-span-2">
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#12694D] hover:underline dark:text-[#7FD6B8]"
                    >
                      <span>التحقق من المصدر ({v?.verificationSourceNameAr})</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
