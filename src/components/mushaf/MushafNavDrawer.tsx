import { Bookmark, BookOpen, Hash, Layers, List, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  clampMushafPage,
  getJuzNameAr,
  getSurahStartPage,
  type MushafMeta,
} from '../../lib/mushaf-meta';
import type { MushafBookmark } from '../../lib/mushaf-storage';
import type { QuranSurah } from '../../lib/quran-loader';
import { formatAyahCount, formatRevelationTypeAr } from '../../lib/arabic-format';

type NavTab = 'surahs' | 'juzs' | 'hizbs' | 'page' | 'bookmarks';

interface MushafNavDrawerProps {
  open: boolean;
  meta: MushafMeta;
  surahs: QuranSurah[];
  currentPage: number;
  bookmarks: MushafBookmark[];
  onClose: () => void;
  onJumpToPage: (page: number, target?: { surah: number; ayah: number }) => void;
  onDeleteBookmark: (id: string) => void;
}

export function MushafNavDrawer({
  open,
  meta,
  surahs,
  currentPage,
  bookmarks,
  onClose,
  onJumpToPage,
  onDeleteBookmark,
}: MushafNavDrawerProps) {
  const [tab, setTab] = useState<NavTab>('surahs');
  const [surahQuery, setSurahQuery] = useState('');
  const [pageInput, setPageInput] = useState<string>(String(currentPage));

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        String(s.number) === q,
    );
  }, [surahQuery, surahs]);

  if (!open) return null;

  const tabs: Array<{ id: NavTab; label: string; icon: typeof List }> = [
    { id: 'surahs', label: 'السور', icon: List },
    { id: 'juzs', label: 'الأجزاء', icon: Layers },
    { id: 'hizbs', label: 'الأحزاب', icon: BookOpen },
    { id: 'page', label: 'الصفحة', icon: Hash },
    { id: 'bookmarks', label: `العلامات (${bookmarks.length})`, icon: Bookmark },
  ];

  const handleGoPage = (e: React.FormEvent) => {
    e.preventDefault();
    const num = clampMushafPage(Number(pageInput));
    onJumpToPage(num);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="فهرس المصحف الشريف"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-start bg-black/45 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
        className="flex h-full w-full max-w-md flex-col border-l border-[#E5E2DA] bg-white shadow-2xl dark:border-[#28332F] dark:bg-[#141A18]"
      >
        <div className="flex items-center justify-between border-b border-[#EAE7DF] px-4 py-3.5 dark:border-[#25302C]">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              فهرس المصحف الشريف
            </h2>
            <p className="text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">
              114 سورة · 30 جزءًا · 60 حزبًا · 604 صفحات
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الفهرس"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#4C5550] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#C5CFC9] dark:hover:bg-[#1E2724]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#EAE7DF] bg-[#FAF9F6] px-3 py-2 dark:border-[#25302C] dark:bg-[#111614]">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#1B5E4A] text-white dark:bg-[#2F7D63]'
                    : 'text-[#4C5550] hover:bg-[#ECEAE3] dark:text-[#A3B0A9] dark:hover:bg-[#1F2B26]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {tab === 'surahs' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-3 dark:border-[#2E3B36] dark:bg-[#111614]">
                <Search className="h-4 w-4 shrink-0 text-[#6B746F]" aria-hidden="true" />
                <input
                  type="text"
                  value={surahQuery}
                  onChange={(e) => setSurahQuery(e.target.value)}
                  placeholder="ابحث باسم السورة أو رقمها..."
                  className="h-10 min-w-0 flex-1 bg-transparent text-sm text-[#1E2421] focus:outline-none dark:text-[#EDF1EE]"
                />
              </div>
              <ul className="space-y-1.5">
                {filteredSurahs.map((s) => {
                  const startPage = getSurahStartPage(meta, s.number);
                  return (
                    <li key={s.number}>
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToPage(startPage, { surah: s.number, ayah: 1 });
                          onClose();
                        }}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-right cursor-pointer transition-colors ${
                          startPage === currentPage
                            ? 'border-[#1B5E4A] bg-[#EEF4F1] dark:border-[#4DA88A] dark:bg-[#192822]'
                            : 'border-[#EAE7DF] hover:bg-[#FAF9F6] dark:border-[#25302C] dark:hover:bg-[#1B2420]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF4F1] font-mono text-xs font-semibold text-[#1B5E4A] dark:bg-[#1D2D27] dark:text-[#7ED3B6]">
                            {s.number}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-quran text-base text-[#1E2421] dark:text-[#EDF1EE]">
                              {s.name}
                            </p>
                            <p className="text-[11px] text-[#6B746F] dark:text-[#8A9890]">
                              {formatRevelationTypeAr(s.revelationType)} · {formatAyahCount(s.numberOfAyahs)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-[#9C7A3C] dark:text-[#C5A059]">
                          ص {startPage}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {tab === 'juzs' && (
            <ul className="space-y-1.5">
              {meta.juzs.map((j) => {
                const surahName = surahs[j.surah - 1]?.name ?? `سورة ${j.surah}`;
                return (
                  <li key={j.juz}>
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToPage(j.page, { surah: j.surah, ayah: j.ayah });
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-[#EAE7DF] px-3.5 py-2.5 text-right cursor-pointer hover:bg-[#FAF9F6] dark:border-[#25302C] dark:hover:bg-[#1B2420]"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                          {getJuzNameAr(j.juz)}
                        </p>
                        <p className="text-[11px] text-[#6B746F] dark:text-[#8A9890]">
                          يبدأ من {surahName} · آية {j.ayah}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-[#9C7A3C] dark:text-[#C5A059]">
                        ص {j.page}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {tab === 'hizbs' && (
            <ul className="space-y-1.5">
              {meta.hizbs.map((h) => {
                const surahName = surahs[h.surah - 1]?.name ?? `سورة ${h.surah}`;
                return (
                  <li key={h.hizb}>
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToPage(h.page, { surah: h.surah, ayah: h.ayah });
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-[#EAE7DF] px-3.5 py-2.5 text-right cursor-pointer hover:bg-[#FAF9F6] dark:border-[#25302C] dark:hover:bg-[#1B2420]"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                          الحزب {h.hizb}{' '}
                          <span className="text-xs font-normal text-[#6B746F] dark:text-[#8A9890]">
                            (الجزء {h.juz})
                          </span>
                        </p>
                        <p className="text-[11px] text-[#6B746F] dark:text-[#8A9890]">
                          {surahName} · آية {h.ayah}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-[#9C7A3C] dark:text-[#C5A059]">
                        ص {h.page}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {tab === 'page' && (
            <form onSubmit={handleGoPage} className="space-y-4 p-2">
              <div>
                <label
                  htmlFor="mushaf-drawer-page-input"
                  className="block text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]"
                >
                  انتقل إلى صفحة (1 – 604)
                </label>
                <input
                  id="mushaf-drawer-page-input"
                  type="number"
                  min={1}
                  max={604}
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-4 text-center font-mono text-base text-[#1E2421] focus:border-[#1B5E4A] focus:outline-none dark:border-[#2E3B36] dark:bg-[#111614] dark:text-[#EDF1EE]"
                />
              </div>
              <button
                type="submit"
                className="flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#1B5E4A] px-4 text-sm font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
              >
                فتح الصفحة
              </button>
              <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
                {[1, 2, 50, 106, 293, 440, 562, 582, 604].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      onJumpToPage(p);
                      onClose();
                    }}
                    className="rounded-lg border border-[#E5E2DA] py-2 font-mono text-[#333B37] cursor-pointer hover:border-[#1B5E4A] hover:text-[#1B5E4A] dark:border-[#28332F] dark:text-[#CBD4CE]"
                  >
                    ص {p}
                  </button>
                ))}
              </div>
            </form>
          )}

          {tab === 'bookmarks' && (
            <div className="space-y-2">
              {bookmarks.length === 0 ? (
                <div className="py-12 text-center">
                  <Bookmark className="mx-auto h-7 w-7 text-[#8A948E]" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]">
                    لا توجد علامات مرجعية بعد
                  </p>
                  <p className="mt-1 text-xs text-[#6B746F] dark:text-[#8A9890]">
                    اضغط زر «حفظ علامة» أثناء القراءة للرجوع إلى موضعك بسرعة.
                  </p>
                </div>
              ) : (
                bookmarks.map((bm) => {
                  const sName = surahs[bm.surahNumber - 1]?.name ?? `سورة ${bm.surahNumber}`;
                  return (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE7DF] p-3 dark:border-[#25302C]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToPage(bm.pageNumber, {
                            surah: bm.surahNumber,
                            ayah: bm.ayahNumber,
                          });
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-right cursor-pointer"
                      >
                        <p className="truncate text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                          {bm.label || `${sName} — آية ${bm.ayahNumber}`}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B746F] dark:text-[#8A9890]">
                          {sName} · آية {bm.ayahNumber} · صفحة {bm.pageNumber}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBookmark(bm.id)}
                        aria-label="حذف العلامة"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B746F] cursor-pointer hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
