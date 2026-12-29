export type KidsAgeGroup = '4-6' | '7-9' | '10-12' | '13+';

export type ReviewStatus = 'pending_review' | 'approved' | 'rejected';

export type NarrationStatus = 'authentic' | 'hasan' | 'disputed_details' | 'quran_direct';

export type KidsTab =
  | 'overview'
  | 'recite'
  | 'aqidah'
  | 'worship'
  | 'prophets'
  | 'seerah'
  | 'manners'
  | 'adhkar'
  | 'games'
  | 'rewards'
  | 'parent';

export interface KidsQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  minAge?: KidsAgeGroup;
  sourceRef?: string;
  reviewStatus?: ReviewStatus;
}

export interface AgeVariantContent {
  '4-6': string;
  '7-9': string;
  '10-12': string;
  '13+': string;
}

export interface VerifiedQuranRef {
  surah: number;
  startAyah: number;
  endAyah?: number;
  label: string;
}

export interface KidsLessonItem {
  id: string;
  category: 'aqidah' | 'manners';
  order: number;
  title: string;
  shortTag: string;
  summary: AgeVariantContent;
  examples: string[];
  keyTakeaway: string;
  scenario?: string;
  quranRefs?: VerifiedQuranRef[];
  sourceRef: string;
  reviewStatus: ReviewStatus;
  questions: string[];
  quiz: KidsQuizQuestion[];
}

export interface WorshipStep {
  id: string;
  order: number;
  title: string;
  kind: 'fard' | 'sunnah' | 'condition' | 'rukn' | 'wajib' | 'dhikr';
  kindLabel: string;
  description: string;
  ageNote: AgeVariantContent;
  transliterationOrDhikr?: string;
  sourceRef: string;
  fiqhNote?: string;
  reviewStatus: ReviewStatus;
}

export interface ProphetStoryItem {
  id: string;
  order: number;
  nameAr: string;
  titleAr: string;
  intro: AgeVariantContent;
  events: string[];
  lessons: string[];
  quranRefs: VerifiedQuranRef[];
  sourceRef: string;
  reviewStatus: ReviewStatus;
  questions: string[];
  quiz: KidsQuizQuestion[];
}

export interface KidsSeerahStage {
  id: string;
  order: number;
  period: 'pre_prophethood' | 'meccan' | 'medinan';
  periodLabel: string;
  titleAr: string;
  story: AgeVariantContent;
  glossary: Array<{ word: string; meaning: string }>;
  moralLessons: string[];
  historicalFact: string;
  narrationStatus: NarrationStatus;
  narrationNote: string;
  sources: string[];
  reviewStatus: ReviewStatus;
  questions: string[];
  quiz: KidsQuizQuestion[];
}

export interface AdhkarCategory {
  id: string;
  title: string;
  description: string;
}

export interface AdhkarItem {
  id: string;
  categoryId: string;
  title: string;
  text: string;
  repeatCount: number;
  simpleMeaning: string;
  sourceRef: string;
  gradeLabel: string;
  narrationStatus: NarrationStatus;
  quranRef?: VerifiedQuranRef;
  reviewStatus: ReviewStatus;
}

export interface KidsBadge {
  id: string;
  title: string;
  description: string;
  requirementText: string;
  minPoints?: number;
  minLessons?: number;
  minQuizzes?: number;
  minAdhkar?: number;
}

export interface KidsQuizAttemptRecord {
  id: string;
  topicId: string;
  topicTitle: string;
  category: string;
  score: number;
  total: number;
  dateIso: string;
}

export interface KidsLocalProgress {
  ageGroup: KidsAgeGroup;
  completedLessons: string[];
  completedWorship: string[];
  completedProphets: string[];
  completedSeerah: string[];
  completedManners: string[];
  favoriteAdhkar: string[];
  adhkarCounts: Record<string, number>;
  points: number;
  stars: number;
  quizAttempts: KidsQuizAttemptRecord[];
  dailyGoalMinutes: number;
  preferredTime: string;
  lastActiveDate: string;
  streakDays: number;
  weeklyMinutes: Record<string, number>;
  parentPinHash: string | null;
}

export const AGE_GROUPS: Array<{ id: KidsAgeGroup; label: string; subtitle: string }> = [
  { id: '4-6', label: '٤ – ٦ سنوات', subtitle: 'كلمات بسيطة جدًا وقصص قصيرة' },
  { id: '7-9', label: '٧ – ٩ سنوات', subtitle: 'شرح مشوق وأمثلة عملية يومية' },
  { id: '10-12', label: '١٠ – ١٢ سنة', subtitle: 'معانٍ أعمق وربط بالقرآن والسنة' },
  { id: '13+', label: '١٣ سنة فأكثر', subtitle: 'تفصيل ومصادر وأسئلة تأملية' },
];
