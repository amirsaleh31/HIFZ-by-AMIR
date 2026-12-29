import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Layers,
  Lock,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  issueCourseCertificate,
  loadLocalCertificates,
  type CourseCertificateRecord,
} from '../lib/certificates';
import { fetchContentReviewDecisions, type ContentReviewDecision } from '../lib/content-governance';
import {
  ADVANCED_PLANNED_SYLLABI,
  buildAllCurriculumCourses,
  canOpenLesson,
  computeCourseCompletion,
  getVisibleLessonsForCourse,
  gradeUnifiedQuiz,
  loadLocalCurriculumProgress,
  saveLocalCurriculumProgress,
  type CurriculumCourse,
  type LocalCurriculumProgress,
  type UnifiedLesson,
  type UnifiedQuizResult,
} from '../lib/curriculum-engine';
import {
  EDUCATION_STAGES,
  LEARNING_TRACKS,
  SCIENTIFIC_DEPARTMENTS,
  evaluateStageReadiness,
  type LearningTrackId,
} from '../lib/education-taxonomy';
import type { AppRoute } from '../types/navigation';

interface CoursesHubPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function CoursesHubPage({ onNavigate }: CoursesHubPageProps) {
  const { user, profile } = useAuth();
  const userId = user?.uid ?? null;

  const [selectedTrack, setSelectedTrack] = useState<LearningTrackId | 'all'>('all');
  const [decisions, setDecisions] = useState<Record<string, ContentReviewDecision>>({});
  const [progress, setProgress] = useState<LocalCurriculumProgress>(() =>
    loadLocalCurriculumProgress(userId),
  );
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Array<number | null>>([]);
  const [quizResult, setQuizResult] = useState<UnifiedQuizResult | null>(null);
  const [certCourse, setCertCourse] = useState<{
    course: CurriculumCourse;
    completedCount: number;
    totalCount: number;
  } | null>(null);
  const [learnerName, setLearnerName] = useState<string>(
    profile?.displayName || user?.displayName || '',
  );
  const [certError, setCertError] = useState<string | null>(null);
  const [issuedCert, setIssuedCert] = useState<CourseCertificateRecord | null>(null);

  useEffect(() => {
    setProgress(loadLocalCurriculumProgress(userId));
  }, [userId]);

  useEffect(() => {
    if (!learnerName && (profile?.displayName || user?.displayName)) {
      setLearnerName(profile?.displayName || user?.displayName || '');
    }
  }, [profile?.displayName, user?.displayName, learnerName]);

  useEffect(() => {
    void fetchContentReviewDecisions().then(setDecisions).catch(() => setDecisions({}));
  }, []);

  const allCourses = useMemo(() => buildAllCurriculumCourses(), []);

  const visibleDepartments = useMemo(() => {
    if (selectedTrack === 'all') return SCIENTIFIC_DEPARTMENTS;
    return SCIENTIFIC_DEPARTMENTS.filter((d) => d.trackId === selectedTrack);
  }, [selectedTrack]);

  const filteredCourses = useMemo(() => {
    if (selectedTrack === 'all') return allCourses;
    return allCourses.filter((c) => c.trackId === selectedTrack);
  }, [allCourses, selectedTrack]);

  const activeCourse: CurriculumCourse | null = useMemo(
    () => allCourses.find((c) => c.id === activeCourseId) ?? null,
    [allCourses, activeCourseId],
  );

  const activeCourseVisibleLessons = useMemo(() => {
    if (!activeCourse) return [];
    return getVisibleLessonsForCourse(activeCourse, decisions);
  }, [activeCourse, decisions]);

  const activeLesson: UnifiedLesson | null = useMemo(
    () => activeCourseVisibleLessons.find((l) => l.id === activeLessonId) ?? null,
    [activeCourseVisibleLessons, activeLessonId],
  );

  const stats = useMemo(() => {
    const completedLessonsCount = progress.completedLessonIds.length;
    const avgQuizPercent =
      progress.attempts.length > 0
        ? progress.attempts.reduce((acc, a) => acc + a.percent, 0) / progress.attempts.length
        : 0;
    const completedCoursesCount = allCourses.filter((c) => {
      const visible = getVisibleLessonsForCourse(c, decisions);
      if (visible.length === 0) return false;
      return computeCourseCompletion(visible, progress.completedLessonIds).isCompleted;
    }).length;
    return {
      completedLessonsCount,
      avgQuizPercent,
      completedCoursesCount,
      readiness: evaluateStageReadiness({
        currentStageId: 'foundation',
        completedLessonsCount,
        avgQuizPercent,
        completedCoursesCount,
      }),
    };
  }, [allCourses, decisions, progress]);

