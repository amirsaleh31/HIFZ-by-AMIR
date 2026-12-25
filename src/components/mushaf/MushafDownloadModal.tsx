import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDrive,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getJuzNameAr,
  getJuzPageRange,
  type MushafMeta,
  type MushafPagesManifest,
} from '../../lib/mushaf-meta';
import {
  buildPageRangeList,
  clearMushafImageCache,
  estimatePagesBytes,
  fetchAndVerifyMushafPage,
  getCachedMushafPageNumbers,
  getMushafStorageUsage,
  isQuotaError,
  loadMushafDownloadState,
  saveMushafDownloadState,
  type MushafDownloadState,
} from '../../lib/mushaf-storage';
import {
  mushafCacheManager,
  type MushafBackgroundStatus,
} from '../../lib/mushaf-cache-manager';
import { formatBytesAr, getBrowserStorageEstimate } from '../../lib/offline-recitations';

interface MushafDownloadModalProps {
  open: boolean;
  meta: MushafMeta;
  manifest: MushafPagesManifest;
  currentPage: number;
  currentJuz: number;
  onClose: () => void;
  onCacheChanged: () => void;
}

type DownloadScope = 'juz' | 'range' | 'all';

export function MushafDownloadModal({
  open,
  meta,
  manifest,
  currentPage,
  currentJuz,
  onClose,
  onCacheChanged,
}: MushafDownloadModalProps) {
  const [scope, setScope] = useState<DownloadScope>('juz');
  const [selectedJuz, setSelectedJuz] = useState<number>(currentJuz);
  const [rangeStart, setRangeStart] = useState<number>(currentPage);
  const [rangeEnd, setRangeEnd] = useState<number>(Math.min(604, currentPage + 19));
  const [consentChecked, setConsentChecked] = useState<boolean>(false);

  const [usage, setUsage] = useState<{ pageCount: number; totalBytes: number }>({
    pageCount: 0,
    totalBytes: 0,
  });
  const [browserEst, setBrowserEst] = useState<{ usage: number | null; quota: number | null }>({
    usage: null,
    quota: null,
  });
  const [job, setJob] = useState<MushafDownloadState | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [autoCacheEnabled, setAutoCacheEnabled] = useState<boolean>(
    () => mushafCacheManager.getSnapshot().autoCacheEnabled,
  );
  const [bgStatus, setBgStatus] = useState<MushafBackgroundStatus>(
    () => mushafCacheManager.getSnapshot().status,
  );

  const pausedRef = useRef<boolean>(false);
  const cancelledRef = useRef<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);
  const runningRef = useRef<boolean>(false);

  const refreshStorageStats = useCallback(async () => {
    const [u, est, savedJob] = await Promise.all([
      getMushafStorageUsage(),
      getBrowserStorageEstimate(),
      loadMushafDownloadState(),
    ]);
    setUsage({ pageCount: u.pageCount, totalBytes: u.totalBytes });
    setBrowserEst(est);
    if (savedJob && !runningRef.current) {
      setJob(savedJob);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setSelectedJuz(currentJuz);
    void refreshStorageStats();
    return mushafCacheManager.subscribe((snap) => {
      setAutoCacheEnabled(snap.autoCacheEnabled);
      setBgStatus(snap.status);
      setUsage((prev) => {
        if (prev.pageCount !== snap.cachedCount) {
          void getMushafStorageUsage().then((u) => {
            setUsage({ pageCount: u.pageCount, totalBytes: u.totalBytes });
          });
          return { ...prev, pageCount: snap.cachedCount };
        }
        return prev;
      });
    });
  }, [open, currentJuz, refreshStorageStats]);

  const targetPages = useMemo(() => {
    if (scope === 'all') return buildPageRangeList(1, 604);
    if (scope === 'juz') {
      const { startPage, endPage } = getJuzPageRange(meta, selectedJuz);
      return buildPageRangeList(startPage, endPage);
    }
    return buildPageRangeList(rangeStart, rangeEnd);
  }, [scope, selectedJuz, rangeStart, rangeEnd, meta]);

  const estimatedBytes = useMemo(
    () => estimatePagesBytes(manifest, targetPages),
    [manifest, targetPages],
  );

  const runQueue = useCallback(
    async (pagesToFetch: number[], alreadyCompleted: number[] = []) => {
      if (runningRef.current) return;
      runningRef.current = true;
      pausedRef.current = false;
      cancelledRef.current = false;
      mushafCacheManager.setManualDownloadActive(true);
      setFeedback(null);

      const cachedSet = await getCachedMushafPageNumbers();
      const completedSet = new Set<number>(alreadyCompleted.filter((p) => cachedSet.has(p)));
      const failedSet = new Set<number>();
      let bytesDownloaded = estimatePagesBytes(manifest, Array.from(completedSet));
      const totalEstimatedBytes = estimatePagesBytes(manifest, pagesToFetch);

      const updateJob = async (partial: Partial<MushafDownloadState>) => {
        const next: MushafDownloadState = {
          status: 'downloading',
          requestedPages: pagesToFetch,
          completedPages: Array.from(completedSet).sort((a, b) => a - b),
          failedPages: Array.from(failedSet).sort((a, b) => a - b),
          currentPage: null,
          bytesDownloaded,
          totalEstimatedBytes,
          errorMessage: null,
          updatedAtIso: new Date().toISOString(),
          ...partial,
        };
        setJob(next);
        await saveMushafDownloadState(next);
      };

      await updateJob({ status: 'downloading' });

      try {
        for (const p of pagesToFetch) {
          if (cancelledRef.current) {
            await updateJob({ status: 'cancelled', currentPage: null });
            setFeedback({ type: 'ok', text: 'تم إلغاء التنزيل. الصفحات التي اكتمل التحقق منها محفوظة بأمان.' });
            return;
          }
          if (pausedRef.current) {
            await updateJob({ status: 'paused', currentPage: p });
            setFeedback({ type: 'ok', text: 'تم إيقاف التنزيل مؤقتًا. يمكنك الاستئناف في أي وقت.' });
            return;
          }

          if (cachedSet.has(p)) {
            completedSet.add(p);
            continue;
          }

          await updateJob({ status: 'downloading', currentPage: p });
          const controller = new AbortController();
          abortRef.current = controller;

          try {
            const saved = await fetchAndVerifyMushafPage(p, manifest, {
              signal: controller.signal,
              saveToIdb: true,
            });
            cachedSet.add(p);
            completedSet.add(p);
            bytesDownloaded += saved.sizeBytes;
            mushafCacheManager.notifyPageCached(p);
            if (completedSet.size % 5 === 0 || p === pagesToFetch[pagesToFetch.length - 1]) {
              onCacheChanged();
            }
          } catch (err) {
            if (cancelledRef.current || (err instanceof DOMException && err.name === 'AbortError' && pausedRef.current)) {
              continue;
            }
            if (isQuotaError(err)) {
              await updateJob({
                status: 'error',
                currentPage: p,
                errorMessage:
                  'امتلأت مساحة التخزين المتاحة في المتصفح. أُوقف التنزيل بأمان دون إتلاف الصفحات المحفوظة مسبقًا.',
              });
              setFeedback({
                type: 'err',
                text: 'المساحة غير كافية لإكمال التنزيل. الصفحات المحفوظة سابقًا سليمة، ويمكنك تفريغ جزء منها.',
              });
              return;
            }
            failedSet.add(p);
          } finally {
            abortRef.current = null;
          }
        }

        const hasFailed = failedSet.size > 0;
        const completeAllRequested = pagesToFetch.every((p) => completedSet.has(p));
        await updateJob({
          status: completeAllRequested && !hasFailed ? 'completed' : 'error',
          currentPage: null,
          errorMessage: hasFailed
            ? `تعذر تحميل أو التحقق من ${failedSet.size} صفحة. لم تُعلَّم كمكتملة؛ يمكنك إعادة المحاولة.`
            : null,
        });
        setFeedback(
          completeAllRequested && !hasFailed
            ? { type: 'ok', text: `اكتمل تحميل والتحقق من ${completedSet.size} صفحة للعمل بدون إنترنت.` }
            : { type: 'err', text: `تبقّت ${failedSet.size} صفحة لم تكتمل. اضغط «إعادة المحاولة» لاستكمالها.` },
        );
      } finally {
        runningRef.current = false;
        mushafCacheManager.setManualDownloadActive(false);
        onCacheChanged();
        void refreshStorageStats();
      }
    },
    [manifest, onCacheChanged, refreshStorageStats],
  );

  const handleStart = () => {
    if (!consentChecked) {
      setFeedback({ type: 'err', text: 'يرجى تأكيد الموافقة على تنزيل ملفات الصور إلى ذاكرة جهازك أولًا.' });
      return;
    }
    void runQueue(targetPages, []);
  };

  const handlePause = () => {
    pausedRef.current = true;
    abortRef.current?.abort();
  };

  const handleCancel = () => {
    cancelledRef.current = true;
    abortRef.current?.abort();
  };

  const handleResume = () => {
    if (!job || job.requestedPages.length === 0) return;
    void runQueue(job.requestedPages, job.completedPages);
  };

  const handleRetryFailed = () => {
    if (!job || job.failedPages.length === 0) return;
    void runQueue(job.failedPages, []);
  };

  const handleClearCache = async () => {
    if (runningRef.current) {
      handleCancel();
    }
    await clearMushafImageCache();
    mushafCacheManager.notifyCacheCleared();
    setJob(null);
    setFeedback({
      type: 'ok',
      text: 'تم مسح صور الصفحات المؤقتة فقط. بقيت علاماتك المرجعية وموضع قراءتك وملفات الصوت محفوظة بالكامل.',
    });
    onCacheChanged();
    void refreshStorageStats();
  };

  if (!open) return null;

  const isDownloading = job?.status === 'downloading';
  const progressPct =
    job && job.requestedPages.length > 0
      ? Math.round((job.completedPages.length / job.requestedPages.length) * 100)
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مدير تحميل صفحات المصحف للعمل بدون إنترنت"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#DFD9CB] bg-white shadow-2xl dark:border-[#2C3A34] dark:bg-[#141A18]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#EAE7DF] px-5 py-4 dark:border-[#25302C]">
          <div>
            <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              تحميل صفحات المصحف دون إنترنت
            </h2>
            <p className="mt-1 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
              منفصل تمامًا عن تحميلات الصوتيات · يتم التحقق من كل صفحة ببصمة رقمية قبل حفظها.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق مدير التحميل"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#4C5550] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#C5CFC9]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          {/* Storage Usage Card */}
          <div className="rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4 dark:border-[#28332F] dark:bg-[#111614]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                <HardDrive className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                <span>المساحة المستخدمة لصور المصحف</span>
              </span>
              <span className="font-mono text-xs font-semibold text-[#1B5E4A] dark:text-[#7ED3B6]">
                {usage.pageCount} / 604 صفحة · {formatBytesAr(usage.totalBytes)}
              </span>
            </div>
            {browserEst.quota !== null && (
              <p className="mt-1.5 text-[11px] text-[#6B746F] dark:text-[#8A9890]">
                إجمالي استخدام المتصفح: {formatBytesAr(browserEst.usage ?? 0)} من أصل{' '}
                {formatBytesAr(browserEst.quota)} متاحة تقريبًا.
              </p>
            )}
            <p className="mt-1 text-[11px] text-[#1B5E4A] dark:text-[#7ED3B6]">
              المصحف النصّي (Tanzil v1.1) والفهرس الكامل حجمهما ~1.58 MiB خام (~0.21 MiB مضغوطًا) ويعملان دون إنترنت تلقائيًا.
            </p>
            <p className="mt-1 text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">
              حجم الـ 604 صفحات المصوّرة الأصلية: <strong>157.33 MiB</strong> (164.97 MB) — تُحفَظ نسخة واحدة موثَّقة فقط داخل IndexedDB دون تكرار في ذاكرة الكاش للحفاظ على مساحة جهازك، وبالجودة الأصلية الكاملة (PNG شفافة 1200×1941) لوضوح جميع الحركات والنقاط وعلامات الوقف. لا يُحمَّل صوت القراء تلقائيًا أبدًا.
            </p>
            <p className="mt-1 text-[11px] text-[#6B746F] dark:text-[#8A9890]">
              ملاحظة تخزين: قد يحذف المتصفح الصور المؤقتة تلقائيًا إذا امتلأت ذاكرة الجهاز؛ عندها يبقى المصحف النصّي والعلامات المرجعية وتقدّم الحفظ محفوظًا بالكامل، ويمكنك إعادة تجهيز الصفحات من هنا في أي وقت.
            </p>
            <p className="mt-1 text-[11px] text-[#6B746F] dark:text-[#8A9890]">
              المصدر والترخيص: تُجلب الصور عبر مستودع{' '}
              <code className="font-mono text-[10px]">islamic-data-json</code> (غلاف MIT) مع تحقق Git Blob SHA-1 لكل صفحة؛ وتعود حقوق طبعة المصحف الشريف الأصلية لمجمع الملك فهد لطباعة المصحف الشريف.
            </p>
            {job?.completedPages && job.completedPages.length >= 604 && usage.pageCount < 604 && (
              <p className="mt-2 rounded-lg border border-[#B45309]/40 bg-[#FEF6EE] px-3 py-2 text-[11px] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]">
                تنبيه: يبدو أن المتصفح أزال بعض الصفحات المخزّنة مسبقًا لتوفير المساحة (المتوفر حاليًا {usage.pageCount} من 604). يمكنك استكمال الصفحات الناقصة بأمان من الزر بالأسفل.
              </p>
            )}
          </div>

          {/* Smart Background Pre-Caching Toggle */}
          <label className="flex items-start justify-between gap-3 rounded-xl border border-[#E5E2DA] bg-white p-3.5 text-xs cursor-pointer dark:border-[#28332F] dark:bg-[#18201D]">
            <span className="leading-6">
              <strong className="block text-[#1E2421] dark:text-[#EDF1EE]">
                تحميل تلقائي في الخلفية عند توفر الواي فاي
              </strong>
              <span className="text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">
                {bgStatus === 'paused_datasaver'
                  ? 'موقوف مؤقتًا لاحترام وضع توفير البيانات (يحمّل الصفحات المجاورة فقط).'
                  : bgStatus === 'paused_offline'
                    ? 'متوقف الآن لعدم وجود اتصال بالإنترنت وسيُستأنف تلقائيًا.'
                    : bgStatus === 'paused_slow'
                      ? 'متوقف مؤقتًا بسبب بطء الاتصال الحالي.'
                      : bgStatus === 'paused_quota'
                        ? 'متوقف مؤقتًا لامتلاء مساحة التخزين المتاحة في المتصفح.'
                        : bgStatus === 'completed'
                          ? 'جميع الصفحات الـ 604 محفوظة وموثقة للعمل دون إنترنت.'
                          : 'يحفظ الصفحات المجاورة فورًا ويكمل الباقي بهدوء وقت خمول المتصفح دون إبطاء التصفح.'}
              </span>
            </span>
            <input
              type="checkbox"
              checked={autoCacheEnabled}
              onChange={(e) => mushafCacheManager.setAutoCacheEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-[#1B5E4A]"
            />
          </label>

          {/* Scope Selector */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#1E2421] dark:text-[#EDF1EE]">اختر نطاق التحميل:</p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(
                [
                  { id: 'juz', label: 'جزء محدد' },
                  { id: 'range', label: 'نطاق صفحات' },
                  { id: 'all', label: 'المصحف كاملًا (604)' },
                ] as Array<{ id: DownloadScope; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isDownloading}
                  onClick={() => setScope(opt.id)}
                  className={`rounded-xl border px-2 py-2.5 font-medium cursor-pointer transition-colors disabled:opacity-50 ${
                    scope === opt.id
                      ? 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#7ED3B6]'
                      : 'border-[#E5E2DA] text-[#4C5550] hover:bg-[#FAF9F6] dark:border-[#28332F] dark:text-[#A3B0A9]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {scope === 'juz' && (
              <div className="flex items-center gap-2">
                <label htmlFor="dl-juz-select" className="text-xs text-[#4C5550] dark:text-[#A3B0A9]">
                  اختر الجزء:
                </label>
                <select
                  id="dl-juz-select"
                  value={selectedJuz}
                  disabled={isDownloading}
                  onChange={(e) => setSelectedJuz(Number(e.target.value))}
                  className="h-9 flex-1 rounded-lg border border-[#D4CFC3] bg-white px-2.5 text-xs dark:border-[#2E3B36] dark:bg-[#111614] dark:text-[#EDF1EE]"
                >
                  {meta.juzs.map((j) => (
                    <option key={j.juz} value={j.juz}>
                      {getJuzNameAr(j.juz)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scope === 'range' && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="dl-range-start" className="text-[#5A635E] dark:text-[#9BA8A1]">
                    من صفحة
                  </label>
                  <input
                    id="dl-range-start"
                    type="number"
                    min={1}
                    max={604}
                    disabled={isDownloading}
                    value={rangeStart}
                    onChange={(e) => setRangeStart(Math.max(1, Math.min(604, Number(e.target.value) || 1)))}
                    className="mt-1 h-9 w-full rounded-lg border border-[#D4CFC3] bg-white px-2.5 font-mono dark:border-[#2E3B36] dark:bg-[#111614] dark:text-[#EDF1EE]"
                  />
                </div>
                <div>
                  <label htmlFor="dl-range-end" className="text-[#5A635E] dark:text-[#9BA8A1]">
                    إلى صفحة
                  </label>
                  <input
                    id="dl-range-end"
                    type="number"
                    min={1}
                    max={604}
                    disabled={isDownloading}
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(Math.max(1, Math.min(604, Number(e.target.value) || 1)))}
                    className="mt-1 h-9 w-full rounded-lg border border-[#D4CFC3] bg-white px-2.5 font-mono dark:border-[#2E3B36] dark:bg-[#111614] dark:text-[#EDF1EE]"
                  />
                </div>
              </div>
            )}

            <p className="text-xs text-[#5A635E] dark:text-[#9BA8A1]">
              عدد الصفحات المختارة: <strong>{targetPages.length}</strong> صفحة · الحجم التقريبي:{' '}
              <strong className="font-mono">{formatBytesAr(estimatedBytes)}</strong>
            </p>
          </div>

          {/* Explicit Consent */}
          <label className="flex items-start gap-2.5 rounded-xl border border-[#DFD5C3] bg-[#FAF6EE] p-3 text-xs leading-6 text-[#5E4A24] cursor-pointer dark:border-[#4A3F2B] dark:bg-[#231E15] dark:text-[#E5C98A]">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-1 accent-[#1B5E4A]"
            />
            <span>
              أوافق صراحةً على تنزيل صور صفحات مصحف المدينة النبوية ({formatBytesAr(estimatedBytes)}) وحفظها
              محليًا داخل جهازى للاستخدام بدون إنترنت. لن يتم التحميل التلقائي دون هذا التأكيد.
            </span>
          </label>

          {/* Active Progress Panel */}
          {job && job.requestedPages.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[#E5E2DA] bg-white p-3.5 text-xs dark:border-[#28332F] dark:bg-[#18201D]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                  {job.status === 'completed' ? (
                    <CheckCircle2 className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  ) : job.status === 'error' ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  )}
                  <span>
                    {job.status === 'downloading'
                      ? `جاري تحميل والتحقق من صفحة ${job.currentPage ?? '—'}...`
                      : job.status === 'paused'
                        ? 'متوقف مؤقتًا'
                        : job.status === 'completed'
                          ? 'مكتمل وموثق بالكامل'
                          : job.status === 'cancelled'
                            ? 'تم الإلغاء'
                            : 'توقف التنزيل مع وجود صفحات لم تكتمل'}
                  </span>
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {job.completedPages.length} / {job.requestedPages.length} ({progressPct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEAE3] dark:bg-[#25302C]">
                <div
                  className="h-full bg-[#1B5E4A] transition-[width] duration-200 dark:bg-[#4DA88A]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {job.errorMessage && (
                <p className="text-[11px] text-[#8A5A17] dark:text-[#E5C98A]">{job.errorMessage}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {job.status === 'downloading' && (
                  <>
                    <button
                      type="button"
                      onClick={handlePause}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D4CFC3] px-3 font-medium cursor-pointer dark:border-[#2E3B36]"
                    >
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إيقاف مؤقت</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 px-3 font-medium text-red-700 cursor-pointer dark:border-red-900/50 dark:text-red-300"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إلغاء</span>
                    </button>
                  </>
                )}
                {(job.status === 'paused' || job.status === 'cancelled') && (
                  <button
                    type="button"
                    onClick={handleResume}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#1B5E4A] px-3 font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>استئناف</span>
                  </button>
                )}
                {job.failedPages.length > 0 && job.status !== 'downloading' && (
                  <button
                    type="button"
                    onClick={handleRetryFailed}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#9C7A3C] px-3 font-medium text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إعادة محاولة ({job.failedPages.length})</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {feedback && (
            <p
              role="status"
              className={`rounded-xl px-3.5 py-2.5 text-xs ${
                feedback.type === 'ok'
                  ? 'bg-[#EEF4F1] text-[#1B5E4A] dark:bg-[#192822] dark:text-[#7ED3B6]'
                  : 'bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
              }`}
            >
              {feedback.text}
            </p>
          )}

          {/* Licensing Note */}
          <p className="text-[11px] leading-5 text-[#6B746F] dark:text-[#8A9890]">
            مصدر الصور: مستودع <strong>islamic-data-json</strong> (رخصة المستودع MIT). الحقوق الأصلية
            لطبعة مصحف المدينة النبوية تعود لمجمع الملك فهد لطباعة المصحف الشريف.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE7DF] bg-[#FAF9F6] px-5 py-3 dark:border-[#25302C] dark:bg-[#111614]">
          <button
            type="button"
            onClick={() => void handleClearCache()}
            disabled={usage.pageCount === 0 && !job}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-medium text-red-700 cursor-pointer hover:bg-red-50 disabled:opacity-40 dark:border-red-900/50 dark:text-red-300 dark:hover:bg-red-950/30"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>مسح صور الصفحات فقط</span>
          </button>

          <button
            type="button"
            disabled={isDownloading || !consentChecked}
            onClick={handleStart}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1B5E4A] px-5 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] disabled:opacity-50 dark:bg-[#2F7D63]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>بدء التحميل والتحقق</span>
          </button>
        </div>
      </div>
    </div>
  );
}
