import { isAllowedOfficialUrl } from '../data/trustedIslamicSources';

export type LibraryCategoryId =
  | 'tafsir'
  | 'hadith'
  | 'aqidah'
  | 'fiqh'
  | 'usul'
  | 'arabic'
  | 'seerah'
  | 'history'
  | 'manners'
  | 'education'
  | 'kids'
  | 'quran_sciences';

export const LIBRARY_CATEGORY_LABELS_AR: Record<LibraryCategoryId, string> = {
  tafsir: 'التفسير',
  hadith: 'الحديث وعلومه',
  aqidah: 'العقيدة',
  fiqh: 'الفقه والعبادات',
  usul: 'أصول الفقه والقواعد',
  arabic: 'اللغة العربية',
  seerah: 'السيرة النبوية',
  history: 'التاريخ',
  manners: 'الأخلاق والتزكية',
  education: 'التربية',
  kids: 'كتب الأطفال',
  quran_sciences: 'علوم القرآن',
};

export type LibraryAvailabilityMode =
  | 'internal_module'
  | 'official_external_reference'
  | 'bibliographic_pending_license';

export interface LibraryBookEntry {
  id: string;
  titleAr: string;
  authorAr: string;
  editionNoteAr: string;
  category: LibraryCategoryId;
  sourceNameAr: string;
  /** Official verified external reference URL only (never re-hosted PDF without license check). */
  officialUrl: string;
  licenseNoteAr: string;
  /** Honest availability flag — never claim an unhosted book is readable offline inside the app. */
  availability: LibraryAvailabilityMode;
  offlineReadable: boolean;
  internalRoute?: 'tafsir' | 'hadith' | 'seerah' | 'tajweed' | 'mushaf' | 'kids';
}

/**
 * Curated directory pointing strictly to official, verified sources inside the allowlist.
 * Includes bibliographic entries for core foundational works requested in the platform charter
 * WITHOUT re-hosting copyrighted texts or claiming unhosted PDFs work offline.
 */
