import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  HelpCircle,
  History,
  Info,
  MapPin,
  Search,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  SEERAH_LESSONS,
  SEERAH_PERIOD_FILTERS,
  SEERAH_SOURCES,
  type SeerahPeriod,
} from '../data/seerahContent';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';
import { normalizeArabicSearch } from '../lib/tafsir-loader';
import type { AppRoute } from '../types/navigation';

interface SeerahProgressMapItem {
  docId: string;
  completed: boolean;
  isFavorite: boolean;
}

interface SeerahPageProps {
  onNavigate: (route: AppRoute) => void;
}

const LAST_LESSON_KEY = 'hifz-seerah-last-lesson';
const GUEST_SEERAH_PROG_KEY = 'hifz-guest-seerah-progress-v1';

function readGuestSeerahProgress(): Record<string, SeerahProgressMapItem> {
  try {
    const raw = localStorage.getItem(GUEST_SEERAH_PROG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SeerahProgressMapItem>) : {};
  } catch {
    return {};
  }
}

function writeGuestSeerahProgress(map: Record<string, SeerahProgressMapItem>): void {
  try {
    localStorage.setItem(GUEST_SEERAH_PROG_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function getSavedLastLessonId(): string {
  try {
    const id = localStorage.getItem(LAST_LESSON_KEY);
    if (id && SEERAH_LESSONS.some((l) => l.id === id)) return id;
  } catch {
    // ignore storage errors
  }
  return SEERAH_LESSONS[0].id;
}

export function SeerahPage({ onNavigate }: SeerahPageProps) {
  const { user } = useAuth();
  const [selectedId, setSelectedId] = useState<string>(getSavedLastLessonId);
  const [periodFilter, setPeriodFilter] = useState<'all' | SeerahPeriod>('all');
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [progressMap, setProgressMap] = useState<Record<string, SeerahProgressMapItem>>({});
  const [savingProgress, setSavingProgress] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Quiz state keyed by question id
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<Record<string, boolean>>({});
  const [quizScoreSaved, setQuizScoreSaved] = useState<string | null>(null);

  const activeLesson = useMemo(
    () => SEERAH_LESSONS.find((l) => l.id === selectedId) ?? SEERAH_LESSONS[0],
    [selectedId],
  );

  // Persist last reading lesson locally
  useEffect(() => {
    try {
      localStorage.setItem(LAST_LESSON_KEY, activeLesson.id);
    } catch {
      // ignore storage errors
    }
    setQuizScoreSaved(null);
    setStatusMsg(null);
  }, [activeLesson.id]);

  // Load user's Seerah progress & bookmarks from Firestore (or localStorage for guests)
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setProgressMap(readGuestSeerahProgress());
      return;
    }
    let active = true;
    const q = query(
      collection(db, 'seerah_progress'),
      where('ownerId', '==', user.uid),
      limit(50),
    );
    getDocs(q)
      .then((snap) => {
        if (!active) return;
        const map: Record<string, SeerahProgressMapItem> = {};
        for (const d of snap.docs) {
          const data = d.data();
          const lid = String(data.lessonId ?? '');
          if (lid) {
            map[lid] = {
              docId: d.id,
              completed: Boolean(data.completed),
              isFavorite: Boolean(data.isFavorite),
            };
          }
        }
        setProgressMap(map);
      })
      .catch(() => {
        // Leave empty silently if offline
      });
    return () => {
      active = false;
    };
  }, [user]);

  const filteredLessons = useMemo(() => {
    const qNorm = normalizeArabicSearch(searchQuery);
    return SEERAH_LESSONS.filter((lesson) => {
      if (periodFilter !== 'all' && lesson.period !== periodFilter) return false;
      if (onlyFavorites && !progressMap[lesson.id]?.isFavorite) return false;
      if (!qNorm) return true;
      const haystack = normalizeArabicSearch(
        [
          lesson.title,
          lesson.summary,
          lesson.keyPeople.join(' '),
          lesson.keyPlaces.join(' '),
          lesson.explanation.join(' '),
        ].join(' '),
      );
      return haystack.includes(qNorm);
    });
  }, [periodFilter, onlyFavorites, searchQuery, progressMap]);

  const activeProgress = progressMap[activeLesson.id];
  const completedCount = useMemo(
    () => Object.values(progressMap).filter((p) => p.completed).length,
    [progressMap],
  );
  const favoritesCount = useMemo(
    () => Object.values(progressMap).filter((p) => p.isFavorite).length,
    [progressMap],
  );

  const upsertProgress = async (updates: { completed?: boolean; isFavorite?: boolean }) => {
    const nextCompleted = updates.completed ?? activeProgress?.completed ?? false;
    const nextFavorite = updates.isFavorite ?? activeProgress?.isFavorite ?? false;

    if (!user || !user.emailVerified) {
      const localId = `local_${activeLesson.id}`;
      const nextMap: Record<string, SeerahProgressMapItem> = {
        ...progressMap,
        [activeLesson.id]: {
          docId: localId,
          completed: nextCompleted,
          isFavorite: nextFavorite,
        },
      };
      setProgressMap(nextMap);
      writeGuestSeerahProgress(nextMap);
      setStatusMsg({
        type: 'ok',
        text:
          updates.isFavorite !== undefined
            ? nextFavorite
              ? 'تم حفظ الدرس في المفضلة المحلية.'
              : 'تمت إزالة الدرس من المفضلة المحلية.'
            : nextCompleted
              ? 'تم تسجيل الدرس كمكتمل محليًا على جهازك.'
              : 'تم تحديث حالة قراءة الدرس محليًا.',
      });
      return;
    }

    setSavingProgress(true);
    setStatusMsg(null);
    const docId = activeProgress?.docId ?? `${user.uid}_${activeLesson.id}`;
    const ref = doc(db, 'seerah_progress', docId);

    try {
      if (activeProgress?.docId) {
        await updateDoc(ref, {
          lessonTitle: activeLesson.title,
          completed: nextCompleted,
          isFavorite: nextFavorite,
          lastReadAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: user.uid,
          lessonId: activeLesson.id,
          lessonOrder: activeLesson.order,
          lessonTitle: activeLesson.title,
          completed: nextCompleted,
          isFavorite: nextFavorite,
          lastReadAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setProgressMap((prev) => ({
        ...prev,
        [activeLesson.id]: {
          docId,
          completed: nextCompleted,
          isFavorite: nextFavorite,
        },
      }));

      setStatusMsg({
        type: 'ok',
        text:
          updates.isFavorite !== undefined
            ? nextFavorite
              ? 'تم حفظ الدرس في المفضلة.'
              : 'تمت إزالة الدرس من المفضلة.'
            : nextCompleted
              ? 'تم تسجيل الدرس كمكتمل في حسابك.'
              : 'تم تحديث حالة قراءة الدرس.',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `seerah_progress/${docId}`);
    } finally {
      setSavingProgress(false);
    }
  };

  const handleSubmitQuiz = async () => {
    const questions = activeLesson.quiz;
    let score = 0;
    const nextSubmitted: Record<string, boolean> = { ...quizSubmitted };
    for (const q of questions) {
      nextSubmitted[q.id] = true;
      if (quizAnswers[q.id] === q.correctIndex) score += 1;
    }
    setQuizSubmitted(nextSubmitted);

    if (user && user.emailVerified) {
      try {
        await addDoc(collection(db, 'seerah_quizzes'), {
          ownerId: user.uid,
          lessonId: activeLesson.id,
          lessonOrder: activeLesson.order,
          score,
          totalQuestions: questions.length,
          createdAt: serverTimestamp(),
        });
        setQuizScoreSaved(`النتيجة: ${score} من ${questions.length} (تم حفظها في حسابك).`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'seerah_quizzes');
      }
    } else {
      setQuizScoreSaved(`النتيجة: ${score} من ${questions.length}. سجّل الدخول لحفظ نتائج الاختبارات.`);
    }
  };

  const currentIdx = SEERAH_LESSONS.findIndex((l) => l.id === activeLesson.id);
  const prevLesson = currentIdx > 0 ? SEERAH_LESSONS[currentIdx - 1] : null;
  const nextLesson = currentIdx < SEERAH_LESSONS.length - 1 ? SEERAH_LESSONS[currentIdx + 1] : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6 dark:border-[#28332F]">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
            السيرة النبوية الشريفة · ترتيب زمني واضح (21 بابًا ودرسًا) · مصادر موثقة ومجانية بالكامل
          </p>
          <h1 className="mt-1.5 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            السيرة النبوية الشريفة ﷺ
          </h1>
          <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
            دراسة متدرجة من النسب الشريف والمولد إلى حجة الوداع ووفاته ﷺ، مع التوثيق الصريح للمصادر، والتمييز العلمي بين الثابت الصحيح وما وقع فيه خلاف بين أهل السير والمحدثين.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
          <span className="tabular-nums">
            المكتمل: <strong className="font-semibold text-[#1B5E4A] dark:text-[#4DA88A]">{completedCount}</strong> / 21
          </span>
          <span className="tabular-nums">
            المفضلة: <strong className="font-semibold text-[#9C7A3C] dark:text-[#C5A059]">{favoritesCount}</strong>
          </span>
        </div>
      </div>

      {/* Scholarly Integrity & Resume Notice */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2DA] bg-white px-5 py-3 text-xs dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex items-center gap-2 text-[#4C5550] dark:text-[#A3B0A9]">
          <History className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
          <span>
            يتابع النظام تلقائيًا آخر درس توقفت عنده (الدرس <strong className="tabular-nums">{activeLesson.order}</strong>: {activeLesson.title}).
          </span>
        </div>
        <span className="text-[#6B746F] dark:text-[#86948C]">
          خاضع لمراجعة شرعية متخصصة قبل الإطلاق العام · بدون اختراع روايات بالذكاء الاصطناعي
        </span>
      </div>

      {/* Search & Era Filter Controls */}
      <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2DA] bg-white p-4 dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex flex-wrap gap-1.5">
          {SEERAH_PERIOD_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setPeriodFilter(f.key);
                setOnlyFavorites(false);
              }}
              className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium cursor-pointer transition-colors ${
                periodFilter === f.key && !onlyFavorites
                  ? 'border-[#1B5E4A] bg-[#1B5E4A] text-white dark:border-[#4DA88A] dark:bg-[#2F7D63]'
                  : 'border-[#D4CFC3] text-[#4C5550] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#A3B0A9] dark:hover:bg-[#222D28]'
              }`}
            >
              {f.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 text-xs font-medium cursor-pointer transition-colors ${
              onlyFavorites
                ? 'border-[#9C7A3C] bg-[#9C7A3C] text-white dark:border-[#C5A059] dark:bg-[#9C7A3C]'
                : 'border-[#D4CFC3] text-[#4C5550] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#A3B0A9] dark:hover:bg-[#222D28]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>المفضلة ({favoritesCount})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B746F] dark:text-[#86948C]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في الأبواب أو الشخصيات أو الأماكن"
            className="h-9 w-full rounded-lg border border-[#D4CFC3] bg-transparent ps-9 pe-3 text-xs dark:border-[#2E3B36]"
          />
        </div>
      </section>

      {/* Main Two-Column Chronological Reader */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Chronological Index Sidebar */}
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-4 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex items-center justify-between border-b border-[#E5E2DA] pb-3 dark:border-[#28332F]">
              <h2 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                فهرس السيرة الزمني
              </h2>
              <span className="text-xs text-[#6B746F] tabular-nums dark:text-[#86948C]">
                {filteredLessons.length} درس
              </span>
            </div>

            <div className="mt-3 max-h-[680px] space-y-1 overflow-y-auto pl-1">
              {filteredLessons.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                  لا توجد دروس مطابقة لعامل التصفية الحالي.
                </p>
              ) : (
                filteredLessons.map((lesson) => {
                  const active = lesson.id === activeLesson.id;
                  const prog = progressMap[lesson.id];
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setSelectedId(lesson.id)}
                      className={`flex w-full items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-right transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1B5E4A] bg-[#EEF4F1] text-[#1E2421] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#EDF1EE]'
                          : 'border-transparent text-[#3E4742] hover:bg-[#F7F6F2] dark:text-[#CBD4CE] dark:hover:bg-[#1F2925]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#6B746F] tabular-nums dark:text-[#86948C]">
                          {String(lesson.order).padStart(2, '0')} · {lesson.periodLabel}
                        </p>
                        <p className="mt-0.5 text-sm font-medium leading-snug">{lesson.title}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 pt-1">
                        {prog?.isFavorite && (
                          <BookmarkCheck className="h-3.5 w-3.5 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
                        )}
                        {prog?.completed && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Active Lesson Content */}
        <section className="space-y-5 lg:col-span-8">
          <article className="rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            {/* Lesson Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E2DA] pb-5 dark:border-[#28332F]">
              <div>
                <p className="text-xs font-medium text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
                  الباب {activeLesson.order} من 21 · {activeLesson.periodLabel}
                </p>
                <h2 className="mt-1.5 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#1E2421] dark:text-[#EDF1EE]">
                  {activeLesson.title}
                </h2>
                <p className="mt-2 text-sm leading-7 text-[#5A635E] dark:text-[#9BA8A1]">
                  {activeLesson.summary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingProgress}
                  onClick={() => upsertProgress({ isFavorite: !activeProgress?.isFavorite })}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                    activeProgress?.isFavorite
                      ? 'border-[#9C7A3C] bg-[#FBF6EC] text-[#7D5E26] dark:border-[#C5A059] dark:bg-[#272116] dark:text-[#E5C98B]'
                      : 'border-[#D4CFC3] text-[#3E4742] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#CBD4CE]'
                  }`}
                >
                  {activeProgress?.isFavorite ? (
                    <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{activeProgress?.isFavorite ? 'في المفضلة' : 'حفظ للمفضلة'}</span>
                </button>

                <button
                  type="button"
                  disabled={savingProgress}
                  onClick={() => upsertProgress({ completed: !activeProgress?.completed })}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                    activeProgress?.completed
                      ? 'bg-[#EEF4F1] text-[#1B5E4A] border border-[#1B5E4A]/40 dark:bg-[#192822] dark:text-[#4DA88A]'
                      : 'bg-[#1B5E4A] text-white hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{activeProgress?.completed ? 'مكتمل ✓' : 'تحديد كمكتمل'}</span>
                </button>
              </div>
            </div>

            {statusMsg && (
              <p
                className={`mt-4 rounded-lg border px-4 py-2.5 text-xs ${
                  statusMsg.type === 'ok'
                    ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]'
                    : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]'
                }`}
              >
                {statusMsg.text}{' '}
                {!user && (
                  <button
                    type="button"
                    onClick={() => onNavigate('auth')}
                    className="underline font-medium cursor-pointer"
                  >
                    تسجيل الدخول
                  </button>
                )}
              </p>
            )}

            {/* Narration Authenticity & Dispute Note */}
            <div className="mt-5 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 dark:border-[#28332F] dark:bg-[#111614]">
              <div className="flex items-start gap-2.5">
                <Info
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    activeLesson.narrationStatus === 'authentic'
                      ? 'text-[#1B5E4A] dark:text-[#4DA88A]'
                      : 'text-[#9C7A3C] dark:text-[#C5A059]'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                    {activeLesson.narrationStatus === 'authentic'
                      ? 'درجة التوثيق: أصل الحدث ثابت في المصادر الصحيحة'
                      : 'تنبيه علمي: يتضمن الدرس تفاصيل أو تواريخ مختلفًا فيها بين أهل السير'}
                  </p>
                  <p className="mt-1 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">
                    {activeLesson.narrationNote}
                  </p>
                </div>
              </div>
            </div>

            {/* Full Explanation */}
            <div className="mt-6 space-y-4">
              <h3 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">الشرح المبسط والموثق</h3>
              {activeLesson.explanation.map((para, idx) => (
                <p key={idx} className="text-base leading-[1.95] text-[#2B332F] dark:text-[#DFE6E2]">
                  {para}
                </p>
              ))}
            </div>

            {/* Chronological Timeline */}
            <div className="mt-8 border-t border-[#E5E2DA] pt-6 dark:border-[#28332F]">
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                <Clock className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                <span>التسلسل الزمني للأحداث</span>
              </h3>
              <ol className="mt-4 space-y-3 border-r border-[#D4CFC3] pr-4 dark:border-[#2E3B36]">
                {activeLesson.timeline.map((item, idx) => (
                  <li key={idx} className="space-y-0.5">
                    <p className="text-xs font-semibold text-[#9C7A3C] dark:text-[#C5A059]">{item.dateLabel}</p>
                    <p className="text-sm leading-7 text-[#2B332F] dark:text-[#DFE6E2]">{item.event}</p>
                    <p className="text-[11px] text-[#6B746F] dark:text-[#86948C]">المصدر: {item.sourceRef}</p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Key People & Places */}
            <div className="mt-8 grid gap-4 border-t border-[#E5E2DA] pt-6 sm:grid-cols-2 dark:border-[#28332F]">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                  <Users className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  <span>أبرز الشخصيات</span>
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
                  {activeLesson.keyPeople.map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                  <MapPin className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  <span>أبرز الأماكن</span>
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
                  {activeLesson.keyPlaces.map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Lessons & Morals */}
            <div className="mt-8 border-t border-[#E5E2DA] pt-6 dark:border-[#28332F]">
              <h3 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">الدروس والعبر المستفادة</h3>
              <ul className="mt-3 space-y-2 text-sm leading-7 text-[#2B332F] dark:text-[#DFE6E2]">
                {activeLesson.lessons.map((l, i) => (
                  <li key={i}>• {l}</li>
                ))}
              </ul>
            </div>

            {/* Reflection Questions */}
            <div className="mt-8 border-t border-[#E5E2DA] pt-6 dark:border-[#28332F]">
              <h3 className="flex items-center gap-1.5 text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                <HelpCircle className="h-4 w-4 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
                <span>أسئلة للتفكير والتأمل</span>
              </h3>
              <ul className="mt-3 space-y-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                {activeLesson.reflectionQuestions.map((rq, i) => (
                  <li key={i}>
                    {i + 1}. {rq}
                  </li>
                ))}
              </ul>
            </div>

            {/* Short Interactive Quiz */}
            <div className="mt-8 border-t border-[#E5E2DA] pt-6 dark:border-[#28332F]">
              <h3 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">اختبار قصير للفهم</h3>
              <div className="mt-4 space-y-5">
                {activeLesson.quiz.map((q) => {
                  const chosen = quizAnswers[q.id];
                  const submitted = quizSubmitted[q.id];
                  const isCorrect = chosen === q.correctIndex;

                  return (
                    <div
                      key={q.id}
                      className="rounded-lg border border-[#EAE7DF] bg-[#FBFBF9] p-4 dark:border-[#25302C] dark:bg-[#131917]"
                    >
                      <p className="text-sm font-medium text-[#1E2421] dark:text-[#EDF1EE]">{q.question}</p>
                      <div className="mt-3 grid gap-2">
                        {q.options.map((opt, oi) => {
                          const selected = chosen === oi;
                          let cls =
                            'border-[#D4CFC3] text-[#3E4742] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]';
                          if (submitted) {
                            if (oi === q.correctIndex) {
                              cls =
                                'border-[#1B5E4A] bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#A3DCC7]';
                            } else if (selected) {
                              cls =
                                'border-red-400 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200';
                            }
                          } else if (selected) {
                            cls =
                              'border-[#1B5E4A] bg-[#EEF4F1] text-[#1B5E4A] dark:border-[#4DA88A] dark:bg-[#192822] dark:text-[#4DA88A]';
                          }

                          return (
                            <button
                              key={oi}
                              type="button"
                              onClick={() => {
                                setQuizAnswers((prev) => ({ ...prev, [q.id]: oi }));
                                setQuizSubmitted((prev) => ({ ...prev, [q.id]: false }));
                              }}
                              className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-right text-xs font-medium cursor-pointer transition-colors ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {submitted && (
                        <p className="mt-3 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">
                          <strong className={isCorrect ? 'text-[#1B5E4A] dark:text-[#4DA88A]' : 'text-red-700 dark:text-red-400'}>
                            {isCorrect ? 'إجابة صحيحة: ' : 'إجابة غير دقيقة: '}
                          </strong>
                          {q.explanation} — <span className="text-[#6B746F]">({q.sourceRef})</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-[#1B5E4A] px-5 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
                >
                  تحقق من الإجابة
                </button>
                {quizScoreSaved && (
                  <p className="text-xs font-medium text-[#1B5E4A] dark:text-[#4DA88A]">{quizScoreSaved}</p>
                )}
              </div>
            </div>

            {/* Sources for this lesson */}
            <div className="mt-8 border-t border-[#E5E2DA] pt-5 text-xs text-[#6B746F] dark:border-[#28332F] dark:text-[#86948C]">
              <p className="font-semibold text-[#3E4742] dark:text-[#CBD4CE]">مراجع هذا الدرس:</p>
              <p className="mt-1 leading-6">{activeLesson.sources.join(' · ')}</p>
            </div>

            {/* Prev / Next Navigation */}
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E5E2DA] pt-5 dark:border-[#28332F]">
              <button
                type="button"
                disabled={!prevLesson}
                onClick={() => prevLesson && setSelectedId(prevLesson.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-4 text-xs font-medium cursor-pointer disabled:opacity-40 dark:border-[#2E3B36]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
                <span>{prevLesson ? prevLesson.title : 'بداية السيرة'}</span>
              </button>

              <button
                type="button"
                disabled={!nextLesson}
                onClick={() => nextLesson && setSelectedId(nextLesson.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-4 text-xs font-medium cursor-pointer disabled:opacity-40 dark:border-[#2E3B36]"
              >
                <span>{nextLesson ? nextLesson.title : 'نهاية السيرة'}</span>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Reference Books Panel */}
          <section className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
              المصادر المعتمدة لقسم السيرة النبوية
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {SEERAH_SOURCES.map((src) => (
                <div key={src.id} className="rounded-lg border border-[#EAE7DF] p-3.5 dark:border-[#25302C]">
                  <p className="text-xs font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{src.titleAr}</p>
                  <p className="mt-0.5 text-[11px] text-[#9C7A3C] dark:text-[#C5A059]">
                    {src.authorAr} · {src.era}
                  </p>
                  <p className="mt-1 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">{src.notes}</p>
                </div>
              ))}
            </div>
          </section>
        </section>
      </div>
    </div>
  );
}
