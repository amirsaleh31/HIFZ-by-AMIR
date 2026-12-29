import { BookOpen, CornerDownLeft, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchContentReviewDecisions, type ContentReviewDecision } from '../../lib/content-governance';
import {
  buildStaticSearchIndex,
  SEARCH_CATEGORY_LABELS,
  searchGlobalIndex,
  type GlobalSearchCategory,
  type GlobalSearchResult,
} from '../../lib/global-search';
import { loadVerifiedQuran, type QuranBundle } from '../../lib/quran-loader';
import type { AppRoute } from '../../types/navigation';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
  onOpenMemorize: (surah: number, ayah: number) => void;
  onOpenTafsir: (surah: number, ayah: number) => void;
  onSelectReciter: (reciterId: string) => void;
}

const QUICK_QUERIES = [
  '2:255',
  'سورة الكهف',
  'صحيح البخاري',
  'التفسير الميسر',
  'أحكام النون',
  'الحصري',
  'الجزء 30',
  'الهجرة',
];

export function GlobalSearchModal({
  open,
  onClose,
  onNavigate,
  onOpenMemorize,
  onOpenTafsir,
  onSelectReciter,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GlobalSearchCategory>('all');
  const [activeIdx, setActiveIdx] = useState(0);
  const [quranBundle, setQuranBundle] = useState<QuranBundle | null>(null);
  const [quranLoading, setQuranLoading] = useState(false);
  const [quranError, setQuranError] = useState<string | null>(null);
  const [reviewDecisions, setReviewDecisions] = useState<Record<string, ContentReviewDecision>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => inputRef.current?.focus(), 20);
    setActiveIdx(0);

    if (!quranBundle && !quranLoading) {
      setQuranLoading(true);
      setQuranError(null);
      loadVerifiedQuran()
        .then((state) => setQuranBundle(state.bundle))
        .catch((err) =>
          setQuranError(err instanceof Error ? err.message : 'تعذر التحقق من النص القرآني للبحث حاليًا.'),
        )
        .finally(() => setQuranLoading(false));
    }

    fetchContentReviewDecisions()
      .then((map) => setReviewDecisions(map))
      .catch(() => {});
  }, [open, quranBundle, quranLoading]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const staticIndex = useMemo(() => buildStaticSearchIndex(reviewDecisions), [reviewDecisions]);

  const results = useMemo(
    () =>
      searchGlobalIndex({
        query,
        category,
        staticIndex,
        quranBundle,
        maxResults: 45,
      }),
    [query, category, staticIndex, quranBundle],
  );

  useEffect(() => {
    setActiveIdx(0);
  }, [query, category]);

  if (!open) return null;

  const activateResult = (item: GlobalSearchResult) => {
    if (item.action.kind === 'route') {
      onNavigate(item.action.route);
    } else if (item.action.kind === 'reciter') {
      onSelectReciter(item.action.reciterId);
    } else if (item.action.kind === 'quran') {
      if (item.action.openAs === 'tafsir') onOpenTafsir(item.action.surah, item.action.ayah);
      else onOpenMemorize(item.action.surah, item.action.ayah);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (results.length === 0 ? 0 : (prev + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (results.length === 0 ? 0 : (prev - 1 + results.length) % results.length));
    } else if (e.key === 'Enter' && results[activeIdx]) {
      e.preventDefault();
      activateResult(results[activeIdx]);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="البحث الشامل في HIFZ by AMIR"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#07111F]/65 px-3 pt-10 sm:pt-16 pb-6 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DCE3EE] bg-white shadow-2xl dark:border-[#1F3350] dark:bg-[#0E1C31]"
      >
        {/* Input Row */}
        <div className="flex items-center gap-2.5 border-b border-[#E6ECF4] px-4 py-3.5 dark:border-[#182942]">
          <Search className="h-5 w-5 shrink-0 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن آية، سورة، 2:255، قارئ، حديث، تفسير، سيرة، تجويد، قسم..."
            className="h-10 min-w-0 flex-1 bg-transparent text-sm sm:text-base text-[#0D1B2E] placeholder:text-[#7A8EA6] focus:outline-none dark:text-[#F1F5FA] dark:placeholder:text-[#6F86A4]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="مسح البحث"
              className="rounded-lg p-1.5 text-[#5A6E85] hover:bg-[#EEF2F7] cursor-pointer dark:text-[#8DA3BF] dark:hover:bg-[#162B4A]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة البحث"
            className="rounded-lg border border-[#DCE3EE] px-2.5 py-1.5 text-xs font-medium text-[#3E5168] cursor-pointer hover:bg-[#EEF2F7] dark:border-[#1F3350] dark:text-[#B8C7DB] dark:hover:bg-[#162B4A]"
          >
            إغلاق
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="hifz-scroll flex gap-1.5 overflow-x-auto border-b border-[#E6ECF4] bg-[#F5F7FB] px-3 py-2 dark:border-[#182942] dark:bg-[#0B1728]">
          {SEARCH_CATEGORY_LABELS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#102A43] text-white dark:bg-[#D8AD54] dark:text-[#07111F]'
                    : 'text-[#3E5168] hover:bg-[#E5ECF4] dark:text-[#B8C7DB] dark:hover:bg-[#142640]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Results Area */}
        <div className="hifz-scroll flex-1 overflow-y-auto p-3 sm:p-4">
          {quranError && (
            <p className="mb-3 rounded-xl border border-[#D8AD54]/60 bg-[#FDF6E7] px-3 py-2 text-xs text-[#6F4E11] dark:bg-[#231B0E] dark:text-[#F3DC9E]">
              {quranError} — البحث في بقية أقسام الموقع ما زال متاحًا.
            </p>
          )}

          {!query.trim() ? (
            <div className="space-y-4 py-2">
              <p className="text-xs font-semibold text-[#5A6E85] dark:text-[#8DA3BF]">
                جرّب البحث السريع عن:
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_QUERIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuery(q)}
                    className="rounded-lg border border-[#DCE3EE] bg-[#F5F7FB] px-3 py-1.5 text-xs font-medium text-[#102A43] cursor-pointer hover:border-[#B4842A] hover:text-[#9A6E1B] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#D9E3F0] dark:hover:border-[#E0BC6D]"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] p-4 text-xs leading-6 text-[#3E5168] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#B8C7DB]">
                يمكنك كتابة اسم سورة، أو كلمة من أي آية، أو رقم مثل <strong className="font-mono">2:255</strong>، أو
                اسم قارئ أو كتاب حديث أو تفسير أو درس سيرة أو تجويد. تلتزم نتائج القرآن بنص Tanzil v1.1 الموثق، ولا
                تظهر في البحث أي مواد دينية غير معتمدة بشريًا.
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-[#7A8EA6]" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">
                {quranLoading ? 'جاري تحميل فهرس الآيات الموثق...' : 'لا توجد نتائج مطابقة لبحثك'}
              </p>
              <p className="mt-1 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
                جرّب كلمة أقصر أو غيّر التصنيف إلى «الكل».
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {results.map((item, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <li key={item.id}>
                    <div
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => activateResult(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          activateResult(item);
                        }
                      }}
                      className={`rounded-xl border p-3.5 text-right transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#B4842A] bg-[#F0F4FA] dark:border-[#D8AD54] dark:bg-[#142640]'
                          : 'border-[#E6ECF4] bg-white hover:bg-[#F5F7FB] dark:border-[#182942] dark:bg-[#0E1C31] dark:hover:bg-[#122238]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold text-[#9A6E1B] dark:text-[#E0BC6D]">
                            {item.categoryLabelAr}
                          </p>
                          <h3 className="mt-0.5 text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                            {item.title}
                          </h3>
                          {item.arabicVerseText ? (
                            <p
                              className="mt-2 font-quran text-lg sm:text-xl leading-[2.2] text-[#0D1B2E] dark:text-[#F1F5FA]"
                              dir="rtl"
                            >
                              {item.arabicVerseText}
                            </p>
                          ) : (
                            <p className="mt-0.5 line-clamp-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                        <CornerDownLeft
                          className="mt-1 h-4 w-4 shrink-0 text-[#7A8EA6]"
                          aria-hidden="true"
                        />
                      </div>

                      {item.category === 'quran' && item.surah && item.ayah && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenMemorize(item.surah!, item.ayah!);
                              onClose();
                            }}
                            className="rounded-lg bg-[#147A58] px-3 py-1 text-[11px] font-medium text-white cursor-pointer hover:bg-[#0E6246] dark:bg-[#1D946C]"
                          >
                            فتح في الحفظ
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTafsir(item.surah!, item.ayah!);
                              onClose();
                            }}
                            className="rounded-lg border border-[#C5D0E0] bg-white px-3 py-1 text-[11px] font-medium text-[#102A43] cursor-pointer hover:bg-[#EEF2F7] dark:border-[#2C466B] dark:bg-[#0B1728] dark:text-[#E0BC6D]"
                          >
                            عرض التفسير
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Hint */}
        <div className="flex items-center justify-between border-t border-[#E6ECF4] bg-[#F5F7FB] px-4 py-2 text-[11px] text-[#5A6E85] dark:border-[#182942] dark:bg-[#0B1728] dark:text-[#8DA3BF]">
          <span>استخدم ↑ ↓ للتنقل و Enter للفتح</span>
          <span className="font-mono tabular-nums">{quranLoading ? 'جاري تحميل المصحف...' : `${results.length} نتيجة`}</span>
        </div>
      </div>
    </div>
  );
}
