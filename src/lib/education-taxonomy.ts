import type { AppRoute } from '../types/navigation';

/** The 5 unified learning tracks of HIFZ by AMIR. */
export type LearningTrackId =
  | 'quran'
  | 'sciences'
  | 'worship_dhikr'
  | 'family_kids'
  | 'research';

/** The 5 readiness-based educational stages (strictly independent of age or elapsed time). */
export type EducationStageId =
  | 'foundation'
  | 'building'
  | 'consolidation'
  | 'specialization'
  | 'research_mastery';

/** The 12 scientific departments of the unified Islamic education platform. */
export type DepartmentId =
  | 'quran_mushaf'
  | 'tajweed_qiraat'
  | 'tafsir_quran_sciences'
  | 'hadith_sciences'
  | 'aqidah'
  | 'fiqh_worship'
  | 'seerah'
  | 'prophets_history'
  | 'manners_tazkiyah'
  | 'adhkar_duas'
  | 'family_education'
  | 'library_research';

export interface LearningTrack {
  id: LearningTrackId;
  order: number;
  titleAr: string;
  subtitleAr: string;
  descriptionAr: string;
  primaryRoute: AppRoute;
  departmentIds: DepartmentId[];
}

export interface EducationStage {
  id: EducationStageId;
  order: number;
  titleEn: string;
  titleAr: string;
  descriptionAr: string;
  /** Minimum verified requirements to transition INTO this stage (never based on age or time). */
  requiredCompletedLessons: number;
  requiredMinAvgQuizPct: number;
  requiredCompletedCourses: number;
}

export interface ScientificDepartment {
  id: DepartmentId;
  order: number;
  titleAr: string;
  descriptionAr: string;
  trackId: LearningTrackId;
  defaultRoute: AppRoute;
  secondaryRoutes?: AppRoute[];
  recommendedStage: EducationStageId;
  /** True if primary interactive content is currently accessible; false if strictly pending human review or planned. */
  hasActiveModule: boolean;
  governanceNoteAr: string;
}

export const LEARNING_TRACKS: readonly LearningTrack[] = [
  {
    id: 'quran',
    order: 1,
    titleAr: 'القرآن الكريم',
    subtitleAr: 'القراءة والحفظ والمراجعة والتسميع والتجويد',
    descriptionAr: 'المسار المركزي المرتبط مباشرةً بنص Tanzil العثماني v1.1 الموثق وبمحرك التكرار المتباعد الحالي.',
    primaryRoute: 'mushaf',
    departmentIds: ['quran_mushaf', 'tajweed_qiraat'],
  },
  {
    id: 'sciences',
    order: 2,
    titleAr: 'العلوم الشرعية',
    subtitleAr: 'التفسير والحديث والعقيدة والفقه والسيرة والتاريخ',
    descriptionAr: 'بناء معرفي متدرج من مصادر معتمدة مع تمييز واضح بين النص المنقول والمحتوى المنتظر للمراجعة البشرية.',
    primaryRoute: 'courses',
    departmentIds: ['tafsir_quran_sciences', 'hadith_sciences', 'aqidah', 'fiqh_worship', 'seerah', 'prophets_history'],
  },
  {
    id: 'worship_dhikr',
    order: 3,
    titleAr: 'العبادة والذكر والتزكية',
    subtitleAr: 'رحلة الذكر اليومية والآداب والأخلاق والتحديات الهادئة',
    descriptionAr: 'متابعة يومية هادئة للأذكار المأثورة والأدعية الثابتة وتزكية النفس دون ضغط أو ربط النقاط بالأجر.',
    primaryRoute: 'dhikr',
    departmentIds: ['adhkar_duas', 'manners_tazkiyah'],
  },
  {
    id: 'family_kids',
    order: 4,
    titleAr: 'الأسرة والأطفال',
    subtitleAr: 'براعم الإيمان ولوحة ولي الأمر والتربية الهادئة',
    descriptionAr: 'تجربة محمية للأطفال بإشراف ولي الأمر مع حجب تام لأي محتوى ديني قيد المراجعة البشرية.',
    primaryRoute: 'kids',
    departmentIds: ['family_education'],
  },
  {
    id: 'research',
    order: 5,
    titleAr: 'البحث والمكتبة',
    subtitleAr: 'المكتبة الإسلامية الموثقة والبحث الشامل والمساعد التعليمي',
    descriptionAr: 'الوصول المنظم إلى المراجع والكتب الرسمية عبر نطاقات موثوقة، مع فصل واضح عن الفتوى.',
    primaryRoute: 'library',
    departmentIds: ['library_research'],
  },
];

