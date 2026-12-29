import { AQIDAH_LESSONS } from '../data/kidsAqidahAndWorship';
import { MANNERS_LESSONS } from '../data/kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from '../data/kidsProphetsAndSeerah';
import { SEERAH_LESSONS } from '../data/seerahContent';
import { FULL_TAJWEED_LESSONS } from '../data/tajweedContent';
import {
  getEffectiveContentStatus,
  isVisibleToUsers,
  type ContentReviewDecision,
} from './content-governance';
import type { ReviewStatus } from '../types/kids';
import type { DepartmentId, EducationStageId, LearningTrackId } from './education-taxonomy';

export interface UnifiedQuizQuestion {
  id: string;
  questionAr: string;
  options: string[];
  correctIndex: number;
  explanationAr: string;
  sourceRef: string;
}

export interface UnifiedLesson {
  id: string;
  courseId: string;
  order: number;
  titleAr: string;
  summaryAr: string;
  objectivesAr: string[];
  contentParagraphsAr: string[];
  prerequisiteLessonIds: string[];
  sourceRefs: string[];
  quiz: UnifiedQuizQuestion[];
  reviewStatus: ReviewStatus;
  legacySource: 'tajweed' | 'seerah' | 'kids_aqidah' | 'kids_manners' | 'kids_prophets' | 'kids_seerah';
  /** Optional structured lesson fields for authored & upcoming Sharia courses. */
  glossaryAr?: Array<{ termAr: string; definitionAr: string }>;
  examplesAr?: string[];
  evidenceAr?: Array<{ textAr: string; sourceRef: string }>;
  summaryPointsAr?: string[];
  reviewNoteAr?: string;
  relatedLessonIds?: string[];
  syllabusStatus?: 'active_adapter' | 'authored_pending_review' | 'planned_syllabus';
}

export interface CurriculumCourse {
  id: string;
  titleAr: string;
  subtitleAr: string;
  trackId: LearningTrackId;
  departmentId: DepartmentId;
  stageId: EducationStageId;
  /** Minimum pass score percentage for course quizzes. */
  passingPercent: number;
  sourceSummaryAr: string;
  /** Course-level governance: if true, each lesson must pass the approved-only human review gate. */
  requiresHumanReviewGate: boolean;
  lessons: UnifiedLesson[];
}

export interface UnifiedQuizMistake {
  questionId: string;
  questionAr: string;
  selectedIndex: number;
  correctIndex: number;
  correctOptionAr: string;
  explanationAr: string;
  sourceRef: string;
}

export interface UnifiedQuizResult {
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  mistakes: UnifiedQuizMistake[];
}

export interface LocalLessonAttempt {
  id: string;
  courseId: string;
  lessonId: string;
  score: number;
  totalQuestions: number;
  percent: number;
  passed: boolean;
  mistakeQuestionIds: string[];
  createdAtIso: string;
}

const LOCAL_CURRICULUM_PROGRESS_KEY = 'hifz_curriculum_progress_v1';

export interface LocalCurriculumProgress {
  completedLessonIds: string[];
  attempts: LocalLessonAttempt[];
}

export function createInitialCurriculumProgress(): LocalCurriculumProgress {
  return {
    completedLessonIds: [],
    attempts: [],
  };
}

