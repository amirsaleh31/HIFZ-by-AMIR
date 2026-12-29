import { Bookmark, BookOpen, CheckCircle2, Cloud, Copy, ExternalLink, Library, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  LIBRARY_AVAILABILITY_LABELS_AR,
  LIBRARY_CATEGORY_LABELS_AR,
  formatBookCitationAr,
  isSafeLibraryExternalUrl,
  loadLocalLibraryState,
  saveLocalLibraryState,
  searchLibraryCatalog,
  setLibraryBookNoteAndPosition,
  setLibraryBookStatus,
  type LibraryBookEntry,
  type LibraryCategoryId,
  type LibraryReadingStatus,
  type LocalLibraryState,
} from '../lib/islamic-library';
import {
  removeLibraryBookmarkFromCloud,
  syncLibraryBookmarksWithCloud,
} from '../lib/platform-sync';
import type { AppRoute } from '../types/navigation';

interface LibraryPageProps {
  onNavigate: (route: AppRoute) => void;
}

const CATEGORIES: Array<LibraryCategoryId | 'all'> = [
  'all',
  'tafsir',
  'quran_sciences',
  'hadith',
  'aqidah',
  'fiqh',
  'usul',
  'arabic',
  'seerah',
  'history',
  'manners',
  'education',
  'kids',
];

type ShelfFilter = 'all' | LibraryReadingStatus;