export const ISLAMIC_LIBRARY_CATALOG: readonly LibraryBookEntry[] = [
  {
    id: 'lib-quran-tanzil',
    titleAr: 'النص القرآني العثماني (حفص عن عاصم v1.1)',
    authorAr: 'مشروع Tanzil الموثق',
    editionNoteAr: 'نسخة محققة ببصمة SHA-256 داخل المنصة',
    category: 'quran_sciences',
    sourceNameAr: 'Tanzil / مجمع الملك فهد',
    officialUrl: 'https://qurancomplex.gov.sa/',
    licenseNoteAr: 'متاح للقراءة غير التجارية مع حفظ نسبة المصدر وعدم التعديل.',
    availability: 'internal_module',
    offlineReadable: true,
    internalRoute: 'mushaf',
  },
  {
    id: 'lib-tafsir-muyassar',
    titleAr: 'التفسير الميسّر للقرآن الكريم',
    authorAr: 'نخبة من العلماء — مجمع الملك فهد',
    editionNoteAr: 'إصدار رسمي موثوق عبر واجهة التفسير المعتمدة',
    category: 'tafsir',
    sourceNameAr: 'مجمع الملك فهد لطباعة المصحف الشريف',
    officialUrl: 'https://qurancomplex.gov.sa/',
    licenseNoteAr: 'متاح داخل قسم التفسير ورابط رسمي للمصدر الأصلي دون إعادة رفع.',
    availability: 'internal_module',
    offlineReadable: false,
    internalRoute: 'tafsir',
  },
  {
    id: 'lib-tafsir-saadi',
    titleAr: 'تيسير الكريم الرحمن في تفسير كلام المنان',
    authorAr: 'الشيخ عبد الرحمن بن ناصر السعدي',
    editionNoteAr: 'مرجع تفسيري ميسّر — متاح عبر واجهة التفسير ومصادره الرسمية',
    category: 'tafsir',
    sourceNameAr: 'الموقع الرسمي للشيخ ابن باز / قسم التفسير',
    officialUrl: 'https://binbaz.org.sa/',
    licenseNoteAr: 'إحالة رسمية فقط؛ يُراجع ترخيص كل طبعة قبل أي تضمين نصي.',
    availability: 'internal_module',
    offlineReadable: false,
    internalRoute: 'tafsir',
  },
  {
    id: 'lib-tafsir-ibn-kathir',
    titleAr: 'تفسير القرآن العظيم (تفسير ابن كثير)',
    authorAr: 'الحافظ عماد الدين إسماعيل بن كثير',
    editionNoteAr: 'مرجع تفسير بالمأثور — متاح عبر قسم التفسير والمصدر الرسمي',
    category: 'tafsir',
    sourceNameAr: 'إسلام ويب / قسم التفسير',
    officialUrl: 'https://www.islamweb.net/ar/fatwa/',
    licenseNoteAr: 'يُقرأ عبر واجهة التفسير أو المصدر الرسمي دون إعادة رفع طبعة محمية.',
    availability: 'internal_module',
    offlineReadable: false,
    internalRoute: 'tafsir',
  },
  {
    id: 'lib-tafsir-tabari',
    titleAr: 'جامع البيان عن تأويل آي القرآن (تفسير الطبري)',
    authorAr: 'الإمام محمد بن جرير الطبري',
    editionNoteAr: 'بطاقة مرجعية بانتظار التحقق من طبعة مفتوحة الترخيص',
    category: 'tafsir',
    sourceNameAr: 'إسلام ويب',
    officialUrl: 'https://www.islamweb.net/ar/fatwa/',
    licenseNoteAr: 'إحالة رسمية فقط حتى التحقق من ترخيص نسخة محققة للقراءة الداخلية.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-hadith-bukhari',
    titleAr: 'الجامع المسند الصحيح (صحيح البخاري)',
    authorAr: 'الإمام محمد بن إسماعيل البخاري',
    editionNoteAr: 'متاح للتصفح عبر قسم الحديث والدواوين الثمانية',
    category: 'hadith',
    sourceNameAr: 'موسوعة الدرر السنية / Sunnah.com',
    officialUrl: 'https://dorar.net/',
    licenseNoteAr: 'رابط مرجعي رسمي للتحقق من التخريج والرقم.',
    availability: 'internal_module',
    offlineReadable: false,
    internalRoute: 'hadith',
  },
  {
    id: 'lib-hadith-muslim',
    titleAr: 'المسند الصحيح (صحيح مسلم)',
    authorAr: 'الإمام مسلم بن الحجاج النيسابوري',
    editionNoteAr: 'متاح للتصفح عبر قسم الحديث والدواوين الثمانية',
    category: 'hadith',
    sourceNameAr: 'موسوعة الدرر السنية / Sunnah.com',
    officialUrl: 'https://sunnah.com/',
    licenseNoteAr: 'رابط مرجعي رسمي للتحقق من النص والترقيم.',
    availability: 'internal_module',
    offlineReadable: false,
    internalRoute: 'hadith',
  },
  {
    id: 'lib-hadith-nawawi40',
    titleAr: 'الأربعون النووية',
    authorAr: 'الإمام يحيى بن شرف النووي',
    editionNoteAr: 'متاحة ضمن دواوين قسم الحديث النبوي',
    category: 'hadith',
    sourceNameAr: 'Sunnah.com / قسم الحديث',
    officialUrl: 'https://sunnah.com/',
    licenseNoteAr: 'عرض عبر واجهة الحديث المعتمدة دون نسخ طبعة محمية.',
    availability: 'internal_module',
    offlineReadable: false,
    internalRoute: 'hadith',
  },
  {
    id: 'lib-hadith-riyad',
    titleAr: 'رياض الصالحين',
    authorAr: 'الإمام يحيى بن شرف النووي',
    editionNoteAr: 'بطاقة مرجعية بانتظار دمج طبعة محققة مفتوحة الترخيص',
    category: 'hadith',
    sourceNameAr: 'موسوعة الدرر السنية',
    officialUrl: 'https://dorar.net/',
    licenseNoteAr: 'إحالة رسمية فقط للتحقق من صحة الأحاديث وتخريجها.',
    availability: 'official_external_reference',
    offlineReadable: false,
  },
  {
    id: 'lib-hadith-nukhbah',
    titleAr: 'نخبة الفكر في مصطلح أهل الأثر',
    authorAr: 'الحافظ ابن حجر العسقلاني',
    editionNoteAr: 'مرجع أساسي في علوم الحديث — بانتظار التحقق من طبعة مفتوحة',
    category: 'hadith',
    sourceNameAr: 'الألوكة / IslamHouse',
    officialUrl: 'https://islamhouse.com/ar/',
    licenseNoteAr: 'بطاقة مرجعية فقط دون استضافة غير مرخصة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-aqidah-usul3',
    titleAr: 'الأصول الثلاثة وأدلتها',
    authorAr: 'الشيخ محمد بن عبد الوهاب',
    editionNoteAr: 'متن تأسيسي في العقيدة — إحالة رسمية للنسخة المجانية',
    category: 'aqidah',
    sourceNameAr: 'الموقع الرسمي للشيخ ابن باز',
    officialUrl: 'https://binbaz.org.sa/',
    licenseNoteAr: 'رابط رسمي للاطلاع دون إعادة نشر.',
    availability: 'official_external_reference',
    offlineReadable: false,
  },
  {
    id: 'lib-aqidah-tawhid',
    titleAr: 'كتاب التوحيد',
    authorAr: 'الشيخ محمد بن عبد الوهاب',
    editionNoteAr: 'مرجع عقيدة ميسّر — إحالة رسمية',
    category: 'aqidah',
    sourceNameAr: 'الموقع الرسمي للشيخ ابن باز',
    officialUrl: 'https://binbaz.org.sa/',
    licenseNoteAr: 'رابط رسمي للاطلاع دون إعادة نشر.',
    availability: 'official_external_reference',
    offlineReadable: false,
  },
  {
    id: 'lib-aqidah-tahawiyyah',
    titleAr: 'العقيدة الطحاوية',
    authorAr: 'الإمام أبو جعفر الطحاوي',
    editionNoteAr: 'بطاقة مرجعية للمتن العقيدي الكلاسيكي',
    category: 'aqidah',
    sourceNameAr: 'الإسلام سؤال وجواب',
    officialUrl: 'https://islamqa.info/ar',
    licenseNoteAr: 'إحالة رسمية مباشرة للموقع الأصلي.',
    availability: 'official_external_reference',
    offlineReadable: false,
  },
  {
    id: 'lib-fiqh-bidayah',
    titleAr: 'بداية المجتهد ونهاية المقتصد (فقه مقارن)',
    authorAr: 'الإمام ابن رشد الحفيد',
    editionNoteAr: 'مرجع في الخلاف الفقهي المعتبر بين المذاهب — بطاقة مرجعية',
    category: 'fiqh',
    sourceNameAr: 'إسلام ويب',
    officialUrl: 'https://www.islamweb.net/ar/fatwa/',
    licenseNoteAr: 'إحالة مرجعية فقط بانتظار التحقق من رخصة طبعة مفتوحة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-fiqh-majmu',
    titleAr: 'المجموع شرح المهذب (المذهب الشافعي)',
    authorAr: 'الإمام يحيى بن شرف النووي',
    editionNoteAr: 'بطاقة مرجعية في الفقه المقارن والمذهب الشافعي',
    category: 'fiqh',
    sourceNameAr: 'إسلام ويب',
    officialUrl: 'https://www.islamweb.net/ar/fatwa/',
    licenseNoteAr: 'إحالة مرجعية فقط دون استضافة نصوص غير مرخصة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-fiqh-mughni',
    titleAr: 'المغني (المذهب الحنبلي والفقه المقارن)',
    authorAr: 'الإمام موفق الدين ابن قدامة المقدسي',
    editionNoteAr: 'بطاقة مرجعية في الفقه المقارن',
    category: 'fiqh',
    sourceNameAr: 'الموقع الرسمي للشيخ ابن باز',
    officialUrl: 'https://binbaz.org.sa/',
    licenseNoteAr: 'إحالة مرجعية فقط بانتظار التحقق من رخصة طبعة مفتوحة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-fiqh-badai',
    titleAr: 'بدائع الصنائع في ترتيب الشرائع (المذهب الحنفي)',
    authorAr: 'الإمام علاء الدين الكاساني',
    editionNoteAr: 'بطاقة مرجعية في الفقه الحنفي',
    category: 'fiqh',
    sourceNameAr: 'دار الإفتاء المصرية',
    officialUrl: 'https://www.dar-alifta.org/ar',
    licenseNoteAr: 'إحالة مرجعية فقط بانتظار التحقق من رخصة طبعة مفتوحة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-usul-waraqat',
    titleAr: 'الورقات في أصول الفقه',
    authorAr: 'إمام الحرمين الجويني',
    editionNoteAr: 'متن تأسيسي في أصول الفقه — بطاقة مرجعية',
    category: 'usul',
    sourceNameAr: 'IslamHouse',
    officialUrl: 'https://islamhouse.com/ar/',
    licenseNoteAr: 'إحالة رسمية للمصدر دون إعادة رفع.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-usul-risalah',
    titleAr: 'الرسالة في أصول الفقه',
    authorAr: 'الإمام محمد بن إدريس الشافعي',
    editionNoteAr: 'بطاقة مرجعية لأول مؤلف جامع في أصول الفقه',
    category: 'usul',
    sourceNameAr: 'الأزهر الشريف',
    officialUrl: 'https://www.azhar.eg/',
    licenseNoteAr: 'إحالة مرجعية فقط بانتظار التحقق من رخصة طبعة مفتوحة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-usul-rawdah',
    titleAr: 'روضة الناظر وجنة المناظر',
    authorAr: 'الإمام ابن قدامة المقدسي',
    editionNoteAr: 'بطاقة مرجعية في أصول الفقه للمتقدمين',
    category: 'usul',
    sourceNameAr: 'الإسلام سؤال وجواب',
    officialUrl: 'https://islamqa.info/ar',
    licenseNoteAr: 'إحالة مرجعية فقط دون استضافة غير مرخصة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-seerah-ibn-hisham',
    titleAr: 'السيرة النبوية لابن هشام',
    authorAr: 'عبد الملك بن هشام',
    editionNoteAr: 'مصدر كلاسيكي في السيرة — مع تنبيه المراجعة العلمية للروايات',
    category: 'seerah',
    sourceNameAr: 'منصة HIFZ / إسلام ويب',
    officialUrl: 'https://www.islamweb.net/ar/fatwa/',
    licenseNoteAr: 'دروسنا المختصرة متاحة داخل قسم السيرة دون إعادة نشر الكتاب.',
    availability: 'internal_module',
    offlineReadable: false,
    internalRoute: 'seerah',
  },
  {
    id: 'lib-seerah-zad',
    titleAr: 'زاد المعاد في هدي خير العباد',
    authorAr: 'الإمام ابن قيم الجوزية',
    editionNoteAr: 'مرجع جامع في السيرة والهدي النبوي والفقه',
    category: 'seerah',
    sourceNameAr: 'إسلام ويب',
    officialUrl: 'https://www.islamweb.net/ar/fatwa/',
    licenseNoteAr: 'إحالة مرجعية فقط بانتظار التحقق من رخصة طبعة مفتوحة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-arabic-ajurrumiyyah',
    titleAr: 'المقدمة الآجرومية في علم النحو',
    authorAr: 'الإمام محمد بن داود الصنهاجي (ابن آجروم)',
    editionNoteAr: 'متن تأسيسي في النحو العربي — بطاقة مرجعية',
    category: 'arabic',
    sourceNameAr: 'الألوكة / IslamHouse',
    officialUrl: 'https://islamhouse.com/ar/',
    licenseNoteAr: 'بطاقة مرجعية فقط؛ مقررات اللغة العربية قيد الإعداد البشري.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-arabic-qatr',
    titleAr: 'قطر الندى وبل الصدى',
    authorAr: 'الإمام ابن هشام الأنصاري',
    editionNoteAr: 'مرجع متوسط في النحو والإعراب — بطاقة مرجعية',
    category: 'arabic',
    sourceNameAr: 'الأزهر الشريف',
    officialUrl: 'https://www.azhar.eg/',
    licenseNoteAr: 'بطاقة مرجعية فقط دون استضافة غير مرخصة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-arabic-alfiyyah',
    titleAr: 'ألفية ابن مالك في النحو والصرف',
    authorAr: 'الإمام جمال الدين بن مالك الأندلسي',
    editionNoteAr: 'منظومة كلاسيكية في النحو والصرف — بطاقة مرجعية',
    category: 'arabic',
    sourceNameAr: 'الألوكة / IslamHouse',
    officialUrl: 'https://islamhouse.com/ar/',
    licenseNoteAr: 'بطاقة مرجعية فقط دون استضافة غير مرخصة.',
    availability: 'bibliographic_pending_license',
    offlineReadable: false,
  },
  {
    id: 'lib-history-islamweb',
    titleAr: 'مقالات التاريخ الإسلامي وتراجم الأعلام',
    authorAr: 'هيئة التحرير العلمية بإسلام ويب',
    editionNoteAr: 'تصفّح مباشر عبر الرابط الرسمي',
    category: 'history',
    sourceNameAr: 'إسلام ويب',
    officialUrl: 'https://www.islamweb.net/ar/fatwa/',
    licenseNoteAr: 'إحالة رسمية فقط دون نسخ محتوى محمي.',
    availability: 'official_external_reference',
    offlineReadable: false,
  },
  {
    id: 'lib-manners-islamhouse',
    titleAr: 'كتب ومقالات الأخلاق والتزكية المجانية',
    authorAr: 'علماء ودعاة معتمدون',
    editionNoteAr: 'مكتبة مجانية متعددة اللغات',
    category: 'manners',
    sourceNameAr: 'IslamHouse',
    officialUrl: 'https://islamhouse.com/ar/',
    licenseNoteAr: 'إحالة رسمية للمصدر المرخص.',
    availability: 'official_external_reference',
    offlineReadable: false,
  },
  {
    id: 'lib-education-islamhouse',
    titleAr: 'مراجع التربية الإسلامية والأسرة',
    authorAr: 'إصدارات مجانية مرخصة عبر IslamHouse',
    editionNoteAr: 'متاح للقراءة المجانية من الموقع الرسمي',
    category: 'education',
    sourceNameAr: 'IslamHouse',
    officialUrl: 'https://islamhouse.com/ar/',
    licenseNoteAr: 'لا يُعاد رفع الملفات قبل التحقق الفردي من رخصة كل كتاب.',
    availability: 'official_external_reference',
    offlineReadable: false,
  },
  {
    id: 'lib-kids-safe',
    titleAr: 'مراجع كتب الأطفال والناشئة (خاضعة للمراجعة)',
    authorAr: 'بوابة براعم الإيمان ومصادر رسمية مختارة',
    editionNoteAr: 'تُعرض فقط المواد المعتمدة بشريًا',
    category: 'kids',
    sourceNameAr: 'IslamHouse / براعم الإيمان',
    officialUrl: 'https://islamhouse.com/ar/',
    licenseNoteAr: 'إحالة رسمية آمنة دون إعلانات أو إعادة نشر.',
    availability: 'internal_module',
    offlineReadable: false,
    internalRoute: 'kids',
  },
];

