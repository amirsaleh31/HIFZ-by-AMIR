export type ChallengeKind =
  | 'memorization'
  | 'revision'
  | 'reading'
  | 'dhikr'
  | 'courses'
  | 'seasonal';

export interface PlatformChallenge {
  id: string;
  kind: ChallengeKind;
  titleAr: string;
  descriptionAr: string;
  goalLabelAr: string;
  targetCount: number;
  durationDays: number;
  participationRulesAr: string;
  calmNoteAr: string;
}

export interface StudyGroupModel {
  id: string;
  nameAr: string;
  descriptionAr: string;
  teacherDisplayName: string;
  privacy: 'private_invite' | 'moderated_open';
  maxMembers: number;
  memberCount: number;
  rulesAr: string;
}

export const PLATFORM_CHALLENGES: readonly PlatformChallenge[] = [
  {
    id: 'ch-rev-steady-7',
    kind: 'revision',
    titleAr: 'أسبوع المراجعة الهادئة',
    descriptionAr: 'حافظ على مراجعة وردك المستحق دون انقطاع خلال 7 أيام بالوتيرة التي تناسبك.',
    goalLabelAr: '7 جلسات مراجعة',
    targetCount: 7,
    durationDays: 7,
    participationRulesAr: 'مشاركة اختيارية ذاتية؛ لا يوجد ترتيب تنافسي أو مقارنة بين المتعلمين.',
    calmNoteAr: 'إذا فاتك يوم فأكمل برفق في اليوم التالي.',
  },
  {
    id: 'ch-reading-page-14',
    kind: 'reading',
    titleAr: 'ملازمة المصحف: صفحة يوميًا',
    descriptionAr: 'قراءة صفحة واحدة على الأقل يوميًا من المصحف الشريف لمدة أسبوعين.',
    goalLabelAr: '14 صفحة',
    targetCount: 14,
    durationDays: 14,
    participationRulesAr: 'يُحتسب التقدم من سجلك الشخصي للمصحف داخل الجهاز أو حسابك.',
    calmNoteAr: 'القليل الدائم خير من الكثير المنقطع.',
  },
  {
    id: 'ch-mem-ayahs-10',
    kind: 'memorization',
    titleAr: 'تثبيت عشر آيات متقنة',
    descriptionAr: 'اختر عشر آيات من السورة التي تحفظها وركّز على إتقانها بالتكرار والتسميع.',
    goalLabelAr: '10 آيات',
    targetCount: 10,
    durationDays: 10,
    participationRulesAr: 'يمكنك التدرج حسب طاقتك اليومية دون أي استعجال.',
    calmNoteAr: 'الهدف هو الإتقان والطمأنينة لا السرعة.',
  },
  {
    id: 'ch-dhikr-morning-7',
    kind: 'dhikr',
    titleAr: 'ورد الصباح والمساء لمدة أسبوع',
    descriptionAr: 'المداومة الهادئة على الأذكار المأثورة المعتمدة من رحلة الذكر.',
    goalLabelAr: '7 أيام',
    targetCount: 7,
    durationDays: 7,
    participationRulesAr: 'مرتبط برحلة الذكر المحلية؛ لا يُعرض أي ذكر غير موثق.',
    calmNoteAr: 'تذكير لطيف بلا ضغط أو ربط النقاط بالأجر.',
  },
  {
    id: 'ch-course-unit-2',
    kind: 'courses',
    titleAr: 'إتمام درسين من المنهج الموحّد',
    descriptionAr: 'اقرأ درسين من مسار التجويد أو السيرة واجتز اختبار الفهم الذاتي لكل منهما.',
    goalLabelAr: 'درسان',
    targetCount: 2,
    durationDays: 14,
    participationRulesAr: 'مشاركة اختيارية لكل الأعمار حسب المرحلة التعليمية.',
    calmNoteAr: 'يمكنك إعادة الاختبار لمراجعة أخطائك بهدوء.',
  },
  {
    id: 'ch-seasonal-ramadan-prep',
    kind: 'seasonal',
    titleAr: 'تحدي موسمي: التهيئة الإيمانية الهادئة',
    descriptionAr: 'برنامج موسمي متوازن يجمع بين التلاوة والمراجعة والأذكار دون إرهاق.',
    goalLabelAr: '10 خطوات متوازنة',
    targetCount: 10,
    durationDays: 30,
    participationRulesAr: 'يتاح طوال الموسم دون موعد إغلاق مُقلق.',
    calmNoteAr: 'التقدم شخصي بالكامل وتستطيع الانسحاب في أي وقت.',
  },
];

export const CHALLENGE_KIND_LABELS_AR: Record<ChallengeKind, string> = {
  memorization: 'الحفظ',
  revision: 'المراجعة',
  reading: 'القراءة',
  dhikr: 'الأذكار',
  courses: 'المقررات',
  seasonal: 'موسمي',
};

export interface LocalChallengeParticipation {
  challengeId: string;
  progressCount: number;
  joinedAtIso: string;
  leftAtIso?: string;
  updatedAtMs?: number;
}

export interface LocalStudyGroupState {
  joinedGroups: StudyGroupModel[];
  createdGroupIds: string[];
}

const CHALLENGES_KEY = 'hifz_challenges_v1';

export function loadLocalChallengeParticipations(
  userId?: string | null,
): Record<string, LocalChallengeParticipation> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${CHALLENGES_KEY}:${userId || 'guest'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalChallengeParticipation>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalChallengeParticipations(
  map: Record<string, LocalChallengeParticipation>,
  userId?: string | null,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${CHALLENGES_KEY}:${userId || 'guest'}`, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function incrementChallengeProgress(
  current: Record<string, LocalChallengeParticipation>,
  challenge: PlatformChallenge,
): Record<string, LocalChallengeParticipation> {
  const nowMs = Date.now();
  const existing = current[challenge.id] ?? {
    challengeId: challenge.id,
    progressCount: 0,
    joinedAtIso: new Date(nowMs).toISOString(),
    updatedAtMs: nowMs,
  };
  return {
    ...current,
    [challenge.id]: {
      ...existing,
      leftAtIso: undefined,
      progressCount: Math.min(challenge.targetCount, existing.progressCount + 1),
      updatedAtMs: nowMs,
    },
  };
}

export function leaveChallenge(
  current: Record<string, LocalChallengeParticipation>,
  challengeId: string,
): Record<string, LocalChallengeParticipation> {
  const next = { ...current };
  delete next[challengeId];
  return next;
}
