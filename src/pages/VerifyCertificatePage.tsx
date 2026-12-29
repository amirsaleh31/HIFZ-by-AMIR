import { AlertTriangle, Award, CheckCircle2, Printer, Search, ShieldAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  loadLocalCertificates,
  verifyCertificateCode,
  type CertificateVerificationResult,
} from '../lib/certificates';
import type { AppRoute } from '../types/navigation';

interface VerifyCertificatePageProps {
  onNavigate: (route: AppRoute) => void;
}

function readCodeFromHash(): string {
  const hash = window.location.hash;
  const idx = hash.indexOf('code=');
  if (idx === -1) return '';
  const raw = hash.slice(idx + 5).split('&')[0];
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

export function VerifyCertificatePage({ onNavigate }: VerifyCertificatePageProps) {
  const { user } = useAuth();
  const userId = user?.uid ?? null;

  const [codeInput, setCodeInput] = useState<string>(() => readCodeFromHash());
  const [result, setResult] = useState<CertificateVerificationResult | null>(() => {
    const initial = readCodeFromHash();
    return initial ? verifyCertificateCode(initial, userId) : null;
  });

  const savedCerts = useMemo(() => loadLocalCertificates(userId), [userId]);

  useEffect(() => {
    const fromHash = readCodeFromHash();
    if (fromHash) {
      setCodeInput(fromHash);
      setResult(verifyCertificateCode(fromHash, userId));
    }
  }, [userId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResult(verifyCertificateCode(codeInput, userId));
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-2xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">
          <Award className="h-4 w-4" aria-hidden="true" />
          <span>شهادات إتمام المقررات التعليمية</span>
        </p>
        <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
          التحقق من رمز الشهادة
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          أدخل رمز الشهادة بصيغة <span className="font-mono">HIFZ-XXXX-XXXX-XXXX</span> لفحص سلامته ومطابقته مع
          الشهادات المحفوظة على هذا الجهاز.
        </p>
      </header>

      <div className="mt-6 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-xs leading-6 text-[#5A4B32] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
        <p className="inline-flex items-center gap-1.5 font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
          <ShieldAlert className="h-4 w-4 text-[#9A6E1B]" aria-hidden="true" />
          <span>ملاحظة الأمانة التقنية</span>
        </p>
        <p className="mt-1">
          تعمل الشهادات حاليًا بنظام محلي مجاني دون خادم مركزي لتوقيع الشهادات؛ يفحص هذا النموذج صحة صيغة الرمز
          ومطابقة فحص السلامة الداخلي والسجل المحلي على جهازك فقط. ولا تُعد هذه الشهادة وثيقة أكاديمية معتمدة من جهة
          خارجية.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 flex flex-col gap-3 rounded-xl border border-[#DCE3EE] bg-white p-5 sm:flex-row sm:items-center dark:border-[#1F3350] dark:bg-[#0E1C31]"
      >
        <input
          type="text"
          dir="ltr"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          placeholder="HIFZ-XXXX-XXXX-XXXX"
          aria-label="رمز الشهادة"
          className="h-11 flex-1 rounded-lg border border-[#C5D0E0] bg-[#F0F4FA] px-4 font-mono text-sm uppercase tracking-wider text-[#0D1B2E] dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#F1F5FA]"
        />
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#12694D] px-6 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>تحقق الآن</span>
        </button>
      </form>

      {result && (
        <section
          role="status"
          className={`mt-6 rounded-xl border p-6 ${
            result.status === 'verified_local'
              ? 'border-[#12694D]/40 bg-[#EAF1F8] dark:border-[#5CC4A0]/40 dark:bg-[#172822]'
              : result.status === 'valid_checksum_not_on_device'
                ? 'border-amber-300 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/20'
                : 'border-red-300 bg-red-50/70 dark:border-red-900/50 dark:bg-red-950/20'
          }`}
        >
          <div className="flex items-start gap-3">
            {result.status === 'verified_local' ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#12694D] dark:text-[#7FD6B8]" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            )}
            <div className="flex-1">
              <p className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{result.messageAr}</p>
              <p className="mt-1 font-mono text-xs text-[#3E5168] dark:text-[#B8C7DB]">
                الرمز المفحوص: {result.normalizedCode || '—'}
              </p>

              {result.record && (
                <div className="mt-5 rounded-xl border-2 border-[#9A6E1B]/50 bg-white p-6 text-center dark:bg-[#0E1C31]">
                  <p className="text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">
                    HIFZ by AMIR – حِفْظ بواسطة أمير
                  </p>
                  <h2 className="mt-2 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    شهادة إتمام مقرر تعليمي
                  </h2>
                  <p className="mt-3 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
                    تُمنح لـ <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">{result.record.learnerName}</strong>
                  </p>
                  <p className="mt-1 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
                    لإتمامه مقرر: <strong className="text-[#12694D] dark:text-[#7FD6B8]">{result.record.courseTitleAr}</strong>
                  </p>
                  <p className="mt-2 text-xs text-[#52667D] dark:text-[#94A9C4]">
                    الدروس المكتملة: {result.record.completedLessons}/{result.record.totalLessons} · تاريخ الإصدار:{' '}
                    {result.record.issuedDateKey}
                  </p>
                  <p className="mt-3 font-mono text-xs font-semibold tracking-wider text-[#0D1B2E] dark:text-[#F1F5FA]">
                    {result.record.code}
                  </p>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="print:hidden mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#12694D] px-4 text-xs font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0] dark:text-[#7FD6B8]"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>طباعة الشهادة</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="mt-10 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            شهاداتك المحفوظة على هذا الجهاز ({savedCerts.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="text-xs font-medium text-[#12694D] cursor-pointer hover:underline dark:text-[#5CC4A0]"
          >
            الذهاب إلى المسارات والمقررات
          </button>
        </div>

        {savedCerts.length === 0 ? (
          <p className="mt-3 text-xs text-[#52667D] dark:text-[#94A9C4]">
            لا توجد شهادات مُصدرة على هذا الجهاز بعد. أكمل جميع الدروس المتاحة في أي مقرر لإصدار شهادتك.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#E4EAF3] dark:divide-[#182942]">
            {savedCerts.map((cert) => (
              <div key={cert.code} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{cert.courseTitleAr}</p>
                  <p className="mt-0.5 text-[#52667D] dark:text-[#94A9C4]">
                    {cert.learnerName} · {cert.issuedDateKey} · <span className="font-mono">{cert.code}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCodeInput(cert.code);
                    setResult(verifyCertificateCode(cert.code, userId));
                  }}
                  className="min-h-[34px] rounded-lg border border-[#12694D] px-3 text-xs font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0] dark:text-[#7FD6B8]"
                >
                  عرض والتحقق
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
