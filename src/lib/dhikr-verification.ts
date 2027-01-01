import { isAllowedOfficialUrl } from '../data/trustedIslamicSources';
import type { AdhkarItem, ReviewStatus, VerifiedQuranRef } from '../types/kids';

export type DhikrVerificationStatus =
  | 'auto_published_quran'
  | 'auto_published_hadith'
  | 'needs_review'
  | 'unverified';

export type DhikrHadithGradeTier =
  | 'quran_verbatim'
  | 'sahih_muttafaq'
  | 'sahih'
  | 'hasan_sahih'
  | 'hasan'
  | 'disputed'
  | 'weak'
  | 'unknown';

export type DhikrVerificationMethod =
  | 'quran_tanzil_verified'
  | 'documented_primary_source'
  | 'held_for_human_review'
  | 'unverified_source';

export interface DhikrVerificationMeta {
  /** Exact verification status driving auto-publish eligibility. */
  status: DhikrVerificationStatus;
  /** Primary source or book name in Arabic (e.g., صحيح البخاري، صحيح مسلم، القرآن الكريم). */
  sourceBookAr: string;
  /** Hadith number or Surah/Ayah reference in Arabic. */
  referenceNumberAr: string;
  /** Companion / narrator for hadith items (required for auto-publishing a hadith). */
  narratorAr?: string;
  /** Normalized scholarly grade tier used by the deterministic gate. */
  gradeTier: DhikrHadithGradeTier;
  /** Grade text exactly as attributed to the cited reference. */
  gradeAr: string;
  /** Official trusted verification link (must pass `isAllowedOfficialUrl`). */
  verificationUrl: string;
  /** Human-readable name of the verification source website. */
  verificationSourceNameAr: string;
  /** How this record was verified (never AI judgment alone). */
  verificationMethod: DhikrVerificationMethod;
  /** Clear explanation of why the item is auto-published. */
  eligibilityReasonAr: string;
  /** Mandatory explanation when an item is held back from auto-publishing. */
  reviewIssueAr?: string;
  /** Optional editorial note clarifying wording scope or related narrations. */
  textIntegrityNoteAr?: string;
  /** Verified Quran reference for verbatim Tanzil v1.1 rendering. */
  quranRef?: VerifiedQuranRef;
}

export interface VerifiedAdhkarAddition extends AdhkarItem {
  /** Target category in the unified Dhikr Journey view. */
  journeyCategory: 'morning' | 'evening' | 'after_salah' | 'sleep' | 'wakeup' | 'duas';
  verification: DhikrVerificationMeta;
}

export const AUTO_PUBLISHABLE_HADITH_GRADES: ReadonlySet<DhikrHadithGradeTier> = new Set([
  'sahih_muttafaq',
  'sahih',
  'hasan_sahih',
  'hasan',
]);

export const DHIKR_VERIFICATION_STATUS_LABELS_AR: Record<DhikrVerificationStatus, string> = {
  auto_published_quran: 'منشور تلقائيًا · قرآن كريم',
  auto_published_hadith: 'منشور تلقائيًا · حديث ثابت',
  needs_review: 'تحتاج مراجعة لاحقًا',
  unverified: 'تعذر التحقق منها',
};

export interface AutoPublishEvaluation {
  eligible: boolean;
  reasonAr: string;
  missingFields: string[];
}

/**
 * Deterministic, rule-based auto-publish gate for Adhkar items.
 * - Never uses AI judgment as a source of authenticity.
 * - Never treats fame/popularity of a book alone as proof of authenticity.
 * - Quranic adhkar require a valid Tanzil v1.1 Surah/Ayah coordinate + trusted URL.
 * - Hadith adhkar require source book, reference number, narrator, authentic/hasan grade tier,
 *   trusted verification URL, and zero active review issues.
 */