export const LIBRARY_AVAILABILITY_LABELS_AR: Record<LibraryAvailabilityMode, string> = {
  internal_module: 'متاح عبر وحدة داخلية (أونلاين/جزئي)',
  official_external_reference: 'رابط مرجعي رسمي خارجي',
  bibliographic_pending_license: 'بطاقة مرجعية بانتظار ترخيص نسخة مفتوحة',
};

/**
 * Strict URL safety validation reusing the project's trusted official domains allowlist.
 * Blocks javascript:, data:, http:, embedded credentials, IP literals, and untrusted hosts.
 */
export function isSafeLibraryExternalUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:') return false;
    if (u.username || u.password) return false;
    return isAllowedOfficialUrl(u.toString());
  } catch {
    return false;
  }
}

export function searchLibraryCatalog(params: {
  query: string;
  category: LibraryCategoryId | 'all';
}): LibraryBookEntry[] {
  const q = params.query.trim().toLowerCase();
  return ISLAMIC_LIBRARY_CATALOG.filter((book) => {
    if (params.category !== 'all' && book.category !== params.category) return false;
    if (!q) return true;
    const hay = `${book.titleAr} ${book.authorAr} ${book.sourceNameAr} ${book.editionNoteAr}`.toLowerCase();
    return hay.includes(q);
  });
}