  const openLesson = (course: CurriculumCourse, lesson: UnifiedLesson) => {
    setActiveCourseId(course.id);
    setActiveLessonId(lesson.id);
    setAnswers(lesson.quiz.map(() => null));
    setQuizResult(null);
  };

  const handleSubmitQuiz = () => {
    if (!activeCourse || !activeLesson) return;
    const result = gradeUnifiedQuiz(activeLesson.quiz, answers, activeCourse.passingPercent);
    setQuizResult(result);

    const nextAttempt = {
      id: `att_${Date.now()}`,
      courseId: activeCourse.id,
      lessonId: activeLesson.id,
      score: result.score,
      totalQuestions: result.total,
      percent: result.percent,
      passed: result.passed,
      mistakeQuestionIds: result.mistakes.map((m) => m.questionId),
      createdAtIso: new Date().toISOString(),
    };

    const nextCompleted = result.passed
      ? Array.from(new Set([...progress.completedLessonIds, activeLesson.id]))
      : progress.completedLessonIds;

    const nextProgress: LocalCurriculumProgress = {
      completedLessonIds: nextCompleted,
      attempts: [nextAttempt, ...progress.attempts].slice(0, 200),
    };
    setProgress(nextProgress);
    saveLocalCurriculumProgress(nextProgress, userId);
  };