export const EDUCATION_STAGES: readonly EducationStage[] = [
  {
    id: 'foundation',
    order: 1,
    titleEn: 'Foundation',
    titleAr: 'التأسيس',
    descriptionAr: 'فهم الأساسيات وبداية الألفة مع المصحف والآداب والأذكار والوحدات الميسرة.',
    requiredCompletedLessons: 0,
    requiredMinAvgQuizPct: 0,
    requiredCompletedCourses: 0,
  },
  {
    id: 'building',
    order: 2,
    titleEn: 'Building',
    titleAr: 'البناء',
    descriptionAr: 'توسيع الحفظ والمهارات المنهجية مع اجتياز اختبارات الدروس الأساسية بإتقان.',
    requiredCompletedLessons: 5,
    requiredMinAvgQuizPct: 65,
    requiredCompletedCourses: 0,
  },
  {
    id: 'consolidation',
    order: 3,
    titleEn: 'Consolidation',
    titleAr: 'التثبيت',
    descriptionAr: 'تثبيت المحفوظ وتكامل فهم التجويد والتفسير والسيرة مع مراجعة منتظمة.',
    requiredCompletedLessons: 15,
    requiredMinAvgQuizPct: 75,
    requiredCompletedCourses: 1,
  },
  {
    id: 'specialization',
    order: 4,
    titleEn: 'Specialization',
    titleAr: 'التخصص',
    descriptionAr: 'دراسة معمّقة في أقسام العلوم الشرعية والربط بين المصادر والمقررات المتعددة.',
    requiredCompletedLessons: 30,
    requiredMinAvgQuizPct: 80,
    requiredCompletedCourses: 2,
  },
  {
    id: 'research_mastery',
    order: 5,
    titleEn: 'Research Mastery',
    titleAr: 'الإتقان البحثي',
    descriptionAr: 'القدرة على التحقق من المصادر والبحث المنهجي والمقارنة العلمية المنضبطة.',
    requiredCompletedLessons: 50,
    requiredMinAvgQuizPct: 85,
    requiredCompletedCourses: 3,
  },
];