export type LibraryReadingStatus = 'saved' | 'reading' | 'completed';

export interface LocalLibraryState {
  bookmarkedIds: string[];
  readingIds: string[];
  completedIds?: string[];
  updatedAtById?: Record<string, number>;
  /** Local personal reading notes per book ID (private to device/user). */
  notesById?: Record<string, string>;
  /** Local last reading position text (e.g., "الجزء 1 - صفحة 42"). */
  positionById?: Record<string, string>;
}

const LIBRARY_STORAGE_PREFIX = 'hifz_library_state_v1';

export function loadLocalLibraryState(userId?: string | null): LocalLibraryState {
  if (typeof window === 'undefined') {
    return {
      bookmarkedIds: [],
      readingIds: [],
      completedIds: [],
      updatedAtById: {},
      notesById: {},
      positionById: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(`${LIBRARY_STORAGE_PREFIX}:${userId || 'guest'}`);
    if (!raw) {
      return {
        bookmarkedIds: [],
        readingIds: [],
        completedIds: [],
        updatedAtById: {},
        notesById: {},
        positionById: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalLibraryState>;
    return {
      bookmarkedIds: Array.isArray(parsed.bookmarkedIds) ? parsed.bookmarkedIds : [],
      readingIds: Array.isArray(parsed.readingIds) ? parsed.readingIds : [],
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      updatedAtById:
        parsed.updatedAtById && typeof parsed.updatedAtById === 'object' ? parsed.updatedAtById : {},
      notesById: parsed.notesById && typeof parsed.notesById === 'object' ? parsed.notesById : {},
      positionById:
        parsed.positionById && typeof parsed.positionById === 'object' ? parsed.positionById : {},
    };
  } catch {
    return {
      bookmarkedIds: [],
      readingIds: [],
      completedIds: [],
      updatedAtById: {},
      notesById: {},
      positionById: {},
    };
  }
}

export function saveLocalLibraryState(state: LocalLibraryState, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${LIBRARY_STORAGE_PREFIX}:${userId || 'guest'}`,
      JSON.stringify({
        bookmarkedIds: state.bookmarkedIds,
        readingIds: state.readingIds,
        completedIds: state.completedIds ?? [],
        updatedAtById: state.updatedAtById ?? {},
        notesById: state.notesById ?? {},
        positionById: state.positionById ?? {},
      }),
    );
  } catch {
    // ignore storage errors
  }
}

export function setLibraryBookNoteAndPosition(
  state: LocalLibraryState,
  bookId: string,
  note: string,
  position: string,
): LocalLibraryState {
  const nextNotes = { ...(state.notesById ?? {}) };
  const nextPos = { ...(state.positionById ?? {}) };
  const cleanNote = note.trim().slice(0, 600);
  const cleanPos = position.trim().slice(0, 120);
  if (cleanNote) nextNotes[bookId] = cleanNote;
  else delete nextNotes[bookId];
  if (cleanPos) nextPos[bookId] = cleanPos;
  else delete nextPos[bookId];
  return {
    ...state,
    notesById: nextNotes,
    positionById: nextPos,
  };
}

export function getLibraryStatusMap(
  state: LocalLibraryState,
): Record<string, { status: LibraryReadingStatus; updatedAtMs: number }> {
  const map: Record<string, { status: LibraryReadingStatus; updatedAtMs: number }> = {};
  const tsMap = state.updatedAtById ?? {};
  for (const id of state.bookmarkedIds) {
    map[id] = { status: 'saved', updatedAtMs: tsMap[id] ?? 0 };
  }
  for (const id of state.readingIds) {
    map[id] = { status: 'reading', updatedAtMs: tsMap[id] ?? 0 };
  }
  for (const id of state.completedIds ?? []) {
    map[id] = { status: 'completed', updatedAtMs: tsMap[id] ?? 0 };
  }
  return map;
}

export function setLibraryBookStatus(
  state: LocalLibraryState,
  bookId: string,
  status: LibraryReadingStatus | null,
  nowMs = Date.now(),
): LocalLibraryState {
  const bookmarked = new Set(state.bookmarkedIds);
  const reading = new Set(state.readingIds);
  const completed = new Set(state.completedIds ?? []);
  const updatedAtById = { ...(state.updatedAtById ?? {}) };

  bookmarked.delete(bookId);
  reading.delete(bookId);
  completed.delete(bookId);

  if (status === 'saved') bookmarked.add(bookId);
  else if (status === 'reading') reading.add(bookId);
  else if (status === 'completed') completed.add(bookId);

  if (status) updatedAtById[bookId] = nowMs;
  else delete updatedAtById[bookId];

  return {
    ...state,
    bookmarkedIds: Array.from(bookmarked),
    readingIds: Array.from(reading),
    completedIds: Array.from(completed),
    updatedAtById,
  };
}

export function formatBookCitationAr(book: LibraryBookEntry): string {
  return `${book.titleAr} — ${book.authorAr} (${book.sourceNameAr}). الرابط الرسمي: ${book.officialUrl}`;
}