export function evaluateDhikrAutoPublish(
  meta: DhikrVerificationMeta | undefined | null,
): AutoPublishEvaluation {
  if (!meta) {
    return {
      eligible: false,
      reasonAr: 'لا تتوفر بيانات توثيق مكتملة لهذا الذكر.',
      missingFields: ['verification'],
    };
  }

  const missing: string[] = [];
  if (!meta.sourceBookAr.trim()) missing.push('sourceBookAr');
  if (!meta.referenceNumberAr.trim()) missing.push('referenceNumberAr');
  if (!meta.gradeAr.trim()) missing.push('gradeAr');
  if (!meta.verificationUrl.trim() || !isAllowedOfficialUrl(meta.verificationUrl)) {
    missing.push('verificationUrl');
  }

  if (meta.reviewIssueAr && meta.reviewIssueAr.trim().length > 0) {
    return {
      eligible: false,
      reasonAr: meta.reviewIssueAr,
      missingFields: missing,
    };
  }

  if (meta.status === 'auto_published_quran') {
    const q = meta.quranRef;
    const validQuranRef =
      Boolean(q) &&
      Number.isInteger(q!.surah) &&
      q!.surah >= 1 &&
      q!.surah <= 114 &&
      Number.isInteger(q!.startAyah) &&
      q!.startAyah >= 1 &&
      (q!.endAyah === undefined || (Number.isInteger(q!.endAyah) && q!.endAyah >= q!.startAyah));
    if (!validQuranRef) missing.push('quranRef');
    if (meta.gradeTier !== 'quran_verbatim' || meta.verificationMethod !== 'quran_tanzil_verified') {
      return {
        eligible: false,
        reasonAr: 'النص القرآني لا يُنشر تلقائيًا إلا من نسخة Tanzil v1.1 الموثقة.',
        missingFields: missing,
      };
    }
    if (missing.length > 0) {
      return {
        eligible: false,
        reasonAr: 'بيانات توثيق الآية القرآنية غير مكتملة.',
        missingFields: missing,
      };
    }
    return {
      eligible: true,
      reasonAr: meta.eligibilityReasonAr || 'آية قرآنية ثابتة تُعرض حرفيًا من نص Tanzil v1.1 الموثق.',
      missingFields: [],
    };
  }

  if (meta.status === 'auto_published_hadith') {
    if (!meta.narratorAr || !meta.narratorAr.trim()) missing.push('narratorAr');
    if (!AUTO_PUBLISHABLE_HADITH_GRADES.has(meta.gradeTier)) {
      return {
        eligible: false,
        reasonAr: 'درجة الحديث لا تسمح بالنشر التلقائي (ضعيف أو مختلف فيه أو غير محدد).',
        missingFields: missing,
      };
    }
    if (meta.verificationMethod !== 'documented_primary_source') {
      return {
        eligible: false,
        reasonAr: 'طريقة التحقق غير مستوفية لشروط المصدر الحديثي الأولي.',
        missingFields: missing,
      };
    }
    if (missing.length > 0) {
      return {
        eligible: false,
        reasonAr: 'بيانات توثيق الحديث غير مكتملة (المصدر أو الرقم أو الراوي أو رابط التحقق).',
        missingFields: missing,
      };
    }
    return {
      eligible: true,
      reasonAr: meta.eligibilityReasonAr || 'حديث ثابت مستوفٍ لشروط المصدر والرقم والراوي والدرجة ورابط التحقق.',
      missingFields: [],
    };
  }

  return {
    eligible: false,
    reasonAr: meta.reviewIssueAr || 'العنصر غير مستوفٍ لشروط النشر التلقائي ويُحفظ قيد المراجعة.',
    missingFields: missing,
  };
}

export type EffectiveDhikrPublishState =
  | 'auto_published'
  | 'manually_approved'
  | 'held_needs_review'
  | 'held_unverified'
  | 'manually_held'
  | 'manually_rejected';

export interface DhikrPublishResolution {
  visible: boolean;
  state: EffectiveDhikrPublishState;
  reasonAr: string;
}

/**
 * Resolves final visibility of a Dhikr item by combining:
 * 1. Explicit human decisions (when `reviewedByAi === false` — AI can NEVER publish/override)
 * 2. Deterministic verification gate (`evaluateDhikrAutoPublish`) for items with no human override
 */