export const SCIENTIFIC_DEPARTMENTS: readonly ScientificDepartment[] = [
  {
    id: 'quran_mushaf',
    order: 1,
    titleAr: 'القرآن والمصحف',
    descriptionAr: 'المصحف النصي والمصور، الحفظ، المراجعة المتباعدة، والتسميع الذكي المباشر.',
    trackId: 'quran',
    defaultRoute: 'mushaf',
    secondaryRoutes: ['memorize', 'review', 'recite', 'reciters'],
    recommendedStage: 'foundation',
    hasActiveModule: true,
    governanceNoteAr: 'مبني على نص Tanzil Uthmani v1.1 ببصمة SHA-256 محفوظة.',
  },
  {
    id: 'tajweed_qiraat',
    order: 2,
    titleAr: 'التجويد والقراءات',
    descriptionAr: 'دروس التجويد التطبيقية برواية حفص عن عاصم مع اختبارات تقييم ذاتية.',
    trackId: 'quran',
    defaultRoute: 'tajweed',
    secondaryRoutes: ['courses'],
    recommendedStage: 'foundation',
    hasActiveModule: true,
    governanceNoteAr: 'مرتبط مباشرة بوحدات التجويد الحالية (8 وحدات).',
  },
  {
    id: 'tafsir_quran_sciences',
    order: 3,
    titleAr: 'التفسير وعلوم القرآن',
    descriptionAr: 'التفسير المعتمد من مصادر موثوقة مع نسبة كل قول لمصدره.',
    trackId: 'sciences',
    defaultRoute: 'tafsir',
    recommendedStage: 'building',
    hasActiveModule: true,
    governanceNoteAr: 'يعرض نصوص المصادر المنسوبة فقط دون خلط مع الشرح المولد.',
  },
  {
    id: 'hadith_sciences',
    order: 4,
    titleAr: 'الحديث وعلومه',
    descriptionAr: 'تصفح 8 دواوين حديثية عربية موثقة مع عرض درجة التصحيح المنسوبة.',
    trackId: 'sciences',
    defaultRoute: 'hadith',
    recommendedStage: 'building',
    hasActiveModule: true,
    governanceNoteAr: 'ينقل النصوص والأحكام (صحيح/حسن/ضعيف) من مصادرها دون توليد. دروس مصطلح الحديث والإسناد والعلل والرجال قيد الإعداد والمراجعة البشرية.',
  },
  {
    id: 'aqidah',
    order: 5,
    titleAr: 'العقيدة',
    descriptionAr: 'مبادئ العقيدة الإسلامية الصحيحة الموثقة بآيات وأحاديث صحيحة.',
    trackId: 'sciences',
    defaultRoute: 'courses',
    secondaryRoutes: ['kids'],
    recommendedStage: 'foundation',
    hasActiveModule: true,
    governanceNoteAr: 'الدروس الدينية الجديدة تبقى قيد المراجعة البشرية قبل عرضها للجمهور.',
  },
  {
    id: 'fiqh_worship',
    order: 6,
    titleAr: 'الفقه والعبادات',
    descriptionAr: 'الوضوء والصلاة وأركان العبادة العملية مع احترام المذاهب الأربعة (الحنفي والمالكي والشافعي والحنبلي).',
    trackId: 'sciences',
    defaultRoute: 'courses',
    secondaryRoutes: ['ask-religion'],
    recommendedStage: 'foundation',
    hasActiveModule: true,
    governanceNoteAr: 'المسائل الخلافية والفتاوى الخاصة تُحال دومًا إلى العلماء المعتمدين؛ ومقررات الفقه المقارن وأصول الفقه والقواعد والمقاصد واللغة العربية بانتظار تأليف ومراجعة بشرية.',
  },
  {
    id: 'seerah',
    order: 7,
    titleAr: 'السيرة النبوية',
    descriptionAr: 'السيرة النبوية المتسلسلة (21 درسًا) مع التمييز بين درجات الثبوت.',
    trackId: 'sciences',
    defaultRoute: 'seerah',
    secondaryRoutes: ['courses'],
    recommendedStage: 'building',
    hasActiveModule: true,
    governanceNoteAr: 'مرتبط بمحول مباشر إلى بيانات السيرة الحالية دون تكرار.',
  },
  {
    id: 'prophets_history',
    order: 8,
    titleAr: 'قصص الأنبياء والتاريخ',
    descriptionAr: 'قصص الأنبياء الـ25 الموثقة قرآنيًا دون إضافات أو حوارات مختلقة.',
    trackId: 'sciences',
    defaultRoute: 'courses',
    secondaryRoutes: ['kids'],
    recommendedStage: 'foundation',
    hasActiveModule: true,
    governanceNoteAr: 'خاضع لبوابة الاعتماد البشري (pending_review حتى يراجعه مختص).',
  },
  {
    id: 'manners_tazkiyah',
    order: 9,
    titleAr: 'الأخلاق والتزكية',
    descriptionAr: 'الآداب الإسلامية اليومية وتزكية النفس والسلوك الحسن.',
    trackId: 'worship_dhikr',
    defaultRoute: 'courses',
    secondaryRoutes: ['kids', 'challenges'],
    recommendedStage: 'foundation',
    hasActiveModule: true,
    governanceNoteAr: 'خاضع لبوابة الاعتماد البشري والمصادر الموثقة.',
  },
  {
    id: 'adhkar_duas',
    order: 10,
    titleAr: 'الأذكار والأدعية',
    descriptionAr: 'رحلة الذكر المستقلة للكبار والأطفال مع عداد التكرار والورد اليومي.',
    trackId: 'worship_dhikr',
    defaultRoute: 'dhikr',
    recommendedStage: 'foundation',
    hasActiveModule: true,
    governanceNoteAr: 'مفصول عن قسم الأطفال مع إبقاء التوافق القديم، ومرتبط بالمصادر المأثورة.',
  },
  {
    id: 'family_education',
    order: 11,
    titleAr: 'الأسرة والتربية',
    descriptionAr: 'براعم الإيمان ولوحة ولي الأمر وحماية خصوصية الأطفال وإدارة المعلمين.',
    trackId: 'family_kids',
    defaultRoute: 'kids',
    secondaryRoutes: ['challenges', 'teacher'],
    recommendedStage: 'foundation',
    hasActiveModule: true,
    governanceNoteAr: 'بيانات الأطفال معزولة عن أي مستخدم غير مخوّل.',
  },
  {
    id: 'library_research',
    order: 12,
    titleAr: 'المكتبة والبحث العلمي',
    descriptionAr: 'مكتبة رقمية منظمة بروابط رسمية مرخصة ونطاقات آمنة وبحث شامل.',
    trackId: 'research',
    defaultRoute: 'library',
    secondaryRoutes: ['ask-religion', 'assistant'],
    recommendedStage: 'consolidation',
    hasActiveModule: true,
    governanceNoteAr: 'لا يُعاد نشر أي كتاب قبل التحقق من حقوقه؛ روابط موثقة فقط.',
  },
];