export function LibraryPage({ onNavigate }: LibraryPageProps) {
  const { user } = useAuth();
  const userId = user?.uid ?? null;

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<LibraryCategoryId | 'all'>('all');
  const [shelf, setShelf] = useState<ShelfFilter>('all');
  const [state, setState] = useState<LocalLibraryState>(() => loadLocalLibraryState(userId));
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [noteBookId, setNoteBookId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [draftPosition, setDraftPosition] = useState('');

  useEffect(() => {
    const local = loadLocalLibraryState(userId);
    setState(local);
    if (user?.emailVerified) {
      void syncLibraryBookmarksWithCloud(user, local).then((res) => {
        setState(res.data);
        setFeedback(res.messageAr);
      });
    } else {
      setFeedback(user ? 'المفضلة محفوظة محليًا. وثّق بريدك للمزامنة.' : null);
    }
  }, [user, userId]);

  const completedIds = useMemo(() => state.completedIds ?? [], [state.completedIds]);

  const books = useMemo(() => {
    const base = searchLibraryCatalog({ query, category });
    if (shelf === 'all') return base;
    if (shelf === 'saved') return base.filter((b) => state.bookmarkedIds.includes(b.id));
    if (shelf === 'reading') return base.filter((b) => state.readingIds.includes(b.id));
    return base.filter((b) => completedIds.includes(b.id));
  }, [query, category, shelf, state.bookmarkedIds, state.readingIds, completedIds]);

  const applyStatus = (bookId: string, target: LibraryReadingStatus) => {
    const already =
      (target === 'saved' && state.bookmarkedIds.includes(bookId)) ||
      (target === 'reading' && state.readingIds.includes(bookId)) ||
      (target === 'completed' && completedIds.includes(bookId));
    const nextStatus = already ? null : target;
    const next = setLibraryBookStatus(state, bookId, nextStatus);
    setState(next);
    saveLocalLibraryState(next, userId);
    if (!nextStatus && user?.emailVerified) {
      void removeLibraryBookmarkFromCloud(user, bookId);
    }
  };

  const handleCopyCitation = async (book: LibraryBookEntry) => {
    const text = formatBookCitationAr(book);
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(`تم نسخ مرجع «${book.titleAr}» بنجاح.`);
    } catch {
      setFeedback('تعذر النسخ التلقائي من المتصفح.');
    }
  };

  const handleSync = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await syncLibraryBookmarksWithCloud(user, state);
      setState(res.data);
      setFeedback(res.messageAr);
    } finally {
      setSyncing(false);
    }
  }, [state, user]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">
          <Library className="h-4 w-4" aria-hidden="true" />
          <span>المكتبة الإسلامية والبحث الموثق</span>
        </p>
        <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
          مراجع ومصادر موثقة بروابط رسمية
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          دليل منظم لأهم مراجع التفسير والحديث والعقيدة والفقه والسيرة والتاريخ والأخلاق والتربية. لا يُعاد نشر أي كتاب قبل التحقق من حقوقه، وتُفحص جميع الروابط الخارجية وفق قائمة النطاقات الرسمية الموثوقة فقط.
        </p>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6E85]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالعنوان أو المؤلف أو المصدر..."
            className="h-11 w-full rounded-lg border border-[#C5D0E0] bg-white pr-10 pl-3 text-sm dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-[#52667D] dark:text-[#94A9C4]">
          <span>المفضلة: <strong>{state.bookmarkedIds.length}</strong></span>
          <span>·</span>
          <span>قيد القراءة: <strong>{state.readingIds.length}</strong></span>
          <span>·</span>
          <span>مكتملة: <strong>{completedIds.length}</strong></span>
          {user && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync()}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#12694D]/40 px-2.5 text-[11px] font-medium text-[#12694D] cursor-pointer disabled:opacity-50 dark:border-[#5CC4A0]/40 dark:text-[#7FD6B8]"
            >
              {syncing ? <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Cloud className="h-3 w-3" aria-hidden="true" />}
              <span>مزامنة</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <p role="status" className="mt-3 text-xs text-[#12694D] dark:text-[#7FD6B8]">
          {feedback}
        </p>
      )}

      {/* Personal shelf filter */}
      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: 'كل المراجع' },
            { id: 'saved', label: `المحفوظة (${state.bookmarkedIds.length})` },
            { id: 'reading', label: `قيد القراءة (${state.readingIds.length})` },
            { id: 'completed', label: `مكتملة (${completedIds.length})` },
          ] as Array<{ id: ShelfFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setShelf(tab.id)}
            className={`min-h-[32px] rounded-lg border px-3 text-xs font-medium cursor-pointer ${
              shelf === tab.id
                ? 'border-[#9A6E1B] bg-[#FAF4E8] text-[#7D5E24] dark:border-[#E0BC6D] dark:bg-[#282217] dark:text-[#F0D89C]'
                : 'border-[#DCE3EE] bg-white text-[#3E5168] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#B8C7DB]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-[34px] rounded-lg border px-3 text-xs font-medium cursor-pointer ${
              category === cat
                ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#1B7D5D] dark:bg-[#1B7D5D]'
                : 'border-[#C5D0E0] bg-white text-[#2B3F56] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#D2DCE9]'
            }`}
          >
            {cat === 'all' ? 'الكل' : LIBRARY_CATEGORY_LABELS_AR[cat]}
          </button>
        ))}
      </div>

      {books.length === 0 ? (
        <p className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 text-center text-sm text-[#52667D] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#94A9C4]">
          لا توجد مراجع مطابقة للتصفية الحالية.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {books.map((book) => {
            const safeExternal = isSafeLibraryExternalUrl(book.officialUrl);
            const bookmarked = state.bookmarkedIds.includes(book.id);
            const reading = state.readingIds.includes(book.id);
            const completed = completedIds.includes(book.id);
            return (
              <article
                key={book.id}
                className="flex flex-col justify-between rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-[#9A6E1B] dark:text-[#F0D89C]">
                      {LIBRARY_CATEGORY_LABELS_AR[book.category]} · {book.sourceNameAr}
                    </p>
                    <span className="text-[10px] font-medium text-[#52667D] dark:text-[#94A9C4]">
                      {book.offlineReadable
                        ? 'متاح دون اتصال'
                        : LIBRARY_AVAILABILITY_LABELS_AR[book.availability]}
                    </span>
                  </div>
                  <h2 className="mt-1 font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    {book.titleAr}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-[#3E5168] dark:text-[#B8C7DB]">
                    {book.authorAr}
                  </p>
                  <p className="mt-2 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
                    {book.editionNoteAr} — {book.licenseNoteAr}
                  </p>
                  {(state.positionById?.[book.id] || state.notesById?.[book.id]) && (
                    <div className="mt-2 rounded-lg border border-[#E4EAF3] bg-[#F0F4FA] px-3 py-2 text-[11px] text-[#3E5168] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#B8C7DB]">
                      {state.positionById?.[book.id] && (
                        <p>
                          <strong>موضع القراءة:</strong> {state.positionById[book.id]}
                        </p>
                      )}
                      {state.notesById?.[book.id] && (
                        <p className="mt-0.5">
                          <strong>ملاحظتي:</strong> {state.notesById[book.id]}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#DCE3EE] pt-3 dark:border-[#1F3350]">
                  {book.internalRoute && (
                    <button
                      type="button"
                      onClick={() => onNavigate(book.internalRoute!)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#12694D] px-3.5 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>فتح داخل المنصة</span>
                    </button>
                  )}
                  {safeExternal && (
                    <a
                      href={book.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium text-[#0D1B2E] hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#F1F5FA] dark:hover:bg-[#172B49]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>المصدر الرسمي</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => applyStatus(book.id, 'saved')}
                    className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs cursor-pointer ${
                      bookmarked
                        ? 'border-[#9A6E1B] bg-[#FAF4E8] text-[#7D5E24] dark:border-[#E0BC6D] dark:bg-[#282217] dark:text-[#F0D89C]'
                        : 'border-[#C5D0E0] text-[#52667D] dark:border-[#2B4469] dark:text-[#94A9C4]'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{bookmarked ? 'محفوظ' : 'حفظ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyStatus(book.id, 'reading')}
                    className={`min-h-[36px] rounded-lg border px-2.5 text-xs cursor-pointer ${
                      reading
                        ? 'border-[#12694D] bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0] dark:bg-[#1F2E28] dark:text-[#7FD6B8]'
                        : 'border-[#C5D0E0] text-[#52667D] dark:border-[#2B4469] dark:text-[#94A9C4]'
                    }`}
                  >
                    {reading ? 'قيد القراءة' : 'متابعة القراءة'}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyStatus(book.id, 'completed')}
                    className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs cursor-pointer ${
                      completed
                        ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#1B7D5D] dark:bg-[#1B7D5D]'
                        : 'border-[#C5D0E0] text-[#52667D] dark:border-[#2B4469] dark:text-[#94A9C4]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{completed ? 'مكتمل' : 'تمت القراءة'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyCitation(book)}
                    aria-label={`نسخ مرجع ${book.titleAr}`}
                    title="نسخ المرجع"
                    className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[#C5D0E0] px-2.5 text-[#52667D] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#94A9C4] dark:hover:bg-[#172B49]"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (noteBookId === book.id) {
                        setNoteBookId(null);
                      } else {
                        setNoteBookId(book.id);
                        setDraftNote(state.notesById?.[book.id] ?? '');
                        setDraftPosition(state.positionById?.[book.id] ?? '');
                      }
                    }}
                    className="min-h-[36px] rounded-lg border border-[#C5D0E0] px-2.5 text-xs text-[#52667D] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#94A9C4] dark:hover:bg-[#172B49]"
                  >
                    ملاحظة / موضع
                  </button>
                </div>
                {noteBookId === book.id && (
                  <div className="mt-3 rounded-lg border border-[#DCE3EE] bg-[#F0F4FA] p-3 text-xs dark:border-[#1F3350] dark:bg-[#0B1728]">
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="موضع التوقف (مثال: الجزء 1 — صفحة 42)"
                      value={draftPosition}
                      onChange={(e) => setDraftPosition(e.target.value)}
                      className="h-9 w-full rounded border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    />
                    <textarea
                      rows={2}
                      maxLength={600}
                      placeholder="ملاحظاتك الخاصة على هذا المرجع (محلية فقط)..."
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      className="mt-2 w-full rounded border border-[#C5D0E0] bg-white p-2 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    />
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = setLibraryBookNoteAndPosition(state, book.id, draftNote, draftPosition);
                          setState(next);
                          saveLocalLibraryState(next, userId);
                          setNoteBookId(null);
                          setFeedback(`تم حفظ ملاحظتك وموضع قراءة «${book.titleAr}» محليًا.`);
                        }}
                        className="min-h-[32px] rounded bg-[#12694D] px-3 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
                      >
                        حفظ محليًا
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteBookId(null)}
                        className="min-h-[32px] rounded border border-[#C5D0E0] px-3 text-xs cursor-pointer dark:border-[#2B4469]"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