export function resolveDhikrPublishState(params: {
  meta: DhikrVerificationMeta | undefined;
  humanDecision?: {
    status: ReviewStatus;
    reviewedByAi: boolean;
    reviewerNote?: string;
  } | null;
}): DhikrPublishResolution {
  const decision = params.humanDecision;
  if (decision && decision.reviewedByAi === false) {
    if (decision.status === 'rejected') {
      return {
        visible: false,
        state: 'manually_rejected',
        reasonAr: decision.reviewerNote || 'تم إيقاف عرضه بقرار بشري من لوحة الإدارة.',
      };
    }
    if (decision.status === 'pending_review') {
      return {
        visible: false,
        state: 'manually_held',
        reasonAr: decision.reviewerNote || 'تم تحويله إلى المراجعة البشرية يدويًا من لوحة الإدارة.',
      };
    }
    if (decision.status === 'approved') {
      return {
        visible: true,
        state: 'manually_approved',
        reasonAr: decision.reviewerNote || 'معتمد يدويًا بقرار بشري موثق.',
      };
    }
  }

  const autoEval = evaluateDhikrAutoPublish(params.meta);
  if (autoEval.eligible) {
    return {
      visible: true,
      state: 'auto_published',
      reasonAr: autoEval.reasonAr,
    };
  }

  if (params.meta?.status === 'unverified') {
    return {
      visible: false,
      state: 'held_unverified',
      reasonAr: autoEval.reasonAr,
    };
  }

  return {
    visible: false,
    state: 'held_needs_review',
    reasonAr: autoEval.reasonAr,
  };
}

/**
 * Explicit verification classification for ALL 17 original records in `ADHKAR_ITEMS`.
 * Zero existing records are deleted; mismatched, disputed, weak, composite, or partial items
 * are preserved intact and held back from auto-publishing.
 */