export interface StageReadinessInput {
  currentStageId: EducationStageId;
  completedLessonsCount: number;
  avgQuizPercent: number;
  completedCoursesCount: number;
  /** Ignored intentionally: stage progression MUST NEVER depend on age or elapsed time. */
  userAgeYears?: number;
  /** Ignored intentionally: stage progression MUST NEVER depend on days since registration. */
  daysSinceSignup?: number;
}

export interface StageReadinessResult {
  currentStage: EducationStage;
  nextStage: EducationStage | null;
  readyForNext: boolean;
  unmetRequirementsAr: string[];
  progressChecks: {
    lessonsMet: boolean;
    quizMet: boolean;
    coursesMet: boolean;
  };
}

export function getEducationStageById(id: EducationStageId): EducationStage {
  return EDUCATION_STAGES.find((s) => s.id === id) ?? EDUCATION_STAGES[0];
}

export function getTrackById(id: LearningTrackId): LearningTrack | undefined {
  return LEARNING_TRACKS.find((t) => t.id === id);
}

export function getDepartmentsForTrack(trackId: LearningTrackId): ScientificDepartment[] {
  return SCIENTIFIC_DEPARTMENTS.filter((d) => d.trackId === trackId);
}

/**
 * Evaluates readiness to advance to the next educational stage strictly from
 * verified learning metrics — NEVER from user age or elapsed calendar time.
 */
export function evaluateStageReadiness(input: StageReadinessInput): StageReadinessResult {
  const currentStage = getEducationStageById(input.currentStageId);
  const nextStage = EDUCATION_STAGES.find((s) => s.order === currentStage.order + 1) ?? null;

  if (!nextStage) {
    return {
      currentStage,
      nextStage: null,
      readyForNext: false,
      unmetRequirementsAr: [],
      progressChecks: { lessonsMet: true, quizMet: true, coursesMet: true },
    };
  }

  const safeLessons = Math.max(0, Math.floor(input.completedLessonsCount));
  const safeAvg = Math.max(0, Math.min(100, input.avgQuizPercent));
  const safeCourses = Math.max(0, Math.floor(input.completedCoursesCount));

  const lessonsMet = safeLessons >= nextStage.requiredCompletedLessons;
  const quizMet = safeAvg >= nextStage.requiredMinAvgQuizPct;
  const coursesMet = safeCourses >= nextStage.requiredCompletedCourses;

  const unmetRequirementsAr: string[] = [];
  if (!lessonsMet) {
    unmetRequirementsAr.push(
      `إكمال ${nextStage.requiredCompletedLessons} درسًا (الحالي: ${safeLessons}).`,
    );
  }
  if (!quizMet) {
    unmetRequirementsAr.push(
      `تحقيق متوسط اختبارات لا يقل عن ${nextStage.requiredMinAvgQuizPct}% (الحالي: ${Math.round(safeAvg)}%).`,
    );
  }
  if (!coursesMet) {
    unmetRequirementsAr.push(
      `إتمام ${nextStage.requiredCompletedCourses} مقررًا كاملًا (الحالي: ${safeCourses}).`,
    );
  }

  return {
    currentStage,
    nextStage,
    readyForNext: lessonsMet && quizMet && coursesMet,
    unmetRequirementsAr,
    progressChecks: { lessonsMet, quizMet, coursesMet },
  };
}