  if (activeCourse && activeLesson) {
    const lessonAccess = canOpenLesson(activeLesson, progress.completedLessonIds);
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => {
            setActiveLessonId(null);
            setQuizResult(null);
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[#12694D] cursor-pointer hover:underline dark:text-[#5CC4A0]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة إلى مقرر «{activeCourse.titleAr}»</span>
        </button>

        <article className="mt-4 rounded-xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EE] pb-4 dark:border-[#1F3350]">
            <div>
              <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#F0D89C]">
                الدرس {activeLesson.order} · {activeCourse.titleAr}
              </p>
              <h1 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                {activeLesson.titleAr}
              </h1>
            </div>
            {progress.completedLessonIds.includes(activeLesson.id) && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>مكتمل</span>
              </span>
            )}
          </div>

          {!lessonAccess.allowed ? (
            <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50/70 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200">
              <p className="inline-flex items-center gap-2 font-semibold">
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>هذا الدرس يعتمد على إكمال الدرس السابق أولًا.</span>
              </p>
            </div>
          ) : (
            <>
              <p className="mt-5 text-sm leading-7 text-[#2B3F56] dark:text-[#C5D3E4]">
                {activeLesson.summaryAr}
              </p>

              {activeLesson.objectivesAr.length > 0 && (
                <div className="mt-6 rounded-lg bg-[#F5F7FB] p-4 dark:bg-[#0B1728]">
                  <h2 className="text-xs font-semibold text-[#12694D] dark:text-[#5CC4A0]">
                    الأهداف التعليمية
                  </h2>
                  <ul className="mt-2 list-disc space-y-1 pr-5 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                    {activeLesson.objectivesAr.map((obj, idx) => (
                      <li key={idx}>{obj}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-6 space-y-3 text-sm leading-8 text-[#0D1B2E] dark:text-[#F1F5FA]">
                {activeLesson.contentParagraphsAr.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              <div className="mt-6 border-t border-[#DCE3EE] pt-4 text-xs text-[#52667D] dark:border-[#1F3350] dark:text-[#94A9C4]">
                <p className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">المصادر الموثقة:</p>
                <ul className="mt-1 space-y-1">
                  {activeLesson.sourceRefs.map((src, idx) => (
                    <li key={idx}>• {src}</li>
                  ))}
                </ul>
              </div>

              {activeLesson.quiz.length > 0 && (
                <section className="mt-8 border-t border-[#DCE3EE] pt-6 dark:border-[#1F3350]">
                  <h2 className="font-editorial text-xl font-bold">
                    اختبار الفهم الذاتي (الاجتياز من {activeCourse.passingPercent}%)
                  </h2>
                  <div className="mt-4 space-y-5">
                    {activeLesson.quiz.map((q, qIdx) => (
                      <div
                        key={q.id}
                        className="rounded-lg border border-[#DCE3EE] bg-[#F0F4FA] p-4 dark:border-[#1F3350] dark:bg-[#0B1728]"
                      >
                        <p className="text-sm font-semibold">
                          {qIdx + 1}. {q.questionAr}
                        </p>
                        <div className="mt-3 grid gap-2">
                          {q.options.map((opt, oIdx) => {
                            const selected = answers[qIdx] === oIdx;
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => {
                                  const next = [...answers];
                                  next[qIdx] = oIdx;
                                  setAnswers(next);
                                }}
                                className={`min-h-[40px] rounded-lg border px-3.5 text-right text-xs font-medium cursor-pointer transition-colors ${
                                  selected
                                    ? 'border-[#12694D] bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0] dark:bg-[#1F2E28] dark:text-[#7FD6B8]'
                                    : 'border-[#C5D0E0] bg-white text-[#2B3F56] hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#D2DCE9]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleSubmitQuiz}
                      className="min-h-[42px] rounded-lg bg-[#12694D] px-6 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D] dark:hover:bg-[#266852]"
                    >
                      تصحيح الاختبار وحفظ النتيجة محليًا
                    </button>
                    {quizResult && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers(activeLesson.quiz.map(() => null));
                          setQuizResult(null);
                        }}
                        className="min-h-[42px] rounded-lg border border-[#C5D0E0] px-4 text-xs font-medium cursor-pointer dark:border-[#2B4469]"
                      >
                        إعادة المحاولة
                      </button>
                    )}
                  </div>

                  {quizResult && (
                    <div
                      role="status"
                      className={`mt-5 rounded-lg border p-4 text-sm ${
                        quizResult.passed
                          ? 'border-[#12694D]/40 bg-[#EAF1F8] text-[#12694D] dark:border-[#5CC4A0]/40 dark:bg-[#132540] dark:text-[#7FD6B8]'
                          : 'border-amber-300 bg-amber-50/70 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200'
                      }`}
                    >
                      <p className="font-semibold">
                        النتيجة: {quizResult.score}/{quizResult.total} ({quizResult.percent}%) —{' '}
                        {quizResult.passed ? 'تم اجتياز الدرس وحفظه.' : 'راجع الإجابات التالية وأعد المحاولة.'}
                      </p>
                      {quizResult.mistakes.length > 0 && (
                        <ul className="mt-3 space-y-2 text-xs leading-6">
                          {quizResult.mistakes.map((m) => (
                            <li
                              key={m.questionId}
                              className="rounded border border-amber-200 bg-white/80 p-3 text-[#2B3F56] dark:border-amber-900/40 dark:bg-[#0E1C31] dark:text-[#D2DCE9]"
                            >
                              <p className="font-semibold">{m.questionAr}</p>
                              <p>الصواب: {m.correctOptionAr}</p>
                              <p>{m.explanationAr}</p>
                              <p className="text-[11px] text-[#5A6E85]">المصدر: {m.sourceRef}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </article>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">
          البنية التعليمية الموحّدة
        </p>
        <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
          المسارات والمناهج والأقسام العلمية
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          خمسة مسارات تعليمية، وخمس مراحل مبنية على الجاهزية (مستقلة تمامًا عن العمر والوقت)، واثنا عشر قسمًا علميًا مربوطة بمحولات مباشرة للأنظمة الحالية دون تكرار بيانات.
        </p>
      </header>

      {/* Readiness-based stage progress strip */}
      <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-5 sm:p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
              مرحلتك التعليمية الحالية (مرتبطة بالجاهزية والاختبارات فقط)
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#12694D] dark:text-[#5CC4A0]">
              {stats.readiness.currentStage.titleAr} ({stats.readiness.currentStage.titleEn})
            </h2>
          </div>
          <div className="flex flex-wrap gap-4 text-xs tabular-nums text-[#3E5168] dark:text-[#B8C7DB]">
            <span>الدروس المكتملة: <strong>{stats.completedLessonsCount}</strong></span>
            <span>متوسط الاختبارات: <strong>{Math.round(stats.avgQuizPercent)}%</strong></span>
            <span>المقررات المكتملة: <strong>{stats.completedCoursesCount}</strong></span>
          </div>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-5">
          {EDUCATION_STAGES.map((stage) => {
            const active = stage.id === stats.readiness.currentStage.id;
            return (
              <div
                key={stage.id}
                className={`rounded-lg border p-3 text-xs ${
                  active
                    ? 'border-[#12694D] bg-[#EAF1F8] dark:border-[#5CC4A0] dark:bg-[#1F2E28]'
                    : 'border-[#DCE3EE] bg-[#F0F4FA] dark:border-[#1F3350] dark:bg-[#0B1728]'
                }`}
              >
                <p className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  {stage.order}. {stage.titleAr}
                </p>
                <p className="mt-1 text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                  {stage.requiredCompletedLessons} درسًا · {stage.requiredMinAvgQuizPct}%
                </p>
              </div>
            );
          })}
        </div>
        {stats.readiness.nextStage && stats.readiness.unmetRequirementsAr.length > 0 && (
          <p className="mt-3 text-xs text-[#52667D] dark:text-[#94A9C4]">
            للانتقال إلى مرحلة «{stats.readiness.nextStage.titleAr}»: {stats.readiness.unmetRequirementsAr.join(' ')}
          </p>
        )}
      </section>

      {/* 5 Tracks filter */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedTrack('all');
              setActiveCourseId(null);
            }}
            className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-medium cursor-pointer ${
              selectedTrack === 'all'
                ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#1B7D5D] dark:bg-[#1B7D5D]'
                : 'border-[#C5D0E0] bg-white text-[#2B3F56] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#D2DCE9]'
            }`}
          >
            جميع المسارات (5)
          </button>
          {LEARNING_TRACKS.map((track) => (
            <button
              key={track.id}
              type="button"
              onClick={() => {
                setSelectedTrack(track.id);
                setActiveCourseId(null);
              }}
              className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-medium cursor-pointer ${
                selectedTrack === track.id
                  ? 'border-[#12694D] bg-[#12694D] text-white dark:border-[#1B7D5D] dark:bg-[#1B7D5D]'
                  : 'border-[#C5D0E0] bg-white text-[#2B3F56] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#D2DCE9]'
              }`}
            >
              {track.titleAr}
            </button>
          ))}
        </div>
      </section>

      {/* 12 Scientific Departments */}
      <section className="mt-8">
        <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold">
          <Compass className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <span>الأقسام العلمية ({visibleDepartments.length})</span>
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleDepartments.map((dept) => (
            <button
              key={dept.id}
              type="button"
              onClick={() => onNavigate(dept.defaultRoute)}
              className="flex flex-col justify-between rounded-xl border border-[#DCE3EE] bg-white p-5 text-right cursor-pointer transition-colors hover:border-[#12694D]/50 dark:border-[#1F3350] dark:bg-[#0E1C31] dark:hover:border-[#5CC4A0]/50"
            >
              <div>
                <p className="text-[11px] font-medium text-[#9A6E1B] dark:text-[#F0D89C]">
                  القسم {dept.order}
                </p>
                <h3 className="mt-1 font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  {dept.titleAr}
                </h3>
                <p className="mt-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                  {dept.descriptionAr}
                </p>
              </div>
              <p className="mt-3 border-t border-[#DCE3EE] pt-2.5 text-[11px] text-[#52667D] dark:border-[#1F3350] dark:text-[#94A9C4]">
                {dept.governanceNoteAr}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Unified Curriculum Courses & Adapters */}
      <section className="mt-10">
        <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold">
          <Layers className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <span>المقررات الموحّدة</span>
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {filteredCourses.map((course) => {
            const visibleLessons = getVisibleLessonsForCourse(course, decisions);
            const completion = computeCourseCompletion(visibleLessons, progress.completedLessonIds);
            const expanded = activeCourseId === course.id;
            return (
              <div
                key={course.id}
                className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                      {course.titleAr}
                    </h3>
                    <p className="mt-1 text-xs text-[#52667D] dark:text-[#94A9C4]">
                      {course.subtitleAr}
                    </p>
                  </div>
                  <BookOpen className="h-5 w-5 shrink-0 text-[#9A6E1B] dark:text-[#F0D89C]" aria-hidden="true" />
                </div>

                <p className="mt-3 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                  {course.sourceSummaryAr}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  {course.requiresHumanReviewGate && visibleLessons.length === 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>قيد المراجعة البشرية ({course.lessons.length} درسًا معلّقًا، لا يُعرض قبل الاعتماد)</span>
                    </span>
                  ) : (
                    <span>
                      الدروس المتاحة: <strong>{visibleLessons.length}</strong> · المكتمل:{' '}
                      <strong>{completion.completedCount}</strong> ({completion.percent}%)
                    </span>
                  )}

                  {visibleLessons.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {completion.isCompleted && (
                        <button
                          type="button"
                          onClick={() => {
                            const existing = loadLocalCertificates(userId).find(
                              (c) => c.courseId === course.id,
                            );
                            setIssuedCert(existing ?? null);
                            setCertError(null);
                            setCertCourse({
                              course,
                              completedCount: completion.completedCount,
                              totalCount: visibleLessons.length,
                            });
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#9A6E1B] px-3 text-xs font-medium text-white cursor-pointer hover:bg-[#846631]"
                        >
                          <Award className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>الشهادة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveCourseId(expanded ? null : course.id)}
                        className="min-h-[34px] rounded-lg border border-[#12694D] px-3 text-xs font-medium text-[#12694D] cursor-pointer dark:border-[#5CC4A0] dark:text-[#5CC4A0]"
                      >
                        {expanded ? 'إخفاء الدروس' : 'عرض الدروس'}
                      </button>
                    </div>
                  )}
                </div>

                {expanded && visibleLessons.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-[#DCE3EE] pt-3 dark:border-[#1F3350]">
                    {visibleLessons.map((lesson) => {
                      const access = canOpenLesson(lesson, progress.completedLessonIds);
                      const done = progress.completedLessonIds.includes(lesson.id);
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => openLesson(course, lesson)}
                          className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border border-[#DCE3EE] bg-[#F0F4FA] px-3.5 py-2 text-right text-xs cursor-pointer hover:bg-[#EAF1F8] dark:border-[#1F3350] dark:bg-[#0B1728] dark:hover:bg-[#1F2E28]"
                        >
                          <span className="font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">
                            {lesson.order}. {lesson.titleAr}
                          </span>
                          <span className="shrink-0 text-[11px]">
                            {done ? (
                              <span className="text-[#12694D] dark:text-[#5CC4A0]">مكتمل</span>
                            ) : !access.allowed ? (
                              <span className="text-amber-700 dark:text-amber-300">مرتبط بالدرس السابق</span>
                            ) : (
                              <span className="text-[#52667D] dark:text-[#94A9C4]">فتح</span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Planned Advanced Sharia Sciences Syllabi (Strictly transparent, pending human review) */}
      <section className="mt-10">
        <div className="rounded-xl border border-amber-700/25 bg-[#FAF6EC] p-5 dark:border-amber-500/25 dark:bg-[#221E15]">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#7A5411] dark:text-[#E9CD8C]" aria-hidden="true" />
            <div>
              <h2 className="font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                هياكل المقررات المتقدمة (قيد الإعداد والمراجعة البشرية)
              </h2>
              <p className="mt-1 text-xs leading-6 text-[#5B4D30] dark:text-[#D5C39C]">
                هيكلة مقرر قيد الإعداد والمراجعة البشرية — لا تُعد دروسًا مكتملة ولا تُصدر لها شهادات حتى تُعتمد بشريًا.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {ADVANCED_PLANNED_SYLLABI.map((syllabus) => (
              <details
                key={syllabus.id}
                className="rounded-xl border border-[#E2D4B7] bg-white/85 p-4 text-xs dark:border-[#433926] dark:bg-[#191610]"
              >
                <summary className="flex cursor-pointer items-center justify-between gap-2 font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  <span>{syllabus.titleAr}</span>
                  <span className="shrink-0 text-[11px] font-medium text-[#7A5411] dark:text-[#E9CD8C]">
                    {syllabus.topicsAr.length} محورًا · مخطّط
                  </span>
                </summary>
                <p className="mt-2 leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{syllabus.summaryAr}</p>
                <ol className="mt-2.5 list-decimal space-y-1 pr-5 leading-6 text-[#38403C] dark:text-[#D2DCE9]">
                  {syllabus.topicsAr.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ol>
                {syllabus.templateNotesAr && (
                  <p className="mt-2 text-[11px] text-[#6B5A34] dark:text-[#E9CD8C]">{syllabus.templateNotesAr}</p>
                )}
              </details>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] px-5 py-4 text-xs dark:border-[#1F3350] dark:bg-[#0B1728]">
        <span className="text-[#3E5168] dark:text-[#B8C7DB]">
          تُصدر شهادات الإتمام محليًا بعد إكمال جميع الدروس المتاحة والمعتمدة في المقرر فقط.
        </span>
        <button
          type="button"
          onClick={() => onNavigate('verify-certificate')}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#12694D] px-3.5 text-xs font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0] dark:text-[#7FD6B8]"
        >
          <Award className="h-3.5 w-3.5" aria-hidden="true" />
          <span>التحقق من الشهادات</span>
        </button>
      </div>

      {certCourse && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إصدار شهادة إتمام مقرر"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#DCE3EE] bg-white p-6 shadow-xl dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">شهادة إتمام محلية</p>
                <h3 className="mt-1 font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  {certCourse.course.titleAr}
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setCertCourse(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE3EE] cursor-pointer dark:border-[#1F3350]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {!issuedCert ? (
              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="cert-learner-name" className="block text-xs font-medium text-[#3E5168] dark:text-[#B8C7DB]">
                    اسم المتعلم كما سيظهر في الشهادة
                  </label>
                  <input
                    id="cert-learner-name"
                    type="text"
                    maxLength={80}
                    value={learnerName}
                    onChange={(e) => setLearnerName(e.target.value)}
                    placeholder="اكتب اسمك الكامل"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-[#F0F4FA] px-3 text-sm dark:border-[#2B4469] dark:bg-[#0B1728]"
                  />
                </div>
                {certError && <p className="text-xs text-red-700 dark:text-red-300">{certError}</p>}
                <p className="text-[11px] leading-6 text-[#52667D] dark:text-[#94A9C4]">
                  ملاحظة الأمانة: هذه شهادة تحفيزية محلية برمز قابل للتحقق من سلامة الصيغة على هذا الجهاز، وليست شهادة أكاديمية موثقة من جهة خارجية.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const res = issueCourseCertificate({
                      userId,
                      courseId: certCourse.course.id,
                      courseTitleAr: certCourse.course.titleAr,
                      learnerName,
                      completedLessons: certCourse.completedCount,
                      totalVisibleLessons: certCourse.totalCount,
                      isCompleted: certCourse.completedCount >= certCourse.totalCount && certCourse.totalCount > 0,
                    });
                    if (!res.ok || !res.record) {
                      setCertError(res.errorAr ?? 'تعذر إصدار الشهادة.');
                      return;
                    }
                    setCertError(null);
                    setIssuedCert(res.record);
                  }}
                  className="min-h-[42px] w-full rounded-lg bg-[#12694D] px-4 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
                >
                  إصدار الشهادة الآن
                </button>
              </div>
            ) : (
              <div className="mt-5">
                <div className="rounded-xl border-2 border-[#9A6E1B]/50 bg-[#FAF7F2] p-6 text-center dark:bg-[#1E1C17]">
                  <p className="text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">
                    HIFZ by AMIR – حِفْظ بواسطة أمير
                  </p>
                  <h4 className="mt-2 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    شهادة إتمام مقرر تعليمي
                  </h4>
                  <p className="mt-3 text-sm text-[#3E5168] dark:text-[#B3C2D6]">
                    تُمنح لـ <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">{issuedCert.learnerName}</strong>
                  </p>
                  <p className="mt-1 text-sm text-[#3E5168] dark:text-[#B3C2D6]">
                    لإتمام مقرر: <strong className="text-[#12694D] dark:text-[#7FD6B8]">{issuedCert.courseTitleAr}</strong>
                  </p>
                  <p className="mt-2 text-xs text-[#52667D] dark:text-[#94A9C4]">
                    الدروس: {issuedCert.completedLessons}/{issuedCert.totalLessons} · التاريخ: {issuedCert.issuedDateKey}
                  </p>
                  <p className="mt-3 font-mono text-xs font-semibold tracking-wider text-[#0D1B2E] dark:text-[#F1F5FA]">
                    {issuedCert.code}
                  </p>
                </div>
                <div className="print:hidden mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>طباعة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const code = issuedCert.code;
                      setCertCourse(null);
                      window.location.hash = `#/verify-certificate?code=${encodeURIComponent(code)}`;
                      onNavigate('verify-certificate');
                      window.location.hash = `#/verify-certificate?code=${encodeURIComponent(code)}`;
                    }}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#12694D] px-4 text-xs font-medium text-[#12694D] cursor-pointer dark:border-[#5CC4A0] dark:text-[#7FD6B8]"
                  >
                    <span>فتح صفحة التحقق</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