export const LEGACY_ADHKAR_VERIFICATION: Record<string, DhikrVerificationMeta> = {
  'dh-m1': {
    status: 'unverified',
    sourceBookAr: 'صحيح مسلم (عدم تطابق العنوان مع النص)',
    referenceNumberAr: 'حديث رقم ٢٧٢٣ (لا يطابق عنوان سيد الاستغفار)',
    narratorAr: 'عبد الله بن مسعود رضي الله عنه (للنص فقط)',
    gradeTier: 'unknown',
    gradeAr: 'يحتاج تصحيحًا — عدم تطابق العنوان والنص',
    verificationUrl: 'https://sunnah.com/muslim:2723',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'unverified_source',
    eligibilityReasonAr: '',
    reviewIssueAr:
      'العنوان المسجل «سيد الاستغفار» بينما النص المعروض هو مطلع ذكر الصباح من صحيح مسلم (٢٧٢٣)، وليس حديث سيد الاستغفار في صحيح البخاري (٦٣٠٦). أُضيف النص الصحيح الكامل لسيد الاستغفار ولذكر الصباح ضمن السجل الموثق لمنع الخطأ والتكرار.',
  },
  'dh-m2': {
    status: 'needs_review',
    sourceBookAr: 'سنن أبي داود',
    referenceNumberAr: 'حديث رقم ٥٠٧٢',
    narratorAr: 'أبو سلام عن رجل خدم النبي ﷺ',
    gradeTier: 'disputed',
    gradeAr: 'مختلف فيه — ضعّف الألباني إسناد أبي داود (٥٠٧٢) وحسّن غيره معناه بشواهده',
    verificationUrl: 'https://sunnah.com/abudawud:5072',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'held_for_human_review',
    eligibilityReasonAr: '',
    reviewIssueAr:
      'لفظ «رضينا/رضيت» مقيدًا بالصباح والمساء ثلاث مرات مختلف في إسناده (أبو داود ٥٠٧٢ ضعّفه الألباني للإرسال والجهالة في سنده)، فلا يُنشر تلقائيًا ويُترك لمراجعة مختص للبت في إسناده أو استبداله بلفظ صحيح مسلم (١٨٨٤) / أبي داود (١٥٢٩) دون تقييد.',
  },
  'dh-m3': {
    status: 'auto_published_hadith',
    sourceBookAr: 'سنن ابن ماجه',
    referenceNumberAr: 'حديث رقم ٩٢٥ (بعد السلام من صلاة الصبح)',
    narratorAr: 'أم سلمة رضي الله عنها',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (دار السلام / الألباني)',
    verificationUrl: 'https://sunnah.com/ibnmajah:925',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'documented_primary_source',
    eligibilityReasonAr: 'حديث صحيح كامل النص مع توثيق الكتاب والرقم والراوي ورابط التحقق الرسمي.',
  },
  'dh-e1': {
    status: 'unverified',
    sourceBookAr: 'صحيح مسلم',
    referenceNumberAr: 'حديث رقم ٢٧٢٣',
    narratorAr: 'عبد الله بن مسعود رضي الله عنه',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (مقتطف جزئي في هذا السجل)',
    verificationUrl: 'https://sunnah.com/muslim:2723',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'unverified_source',
    eligibilityReasonAr: '',
    reviewIssueAr:
      'هذا السجل القديم يعرض الجملة الأولى فقط من ذكر المساء في صحيح مسلم (٢٧٢٣) دون بقية الذكر المأثور. حُجب من النشر التلقائي منعًا للاختصار والتكرار، وعُرض النص الكامل الموثق في السجل (dh-v-amsayna-full).',
  },
  'dh-e2': {
    status: 'auto_published_hadith',
    sourceBookAr: 'سنن أبي داود وجامع الترمذي',
    referenceNumberAr: 'أبو داود (٥٠٨٨) · الترمذي (٣٣٨٨)',
    narratorAr: 'عثمان بن عفان رضي الله عنه',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (قال الترمذي: حسن صحيح غريب، وصححه الألباني)',
    verificationUrl: 'https://sunnah.com/abudawud:5088',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'documented_primary_source',
    eligibilityReasonAr: 'حديث ثابت كامل النص مع تكراره المأثور (ثلاث مرات صباحًا ومساءً) ومصدره وراويه ورابط التحقق.',
  },
  'dh-s1': {
    status: 'auto_published_hadith',
    sourceBookAr: 'صحيح البخاري',
    referenceNumberAr: 'حديث رقم ٦٣٢٤ (كتاب الدعوات)',
    narratorAr: 'حذيفة بن اليمان رضي الله عنه',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (رواه البخاري)',
    verificationUrl: 'https://sunnah.com/bukhari:6324',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'documented_primary_source',
    eligibilityReasonAr: 'حديث صحيح كامل النص في صحيح البخاري برقم (٦٣٢٤) مطابق للفظ المعروض.',
    textIntegrityNoteAr: 'اللفظ المعروض «بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا» يوافق صحيح البخاري (٦٣٢٤)؛ ويُشار إلى أن السجل القديم ذكر رقم (٦٣١٤) الذي ورد فيه بلفظ «اللَّهُمَّ بِاسْمِكَ أَمُوتُ وَأَحْيَا» بتقديم لفظ الجلالة.',
  },
  'dh-s2': {
    status: 'auto_published_hadith',
    sourceBookAr: 'صحيح البخاري',
    referenceNumberAr: 'حديث رقم ٦٣١٢ (كتاب الدعوات)',
    narratorAr: 'حذيفة بن اليمان رضي الله عنه',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (رواه البخاري)',
    verificationUrl: 'https://sunnah.com/bukhari:6312',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'documented_primary_source',
    eligibilityReasonAr: 'حديث صحيح كامل النص في صحيح البخاري (٦٣١٢، ٦٣١٤، ٦٣٢٤).',
  },
  'dh-p1': {
    status: 'auto_published_hadith',
    sourceBookAr: 'صحيح مسلم',
    referenceNumberAr: 'حديث رقم ٥٩١ (كتاب المساجد ومواضع الصلاة)',
    narratorAr: 'ثوبان رضي الله عنه',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (رواه مسلم)',
    verificationUrl: 'https://sunnah.com/muslim:591',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'documented_primary_source',
    eligibilityReasonAr: 'حديث صحيح كامل النص عقب الانصراف من الصلاة المكتوبة مع مصدره وراويه ورابط التحقق.',
  },
  'dh-p2': {
    status: 'unverified',
    sourceBookAr: 'صحيح مسلم',
    referenceNumberAr: 'حديث رقم ٥٩٧',
    narratorAr: 'أبو هريرة رضي الله عنه',
    gradeTier: 'unknown',
    gradeAr: 'صيغة تلخيصية وليست نص الذكر الكامل',
    verificationUrl: 'https://sunnah.com/muslim:597',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'unverified_source',
    eligibilityReasonAr: '',
    reviewIssueAr:
      'يعرض هذا السجل عبارة تلخيصية («وتُختم المئة بالتهليل») بدلًا من لفظ التهليل الكامل الوارد في صحيح مسلم (٥٩٧). حُجب منعًا للاختصار والتكرار، وعُرض النص الكامل الموثق في السجل (dh-v-tasbih-99-full).',
  },
  'dh-d1': {
    status: 'needs_review',
    sourceBookAr: 'سنن أبي داود وجامع الترمذي (حديثان مدمجان)',
    referenceNumberAr: 'أبو داود (٣٧٦٧، ٤٠٢٣) · الترمذي (٣٤٥٨)',
    narratorAr: 'عائشة رضي الله عنها ومعاذ بن أنس رضي الله عنه',
    gradeTier: 'unknown',
    gradeAr: 'يجمع حديثين منفصلين بصياغة تحريرية',
    verificationUrl: 'https://sunnah.com/tirmidhi:3458',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'held_for_human_review',
    eligibilityReasonAr: '',
    reviewIssueAr:
      'يدمج هذا السجل القديم حديث التسمية قبل الطعام (أبو داود ٣٧٦٧، عن عائشة) وحديث الحمد بعد الطعام (أبو داود ٤٠٢٣ والترمذي ٣٤٥٨، عن معاذ بن أنس) في نص واحد. فُصلا إلى سجلين موثقين مستقلين (dh-v-food-before و dh-v-food-after) لمنع الخلط بين الرواة والأحكام.',
  },
  'dh-d2': {
    status: 'auto_published_hadith',
    sourceBookAr: 'سنن أبي داود وجامع الترمذي',
    referenceNumberAr: 'أبو داود (٥٠٩٥) · الترمذي (٣٤٢٦)',
    narratorAr: 'أنس بن مالك رضي الله عنه',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (الترمذي: حسن صحيح غريب، وصححه الألباني)',
    verificationUrl: 'https://sunnah.com/abudawud:5095',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'documented_primary_source',
    eligibilityReasonAr: 'حديث صحيح كامل النص لدعاء الخروج من المنزل مع توثيق الكتابين والراوي والدرجة ورابط التحقق.',
  },
  'dh-d3': {
    status: 'needs_review',
    sourceBookAr: 'سنن أبي داود (مع أصل عام في صحيح مسلم)',
    referenceNumberAr: 'أبو داود (٥٠٩٦) · مسلم (٢٠١٨)',
    narratorAr: 'أبو مالك الأشعري رضي الله عنه (عن شريح بن عبيد — انقطاع)',
    gradeTier: 'weak',
    gradeAr: 'ضعيف الإسناد (الألباني — السلسلة الضعيفة ٥٨٣٢)',
    verificationUrl: 'https://sunnah.com/abudawud:5096',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'held_for_human_review',
    eligibilityReasonAr: '',
    reviewIssueAr:
      'لفظ «بسم الله ولجنا وبسم الله خرجنا» في سنن أبي داود (٥٠٩٦) ضعّفه الألباني لانقطاع الإسناد بين شريح بن عبيد وأبي مالك الأشعري (السلسلة الضعيفة ٥٨٣٢، بعد تراجعه عن تحسينه سابقًا). لذا لا يُنشر تلقائيًا، ويبقى أصل ذكر الله والسلام عند الدخول ثابتًا في صحيح مسلم (٢٠١٨).',
  },
  'dh-d4': {
    status: 'auto_published_hadith',
    sourceBookAr: 'صحيح مسلم',
    referenceNumberAr: 'حديث رقم ٧١٣ (كتاب صلاة المسافرين وقصرها)',
    narratorAr: 'أبو حميد أو أبو أسيد رضي الله عنهما',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (رواه مسلم)',
    verificationUrl: 'https://sunnah.com/muslim:713',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'documented_primary_source',
    eligibilityReasonAr: 'حديث صحيح كامل النص لدعاء دخول المسجد مع مصدره ورقمه وراويه ورابط التحقق.',
  },
  'dh-d5': {
    status: 'auto_published_hadith',
    sourceBookAr: 'صحيح مسلم',
    referenceNumberAr: 'حديث رقم ٧١٣ (كتاب صلاة المسافرين وقصرها)',
    narratorAr: 'أبو حميد أو أبو أسيد رضي الله عنهما',
    gradeTier: 'sahih',
    gradeAr: 'صحيح (رواه مسلم)',
    verificationUrl: 'https://sunnah.com/muslim:713',
    verificationSourceNameAr: 'Sunnah.com (موسوعة الحديث)',
    verificationMethod: 'documented_primary_source',
    eligibilityReasonAr: 'حديث صحيح كامل النص لدعاء الخروج من المسجد مع مصدره ورقمه وراويه ورابط التحقق.',
  },
  'dh-q1': {
    status: 'auto_published_quran',
    sourceBookAr: 'القرآن الكريم — سورة طه',
    referenceNumberAr: 'الآية ١١٤',
    gradeTier: 'quran_verbatim',
    gradeAr: 'آية قرآنية ثابتة (نص Tanzil v1.1 · SHA-256)',
    verificationUrl: 'https://tanzil.net/#20:114',
    verificationSourceNameAr: 'مشروع تنزيل (Tanzil.net)',
    verificationMethod: 'quran_tanzil_verified',
    eligibilityReasonAr: 'دعاء قرآني ثابت يُعرض حرفيًا من ملف Tanzil v1.1 الموثق ببصمة SHA-256 دون أي تعديل.',
    quranRef: { surah: 20, startAyah: 114, endAyah: 114, label: 'سورة طه: ١١٤' },
  },
  'dh-q2': {
    status: 'auto_published_quran',
    sourceBookAr: 'القرآن الكريم — سورة البقرة',
    referenceNumberAr: 'الآية ٢٠١',
    gradeTier: 'quran_verbatim',
    gradeAr: 'آية قرآنية ثابتة (نص Tanzil v1.1 · SHA-256)',
    verificationUrl: 'https://tanzil.net/#2:201',
    verificationSourceNameAr: 'مشروع تنزيل (Tanzil.net)',
    verificationMethod: 'quran_tanzil_verified',
    eligibilityReasonAr: 'دعاء قرآني ثابت يُعرض حرفيًا من ملف Tanzil v1.1 الموثق ببصمة SHA-256 دون أي تعديل.',
    quranRef: { surah: 2, startAyah: 201, endAyah: 201, label: 'سورة البقرة: ٢٠١' },
  },
  'dh-q3': {
    status: 'auto_published_quran',
    sourceBookAr: 'القرآن الكريم — سورة الإسراء',
    referenceNumberAr: 'الآية ٢٤',
    gradeTier: 'quran_verbatim',
    gradeAr: 'آية قرآنية ثابتة (نص Tanzil v1.1 · SHA-256)',
    verificationUrl: 'https://tanzil.net/#17:24',
    verificationSourceNameAr: 'مشروع تنزيل (Tanzil.net)',
    verificationMethod: 'quran_tanzil_verified',
    eligibilityReasonAr: 'دعاء قرآني ثابت يُعرض حرفيًا من ملف Tanzil v1.1 الموثق ببصمة SHA-256 دون أي تعديل.',
    quranRef: { surah: 17, startAyah: 24, endAyah: 24, label: 'سورة الإسراء: ٢٤' },
  },
};
