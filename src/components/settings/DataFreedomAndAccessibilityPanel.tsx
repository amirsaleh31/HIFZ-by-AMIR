import { Accessibility, CheckCircle2, Download, ShieldAlert, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  loadAccessibilityPrefs,
  saveAccessibilityPrefs,
  type AccessibilityFontScale,
  type AccessibilityPrefs,
} from '../../lib/accessibility-prefs';
import {
  applyValidatedBackupToLocalStorage,
  buildLocalBackupPayload,
  downloadBackupJsonFile,
  previewBackupDiff,
  verifyAndParseBackupJson,
  type BackupDiffPreview,
  type HifzBackupPayload,
} from '../../lib/data-freedom';
import { DATA_RESTORED_EVENT, listStoredHifzKeys } from '../../lib/local-data-isolation';

interface DataFreedomAndAccessibilityPanelProps {
  userId: string | null;
}

export function DataFreedomAndAccessibilityPanel({
  userId,
}: DataFreedomAndAccessibilityPanelProps) {
  const [a11y, setA11y] = useState<AccessibilityPrefs>(() => loadAccessibilityPrefs(userId));
  const [a11yFeedback, setA11yFeedback] = useState<string>('');

  const [exportBusy, setExportBusy] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [pendingPayload, setPendingPayload] = useState<HifzBackupPayload | null>(null);
  const [diffPreview, setDiffPreview] = useState<BackupDiffPreview | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const syncPrefs = () => setA11y(loadAccessibilityPrefs(userId));
    syncPrefs();
    window.addEventListener(DATA_RESTORED_EVENT, syncPrefs);
    return () => window.removeEventListener(DATA_RESTORED_EVENT, syncPrefs);
  }, [userId]);

  const updateA11y = (patch: Partial<AccessibilityPrefs>) => {
    const next = saveAccessibilityPrefs(userId, patch);
    setA11y(next);
    setA11yFeedback('تم تطبيق وحفظ إعدادات الراحة وإمكانية الوصول فورًا.');
  };

  const handleExportBackup = async () => {
    setExportBusy(true);
    setBackupFeedback(null);
    try {
      const payload = await buildLocalBackupPayload(userId);
      downloadBackupJsonFile(payload);
      setBackupFeedback({
        type: 'ok',
        text: `تم تصدير ${payload.entryCount} سجل محلي في ملف JSON موثّق ببصمة SHA-256.`,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذّر تصدير النسخة الاحتياطية حاليًا.',
      });
    } finally {
      setExportBusy(false);
    }
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBackupFeedback(null);
    setPendingPayload(null);
    setDiffPreview(null);

    try {
      const rawText = await file.text();
      const validation = await verifyAndParseBackupJson(rawText);
      if (!validation.ok || !validation.payload) {
        setBackupFeedback({
          type: 'err',
          text: validation.errorAr || 'ملف النسخة الاحتياطية غير صالح.',
        });
        return;
      }
      const existingKeys = listStoredHifzKeys();
      const preview = previewBackupDiff(validation.payload, existingKeys, userId);
      setPendingPayload(validation.payload);
      setDiffPreview(preview);
      setBackupFeedback({
        type: 'ok',
        text: 'تم التحقق من سلامة الملف وبصمة SHA-256 بنجاح. اختر طريقة الاستيراد أدناه.',
      });
    } catch {
      setBackupFeedback({
        type: 'err',
        text: 'تعذر قراءة الملف المحدد. تأكد أنه ملف JSON سليم.',
      });
    }
  };

  const handleApplyRestore = (mode: 'merge' | 'replace') => {
    if (!pendingPayload) return;
    const res = applyValidatedBackupToLocalStorage(pendingPayload, mode, userId);
    setPendingPayload(null);
    setDiffPreview(null);
    setBackupFeedback({
      type: 'ok',
      text: `تمت الاستعادة وتحديث الواجهة تلقائيًا: حُفظ ${res.appliedCount} سجل${res.skippedCount > 0 ? ` وتُخطّي ${res.skippedCount}` : ''}.`,
    });
  };

  const fontOptions: Array<{ id: AccessibilityFontScale; labelAr: string }> = [
    { id: 'normal', labelAr: 'عادي' },
    { id: 'large', labelAr: 'كبير' },
    { id: 'xlarge', labelAr: 'كبير جدًا' },
  ];

  return (
    <>
      {/* Section 6: Accessibility, Elder-Friendly & Calm Focus */}
      <section
        aria-labelledby="settings-a11y-heading"
        className="rounded-2xl border border-[#DCE3EE] bg-white p-5 sm:p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]"
      >
        <div className="mb-4 flex items-center gap-2.5 border-b border-[#ECEAE3] pb-3.5 dark:border-[#182942]">
          <Accessibility className="h-4.5 w-4.5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <h2
            id="settings-a11y-heading"
            className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]"
          >
            6. إمكانية الوصول ووضع الراحة وكبار السن
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <span className="block text-sm font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">
              حجم الخط العام داخل المنصة
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="حجم الخط العام">
              {fontOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateA11y({ fontScale: opt.id })}
                  className={`min-h-[42px] rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                    a11y.fontScale === opt.id
                      ? 'border-[#12694D] bg-[#E9F5F0] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#112F29] dark:text-[#9BE2C8]'
                      : 'border-[#C5D0E0] bg-[#F5F7FB] text-[#3E5168] dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#B8C7DB]'
                  }`}
                >
                  {opt.labelAr}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                key: 'highContrast' as const,
                title: 'تباين عالٍ',
                desc: 'يعزز وضوح الحدود والنصوص لقراءة مريحة.',
                checked: a11y.highContrast,
              },
              {
                key: 'elderFriendlyMode' as const,
                title: 'وضع كبار السن',
                desc: 'أزرار أكبر وتباعد أوضح يسهل الضغط والقراءة.',
                checked: a11y.elderFriendlyMode,
              },
              {
                key: 'calmFocusMode' as const,
                title: 'وضع التركيز الهادئ',
                desc: 'يخفي العناصر التزيينية الثانوية لتصفّح أهدأ.',
                checked: a11y.calmFocusMode,
              },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                role="switch"
                aria-checked={item.checked}
                onClick={() => updateA11y({ [item.key]: !item.checked })}
                className={`rounded-xl border p-3.5 text-right cursor-pointer transition-colors ${
                  item.checked
                    ? 'border-[#12694D] bg-[#E9F5F0] text-[#0D523C] dark:border-[#5CC4A0] dark:bg-[#112F29] dark:text-[#9BE2C8]'
                    : 'border-[#DCE3EE] bg-[#F8FAFC] text-[#0D1B2E] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#F1F5FA]'
                }`}
              >
                <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                  <span>{item.title}</span>
                  <span className="text-[11px] font-medium">
                    {item.checked ? 'مفعّل' : 'متوقف'}
                  </span>
                </span>
                <span className="mt-1 block text-xs leading-relaxed opacity-85">{item.desc}</span>
              </button>
            ))}
          </div>

          {a11yFeedback && (
            <p role="status" className="text-xs text-[#12694D] dark:text-[#7FD6B8]">
              {a11yFeedback}
            </p>
          )}
        </div>
      </section>

      {/* Section 7: Data Freedom (Export / Import Backup) */}
      <section
        aria-labelledby="settings-backup-heading"
        className="rounded-2xl border border-[#DCE3EE] bg-white p-5 sm:p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]"
      >
        <div className="mb-4 flex items-center gap-2.5 border-b border-[#ECEAE3] pb-3.5 dark:border-[#182942]">
          <Download className="h-4.5 w-4.5 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
          <h2
            id="settings-backup-heading"
            className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]"
          >
            7. حرية البيانات والنسخ الاحتياطي (JSON + SHA-256)
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-[#52667D] dark:text-[#94A9C4]">
          بياناتك ملكٌ لك دائمًا. يمكنك تصدير نسخة احتياطية كاملة من تقدمك المحلي (الحفظ، المراجعة،
          الأذكار، الإعدادات، المفضلة) بصيغة JSON محمية ببصمة تحقق SHA-256، أو استيراد نسخة سابقة
          بعد التحقق من سلامتها قبل أي كتابة.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exportBusy}
            onClick={() => void handleExportBackup()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F2744] px-4 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 dark:bg-[#D8AD54] dark:text-[#07111F]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exportBusy ? 'جارٍ التصدير...' : 'تصدير نسخة احتياطية (JSON)'}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#C5D0E0] px-4 text-xs font-semibold cursor-pointer hover:bg-[#EEF2F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>استيراد نسخة احتياطية</span>
          </button>
        </div>

        {backupFeedback && (
          <div
            role="status"
            className={`mt-4 flex items-start gap-2 rounded-xl border p-3.5 text-xs ${
              backupFeedback.type === 'ok'
                ? 'border-[#12694D]/30 bg-[#E9F5F0] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#112F29] dark:text-[#9BE2C8]'
                : 'border-[#B42318]/30 bg-[#FEF3F2] text-[#912018] dark:border-[#F97066]/40 dark:bg-[#2D1816] dark:text-[#FDA29B]'
            }`}
          >
            {backupFeedback.type === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{backupFeedback.text}</span>
          </div>
        )}

        {pendingPayload && diffPreview && (
          <div className="mt-4 space-y-3 rounded-xl border border-[#9A6E1B]/40 bg-[#FAF6EC] p-4 text-xs dark:border-[#D8AD54]/45 dark:bg-[#231D12]">
            <p className="font-bold text-[#7A5411] dark:text-[#F0D89C]">
              معاينة الاستيراد قبل الحفظ:
            </p>
            <p className="text-[#5C4419] tabular-nums dark:text-[#E5CFA0]">
              إجمالي السجلات المطابقة لحسابك في الملف: {diffPreview.incomingKeysCount} · جديدة:{' '}
              {diffPreview.newKeysCount} · متداخلة مع بيانات حالية: {diffPreview.overlappingKeysCount}
              {diffPreview.skippedForeignKeysCount > 0
                ? ` · تُستثنى لكونها تخص حسابًا آخر: ${diffPreview.skippedForeignKeysCount}`
                : ''}
            </p>
            <ul className="space-y-1 text-[11px] leading-relaxed text-[#5C4419]/90 dark:text-[#E5CFA0]/90">
              <li>• <strong>الدمج الآمن:</strong> يضيف السجلات غير الموجودة فقط ولا يغيّر بياناتك الحالية.</li>
              <li>• <strong>الاستبدال:</strong> يحدّث السجلات المتداخلة بقيم الملف مع إبقاء بيانات الحسابات الأخرى محمية.</li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleApplyRestore('merge')}
                className="inline-flex min-h-[38px] items-center rounded-lg bg-[#12694D] px-4 font-semibold text-white cursor-pointer dark:bg-[#1B7D5D]"
              >
                دمج السجلات الجديدة فقط (آمن)
              </button>
              <button
                type="button"
                onClick={() => handleApplyRestore('replace')}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-[#9A6E1B] px-4 font-semibold text-[#7A5411] cursor-pointer dark:border-[#E0BC6D] dark:text-[#F0D89C]"
              >
                استبدال السجلات المتداخلة
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingPayload(null);
                  setDiffPreview(null);
                }}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-[#C5D0E0] bg-white px-3 text-[#3E5168] cursor-pointer dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#B8C7DB]"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