export function loadLocalCurriculumProgress(userId?: string | null): LocalCurriculumProgress {
  if (typeof window === 'undefined') return createInitialCurriculumProgress();
  try {
    const key = `${LOCAL_CURRICULUM_PROGRESS_KEY}:${userId || 'guest'}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return createInitialCurriculumProgress();
    const parsed = JSON.parse(raw) as Partial<LocalCurriculumProgress>;
    return {
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds.filter((x): x is string => typeof x === 'string')
        : [],
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts.slice(0, 200) : [],
    };
  } catch {
    return createInitialCurriculumProgress();
  }
}

export function saveLocalCurriculumProgress(
  progress: LocalCurriculumProgress,
  userId?: string | null,
): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${LOCAL_CURRICULUM_PROGRESS_KEY}:${userId || 'guest'}`;
    window.localStorage.setItem(
      key,
      JSON.stringify({
        completedLessonIds: Array.from(new Set(progress.completedLessonIds)),
        attempts: progress.attempts.slice(0, 200),
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Adapter 1: Wraps existing Tajweed units (no content duplication).
 */
export function adaptTajweedCourse(): CurriculumCourse {
  const lessons: UnifiedLesson[] = FULL_TAJWEED_LESSONS.map((unit, idx) => ({
    id: `tajweed:${unit.id}`,
    courseId: 'course-tajweed-hafs',
    order: idx + 1,
    titleAr: unit.title,
    summaryAr: unit.summary,
    objectivesAr: [
      `فهم حكم ${unit.title} من مصادره المعتمدة.`,
      'اجتياز اختبار التطبيق الذاتي لهذا الدرس.',
    ],
    contentParagraphsAr: unit.keyPoints,
    prerequisiteLessonIds: idx > 0 ? [`tajweed:${FULL_TAJWEED_LESSONS[idx - 1].id}`] : [],
    sourceRefs: [unit.sourceRef],
    quiz: unit.quiz.map((q) => ({
      id: q.id,
      questionAr: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanationAr: q.explanation,
      sourceRef: unit.sourceRef,
    })),
    reviewStatus: 'approved',
    legacySource: 'tajweed',
  }));

  return {
    id: 'course-tajweed-hafs',
    titleAr: 'أساسيات التجويد برواية حفص عن عاصم',
    subtitleAr: 'محوّل مباشر لوحدات التجويد الحالية (8 دروس)',
    trackId: 'quran',
    departmentId: 'tajweed_qiraat',
    stageId: 'foundation',
    passingPercent: 70,
    sourceSummaryAr: 'المتون والمراجع الكلاسيكية المعتمدة في كل وحدة من وحدات التجويد الحالية.',
    requiresHumanReviewGate: false,
    lessons,
  };
}

/**
 * Adapter 2: Wraps existing Seerah lessons (no content duplication).
 */
export function adaptSeerahCourse(): CurriculumCourse {
  const lessons: UnifiedLesson[] = SEERAH_LESSONS.map((lesson, idx) => ({
    id: `seerah:${lesson.id}`,
    courseId: 'course-seerah-chronological',
    order: lesson.order,
    titleAr: lesson.title,
    summaryAr: lesson.summary,
    objectivesAr: [
      `التعرف على التسلسل الزمني لـ ${lesson.title}.`,
      'استخلاص الدروس العملية مع التحقق من درجة الرواية.',
    ],
    contentParagraphsAr: lesson.explanation,
    prerequisiteLessonIds: idx > 0 ? [`seerah:${SEERAH_LESSONS[idx - 1].id}`] : [],
    sourceRefs: [...lesson.sources],
    quiz: lesson.quiz.map((q) => ({
      id: q.id,
      questionAr: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanationAr: q.explanation,
      sourceRef: q.sourceRef || lesson.sources[0] || 'مصادر السيرة المعتمدة',
    })),
    reviewStatus: 'approved',
    legacySource: 'seerah',
  }));

  return {
    id: 'course-seerah-chronological',
    titleAr: 'السيرة النبوية المتسلسلة',
    subtitleAr: 'محوّل مباشر لدروس السيرة الحالية (21 درسًا)',
    trackId: 'sciences',
    departmentId: 'seerah',
    stageId: 'building',
    passingPercent: 70,
    sourceSummaryAr: 'مصادر السيرة النبوية الموثقة داخل النظام الحالي مع ملاحظات التوثيق لكل درس.',
    requiresHumanReviewGate: false,
    lessons,
  };
}

/**
 * Adapter 3: Wraps governed Kids/Aqidah/Manners/Prophets content while STRICTLY preserving
 * `reviewStatus: 'pending_review'` until a verified human reviewer approves each item.
 */
export function adaptGovernedCourses(): CurriculumCourse[] {
  const aqidahCourse: CurriculumCourse = {
    id: 'course-aqidah-basics',
    titleAr: 'مبادئ العقيدة الإسلامية الميسّرة',
    subtitleAr: '14 درسًا — محكومة ببوابة المراجعة البشرية',
    trackId: 'sciences',
    departmentId: 'aqidah',
    stageId: 'foundation',
    passingPercent: 75,
    sourceSummaryAr: 'آيات وأحاديث صحيحة موثقة مع كل درس. لا يُعرض للجمهور إلا ما اعتمده مراجع بشري.',
    requiresHumanReviewGate: true,
    lessons: AQIDAH_LESSONS.map((l, idx) => ({
      id: l.id,
      courseId: 'course-aqidah-basics',
      order: idx + 1,
      titleAr: l.title,
      summaryAr: l.summary['10-12'],
      objectivesAr: [`فهم ${l.title} من مصادره الموثقة.`],
      contentParagraphsAr: [l.summary['10-12'], ...l.examples, l.keyTakeaway],
      prerequisiteLessonIds: idx > 0 ? [AQIDAH_LESSONS[idx - 1].id] : [],
      sourceRefs: [l.sourceRef],
      quiz: l.quiz.map((q) => ({
        id: q.id,
        questionAr: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        explanationAr: q.explanation,
        sourceRef: l.sourceRef,
      })),
      reviewStatus: l.reviewStatus,
      legacySource: 'kids_aqidah',
    })),
  };

  const mannersCourse: CurriculumCourse = {
    id: 'course-manners-tazkiyah',
    titleAr: 'الآداب والأخلاق الإسلامية اليومية',
    subtitleAr: '17 درسًا — محكومة ببوابة المراجعة البشرية',
    trackId: 'worship_dhikr',
    departmentId: 'manners_tazkiyah',
    stageId: 'foundation',
    passingPercent: 75,
    sourceSummaryAr: 'مرتبط مباشرة ببيانات الآداب الحالية مع التزام صارم بعدم عرض غير المعتمد.',
    requiresHumanReviewGate: true,
    lessons: MANNERS_LESSONS.map((l, idx) => ({
      id: l.id,
      courseId: 'course-manners-tazkiyah',
      order: idx + 1,
      titleAr: l.title,
      summaryAr: l.summary['10-12'],
      objectivesAr: [`تطبيق ${l.title} في الحياة اليومية.`],
      contentParagraphsAr: [l.summary['10-12'], ...l.examples, l.keyTakeaway],
      prerequisiteLessonIds: [],
      sourceRefs: [l.sourceRef],
      quiz: l.quiz.map((q) => ({
        id: q.id,
        questionAr: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        explanationAr: q.explanation,
        sourceRef: l.sourceRef,
      })),
      reviewStatus: l.reviewStatus,
      legacySource: 'kids_manners',
    })),
  };

  const prophetsCourse: CurriculumCourse = {
    id: 'course-prophets-stories',
    titleAr: 'قصص الأنبياء الموثقة قرآنيًا',
    subtitleAr: '25 قصة — محكومة ببوابة المراجعة البشرية',
    trackId: 'sciences',
    departmentId: 'prophets_history',
    stageId: 'foundation',
    passingPercent: 70,
    sourceSummaryAr: 'قصص الأنبياء الواردة في القرآن الكريم دون تفاصيل أو حوارات مختلقة.',
    requiresHumanReviewGate: true,
    lessons: PROPHETS_STORIES.map((p) => ({
      id: p.id,
      courseId: 'course-prophets-stories',
      order: p.order,
      titleAr: p.nameAr,
      summaryAr: p.intro['10-12'],
      objectivesAr: [`استخلاص الدروس والعبر من قصة ${p.nameAr}.`],
      contentParagraphsAr: [p.intro['10-12'], ...p.events, ...p.lessons],
      prerequisiteLessonIds: [],
      sourceRefs: [p.sourceRef],
      quiz: p.quiz.map((q) => ({
        id: q.id,
        questionAr: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        explanationAr: q.explanation,
        sourceRef: p.sourceRef,
      })),
      reviewStatus: p.reviewStatus,
      legacySource: 'kids_prophets',
    })),
  };

  const kidsSeerahCourse: CurriculumCourse = {
    id: 'course-seerah-kids',
    titleAr: 'مراحل السيرة النبوية الميسّرة للناشئة',
    subtitleAr: '20 مرحلة — محكومة ببوابة المراجعة البشرية',
    trackId: 'family_kids',
    departmentId: 'family_education',
    stageId: 'foundation',
    passingPercent: 70,
    sourceSummaryAr: 'مقتصر على المواقف الثابتة الموثقة مع بوابة اعتماد بشري إلزامية.',
    requiresHumanReviewGate: true,
    lessons: KIDS_SEERAH_STAGES.map((s) => ({
      id: s.id,
      courseId: 'course-seerah-kids',
      order: s.order,
      titleAr: s.titleAr,
      summaryAr: s.story['10-12'],
      objectivesAr: [`معرفة أبرز أحداث مرحلة ${s.titleAr}.`],
      contentParagraphsAr: [s.story['10-12'], ...s.moralLessons],
      prerequisiteLessonIds: [],
      sourceRefs: [...s.sources],
      quiz: s.quiz.map((q) => ({
        id: q.id,
        questionAr: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        explanationAr: q.explanation,
        sourceRef: s.sources[0] ?? 'مصادر السيرة النبوية',
      })),
      reviewStatus: s.reviewStatus,
      legacySource: 'kids_seerah',
    })),
  };

  return [aqidahCourse, mannersCourse, prophetsCourse, kidsSeerahCourse];
}

export function buildAllCurriculumCourses(): CurriculumCourse[] {
  return [adaptTajweedCourse(), adaptSeerahCourse(), ...adaptGovernedCourses()];
}

/**
 * Strictly filters lessons that are safe to display to end users based on human review decisions.
 * Never leaks pending_review or rejected governed lessons.
 */
export function getVisibleLessonsForCourse(
  course: CurriculumCourse,
  decisions: Record<string, ContentReviewDecision>,
): UnifiedLesson[] {
  if (!course.requiresHumanReviewGate) return course.lessons;
  return course.lessons.filter((lesson) => {
    const status = getEffectiveContentStatus(lesson.id, lesson.reviewStatus, decisions);
    return isVisibleToUsers(status);
  });
}

export function canOpenLesson(
  lesson: UnifiedLesson,
  completedLessonIds: readonly string[],
): { allowed: boolean; missingPrerequisiteIds: string[] } {
  const completedSet = new Set(completedLessonIds);
  const missing = lesson.prerequisiteLessonIds.filter((id) => !completedSet.has(id));
  return {
    allowed: missing.length === 0,
    missingPrerequisiteIds: missing,
  };
}

export function gradeUnifiedQuiz(
  questions: readonly UnifiedQuizQuestion[],
  selectedIndices: readonly (number | null)[],
  passingPercent = 70,
): UnifiedQuizResult {
  const total = questions.length;
  if (total === 0) {
    return { score: 0, total: 0, percent: 100, passed: true, mistakes: [] };
  }
  let score = 0;
  const mistakes: UnifiedQuizMistake[] = [];
  questions.forEach((q, idx) => {
    const picked = selectedIndices[idx] ?? -1;
    if (picked === q.correctIndex) {
      score += 1;
    } else {
      mistakes.push({
        questionId: q.id,
        questionAr: q.questionAr,
        selectedIndex: picked,
        correctIndex: q.correctIndex,
        correctOptionAr: q.options[q.correctIndex] ?? '',
        explanationAr: q.explanationAr,
        sourceRef: q.sourceRef,
      });
    }
  });
  const percent = Math.round((score / total) * 100);
  return {
    score,
    total,
    percent,
    passed: percent >= passingPercent,
    mistakes,
  };
}

export function computeCourseCompletion(
  lessons: readonly UnifiedLesson[],
  completedLessonIds: readonly string[],
): { completedCount: number; totalCount: number; percent: number; isCompleted: boolean } {
  const totalCount = lessons.length;
  if (totalCount === 0) {
    return { completedCount: 0, totalCount: 0, percent: 0, isCompleted: false };
  }
  const set = new Set(completedLessonIds);
  const completedCount = lessons.filter((l) => set.has(l.id)).length;
  const percent = Math.round((completedCount / totalCount) * 100);
  return {
    completedCount,
    totalCount,
    percent,
    isCompleted: completedCount === totalCount,
  };
}

/**
 * Compatibility adapter normalizing legacy Firestore `quiz_attempts` & `seerah_quizzes` docs
 * into unified attempt shape without altering stored records.
 */
export function normalizeLegacyQuizAttempt(raw: {
  id: string;
  lessonId: string;
  score: number;
  totalQuestions: number;
  source: 'quiz_attempts' | 'seerah_quizzes';
  createdAtIso?: string;
}): LocalLessonAttempt {
  const total = Math.max(1, Number(raw.totalQuestions) || 1);
  const score = Math.max(0, Math.min(total, Number(raw.score) || 0));
  const percent = Math.round((score / total) * 100);
  return {
    id: `${raw.source}:${raw.id}`,
    courseId: raw.source === 'seerah_quizzes' ? 'course-seerah-chronological' : 'course-tajweed-hafs',
    lessonId: raw.source === 'seerah_quizzes' ? `seerah:${raw.lessonId}` : `tajweed:${raw.lessonId}`,
    score,
    totalQuestions: total,
    percent,
    passed: percent >= 70,
    mistakeQuestionIds: [],
    createdAtIso: raw.createdAtIso ?? '',
  };
}

/**
 * Structured template for future human-authored comparative fiqh issues.
 * Strictly structural — never populated with AI-generated rulings.
 */
export interface ComparativeFiqhIssue {
  issueTitleAr: string;
  imagingAr: string;
  schoolsPositions: {
    hanafi?: string;
    maliki?: string;
    shafii?: string;
    hanbali?: string;
  };
  evidenceNotes: string[];
  disagreementReasonsAr: string[];
  referencesAr: string[];
  practicalNotesAr: string[];
  reviewStatus: 'pending_review';
}

export interface PlannedSyllabusTrack {
  id: string;
  titleAr: string;
  departmentId: DepartmentId;
  stageId: EducationStageId;
  syllabusStatus: 'planned_syllabus';
  reviewStatus: 'pending_review';
  requiresHumanReviewGate: true;
  summaryAr: string;
  topicsAr: string[];
  templateNotesAr?: string;
}

/**
 * Transparent academic roadmaps for advanced Islamic sciences.
 * All entries remain `planned_syllabus` and `pending_review` until authored
 * and approved by qualified human reviewers — never counted as completed lessons
 * and never eligible for certificates.
 */
export const ADVANCED_PLANNED_SYLLABI: readonly PlannedSyllabusTrack[] = [
  {
    id: 'syllabus-comparative-fiqh',
    titleAr: 'الفقه المقارن (المذاهب الأربعة)',
    departmentId: 'fiqh_worship',
    stageId: 'specialization',
    syllabusStatus: 'planned_syllabus',
    reviewStatus: 'pending_review',
    requiresHumanReviewGate: true,
    summaryAr:
      'قالب منهجي مهيأ لعرض المسائل الفقهية وفق المذاهب الأربعة (الحنفي، المالكي، الشافعي، الحنبلي) دون ترجيح ذاتي أو فتاوى مولدة.',
    topicsAr: [
      'عنوان المسألة وتصويرها الفقهي',
      'أقوال المذاهب الأربعة: الحنفي، المالكي، الشافعي، الحنبلي',
      'ملاحظات الأدلة من الكتاب والسنة وآثار السلف',
      'أسباب الخلاف الفقهي المعتبرة',
      'المراجع الفقهية المعتمدة لكل مذهب',
      'ملاحظات تطبيقية وضوابط الإحالة إلى العلماء',
    ],
    templateNotesAr: 'يستخدم القالب البرمجي ComparativeFiqhIssue؛ المحتوى العلمي نفسه لم يُؤلَّف ولم يُعتمد بعد.',
  },
  {
    id: 'syllabus-usul-qawaid-maqasid',
    titleAr: 'أصول الفقه والقواعد الفقهية والمقاصد',
    departmentId: 'fiqh_worship',
    stageId: 'specialization',
    syllabusStatus: 'planned_syllabus',
    reviewStatus: 'pending_review',
    requiresHumanReviewGate: true,
    summaryAr: 'خطة مقرر متدرجة في أصول الاستنباط والقواعد الفقهية الكبرى ومقاصد الشريعة.',
    topicsAr: [
      'التعريف بعلم أصول الفقه وموضوعه وفائدته',
      'الأحكام التكليفية والوضعية',
      'الأدلة المتفق عليها: الكتاب والسنة والإجماع والقياس',
      'الأدلة المختلف فيها عند العلماء',
      'الدلالات اللغوية: العام والخاص والمطلق والمقيد',
      'الأمر والنهي والمنطوق والمفهوم',
      'النسخ والتعارض والترجيح',
      'الاجتهاد والتقليد وضوابط الإفتاء',
      'القواعد الفقهية الخمس الكبرى',
      'قواعد فقهية فرعية تطبيقية',
      'مقاصد الشريعة والضروريات الخمس',
      'التطبيق المنهجي على نصوص منتقاة',
    ],
  },
  {
    id: 'syllabus-hadith-terminology',
    titleAr: 'مصطلح الحديث وعلومه',
    departmentId: 'hadith_sciences',
    stageId: 'consolidation',
    syllabusStatus: 'planned_syllabus',
    reviewStatus: 'pending_review',
    requiresHumanReviewGate: true,
    summaryAr: 'خطة مقرر في علوم الحديث روايةً ودرايةً مع الفصل التام بين النقل المصدري والتدريس المعتمد.',
    topicsAr: [
      'مدخل إلى علم مصطلح الحديث وتاريخ تدوينه',
      'السند والمتن وأهمية الإسناد',
      'الخبر المتواتر والآحاد',
      'الحديث الصحيح والحسن وشروطهما',
      'الحديث الضعيف وأنواعه وحكم العمل به',
      'الانقطاع في السند: المرسل والمنقطع والمعضل والمعلق',
      'علم الجرح والتعديل وطبقات الرواة',
      'علم علل الحديث والحديث الشاذ والمعلل',
      'طرق التحمل والأداء وأشهر المصنفات',
      'منهجية التخريج والبحث في الدواوين الموثقة',
    ],
  },
  {
    id: 'syllabus-arabic-language',
    titleAr: 'اللغة العربية لخدمة فهم النصوص',
    departmentId: 'library_research',
    stageId: 'building',
    syllabusStatus: 'planned_syllabus',
    reviewStatus: 'pending_review',
    requiresHumanReviewGate: true,
    summaryAr: 'خطة مقرر في علوم العربية الأساسية المعينة على فهم القرآن الكريم والسنة النبوية.',
    topicsAr: [
      'أقسام الكلمة وأساسيات الإعراب',
      'الجملة الاسمية ونواسخها',
      'الجملة الفعلية وأركانها',
      'المنصوبات والمجرورات والتوابع',
      'الميزان الصرفي وأبنية الأفعال والمشتقات',
      'مبادئ علم المعاني في البلاغة',
      'مبادئ علم البيان: التشبيه والاستعارة والكناية',
      'مبادئ علم البديع وتطبيقات قرآنية منقولة',
      'الإملاء وعلامات الترقيم والمهارات الكتابية',
    ],
  },
  {
    id: 'syllabus-contemporary-doubts',
    titleAr: 'الشبهات والقضايا المعاصرة (هيكل تخطيطي)',
    departmentId: 'aqidah',
    stageId: 'research_mastery',
    syllabusStatus: 'planned_syllabus',
    reviewStatus: 'pending_review',
    requiresHumanReviewGate: true,
    summaryAr: 'إطار منهجي مستقبل لتناول التساؤلات الفكرية المعاصرة تحت إشراف علمي بشري مباشر فقط.',
    topicsAr: [
      'ضوابط الحوار العلمي والأدب مع المخالف',
      'التمييز بين التساؤل المعرفي الصادق والشبهة الممنهجة',
      'قواعد التحقق من النصوص والاقتباسات قبل الرد',
      'إحالة القضايا التخصصية المعقدة للعلماء والمجامع المعتبرة',
    ],
  },
  {
    id: 'syllabus-seeking-knowledge-research',
    titleAr: 'آداب طلب العلم ومنهجية البحث العلمي',
    departmentId: 'library_research',
    stageId: 'research_mastery',
    syllabusStatus: 'planned_syllabus',
    reviewStatus: 'pending_review',
    requiresHumanReviewGate: true,
    summaryAr: 'إطار مستقبل لبناء مهارات القراءة المنهجية وتوثيق المصادر وعزو الأقوال بدقة.',
    topicsAr: [
      'آداب طالب العلم والتدرج في الطلب',
      'التمييز بين المصادر الأصلية والكتب المختصرة',
      'مهارات الفهرسة والعزو وتوثيق الصفحات والطبعات',
      'مناهج المقارنة العلمية وتجنب النقل غير المحقق',
    ],
  },
];
