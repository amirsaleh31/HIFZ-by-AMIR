import { FULL_TAJWEED_LESSONS } from '../data/tajweedContent';
import { AQIDAH_LESSONS } from '../data/kidsAqidahAndWorship';
import { ADHKAR_ITEMS, MANNERS_LESSONS } from '../data/kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from '../data/kidsProphetsAndSeerah';
import { JUZ_STARTS, MUTASHABIHAT_ENTRIES } from '../data/quranMutashabihat';
import { SEERAH_LESSONS } from '../data/seerahContent';
import type { AppRoute } from '../types/navigation';
import { formatAyahCount, formatRevelationTypeAr } from './arabic-format';
import { VERIFIED_RECITERS } from './audio-recitation';
import { filterApprovedContent, type ContentReviewDecision } from './content-governance';
import { getApprovedDhikrItems } from './dhikr-journey';
import { LEARNING_TRACKS, SCIENTIFIC_DEPARTMENTS } from './education-taxonomy';
import { HADITH_COLLECTIONS } from './hadith-loader';
import { ISLAMIC_LIBRARY_CATALOG, LIBRARY_CATEGORY_LABELS_AR } from './islamic-library';
import type { QuranBundle } from './quran-loader';
import { TAFSIR_SOURCES } from './tafsir-loader';

export type GlobalSearchCategory =
  | 'all'
  | 'quran'
  | 'pages'
  | 'reciters'
  | 'hadith'
  | 'tafsir'
  | 'seerah'
  | 'tajweed'
  | 'mutashabihat'
  | 'library'
  | 'kids';

export type GlobalSearchAction =
  | { kind: 'route'; route: AppRoute }
  | { kind: 'quran'; surah: number; ayah: number; openAs: 'memorize' | 'tafsir' }
  | { kind: 'reciter'; reciterId: string };

export interface GlobalSearchResult {
  id: string;
  category: Exclude<GlobalSearchCategory, 'all'>;
  categoryLabelAr: string;
  title: string;
  subtitle: string;
  arabicVerseText?: string; // Unmodified verbatim Tanzil Uthmani verse text ONLY
  score: number;
  action: GlobalSearchAction;
  surah?: number;
  ayah?: number;
}

export interface StaticSearchEntry {
  id: string;
  category: Exclude<GlobalSearchCategory, 'all'>;
  categoryLabelAr: string;
  title: string;
  subtitle: string;
  keywords: string;
  action: GlobalSearchAction;
}

export const SEARCH_CATEGORY_LABELS: Array<{ id: GlobalSearchCategory; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'quran', label: 'القرآن الكريم' },
  { id: 'pages', label: 'الأقسام' },
  { id: 'reciters', label: 'القراء' },
  { id: 'hadith', label: 'الأحاديث' },
  { id: 'tafsir', label: 'التفسير' },
  { id: 'seerah', label: 'السيرة' },
  { id: 'tajweed', label: 'التجويد' },
  { id: 'mutashabihat', label: 'المتشابهات' },
  { id: 'library', label: 'المكتبة' },
  { id: 'kids', label: 'براعم الإيمان' },
];

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function toWesternDigits(input: string): string {
  return input.replace(/[٠-٩]/g, (d) => ARABIC_INDIC_MAP[d] ?? d);
}

/**
 * Normalizes Arabic text strictly for search matching ONLY.
 * NEVER modifies displayed Quranic Uthmani or Hadith text.
 */
export function normalizeArabicQuery(input: string): string {
  return toWesternDigits(input)
    .toLowerCase()
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D4-\u08FF\uFEFF]/g, '')
    .replace(/[ٱأإآء]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064Aa-z0-9:\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses direct Quran coordinate jump like "2:255" or "٢:٢٥٥".
 */
export function parseSurahAyahQuery(rawQuery: string): { surah: number; ayah: number } | null {
  const western = toWesternDigits(rawQuery).trim();
  const match = western.match(/^(\d{1,3})\s*[:：\-/]\s*(\d{1,3})$/);
  if (!match) return null;
  const surah = Number(match[1]);
  const ayah = Number(match[2]);
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return null;
  if (!Number.isInteger(ayah) || ayah < 1 || ayah > 286) return null;
  return { surah, ayah };
}

const SITE_PAGES: Array<{ route: AppRoute; title: string; subtitle: string; keywords: string }> = [
  { route: 'home', title: 'الصفحة الرئيسية', subtitle: 'واجهة HIFZ by AMIR – حِفْظ بواسطة أمير', keywords: 'رئيسيه بدايه home' },
  { route: 'mushaf', title: 'المصحف الشريف', subtitle: 'قراءة مصحف المدينة المصور (604 صفحة) والمصحف النصي العثماني الموثق مع دعم العمل دون اتصال', keywords: 'مصحف شريف مصور نصي قراءه صفحات مدينه 604 بدون نت اوفلاين جزء حزب علامه' },
  { route: 'memorize', title: 'الحفظ والمصحف', subtitle: 'حفظ السور والآيات والأجزاء والصفحات (1–604) واختبار عشوائي وتلميح', keywords: 'حفظ مصحف قران سوره جزء صفحه اختبار عشوائي تلميح' },
  { route: 'review', title: 'المراجعة المتباعدة', subtitle: 'جدولة مراجعة المحفوظ وسجل الأخطاء المتكررة', keywords: 'مراجعه تثبيت جدول اخطاء نسيان' },
  { route: 'recite', title: 'التسميع الصوتي الذكي', subtitle: 'تسميع الآيات بصوتك مع تسجيل محلي خاص لا يُرفع للخادم', keywords: 'تسميع صوت مايك ميكروفون تسجيل قراءه' },
  { route: 'listen', title: 'الاستماع للتلاوة', subtitle: 'وضع الاستماع وتكرار الآيات والتحكم في السرعة', keywords: 'استماع تلاوه تشغيل تكرار سرعه' },
  { route: 'reciters', title: 'القراء والتلاوات', subtitle: '8 قراء موثقين برواية حفص عن عاصم مع مشغل متواصل', keywords: 'قراء شيوخ تلاوه صوت mp3' },
  { route: 'tafsir', title: 'التفسير الموثوق', subtitle: 'الميسر وابن كثير والسعدي والجلالين مع أسباب النزول', keywords: 'تفسير معاني كلمات اسباب نزول' },
  { route: 'hadith', title: 'الأحاديث النبوية', subtitle: 'الأربعون النووية والقدسية والكتب الستة مع درجات الحكم', keywords: 'حديث احاديث سنه بخاري مسلم نوويه قدسيه ترمذي نسائي ماجه ابو داود' },
  { route: 'seerah', title: 'السيرة النبوية', subtitle: '21 درسًا موثقًا من السيرة النبوية العطرة مرتبة زمنيًا', keywords: 'سيره نبويه نبي محمد غزوه هجره مكه مدينه' },
  { route: 'tajweed', title: 'أحكام التجويد', subtitle: '8 وحدات تعليمية واختبارات في أحكام التجويد الأساسية', keywords: 'تجويد احكام نون ميم مدود ادغام اظهار اخفاء اقلاب قلقله' },
  { route: 'kids', title: 'براعم الإيمان (الأطفال)', subtitle: 'ركن الأطفال والأسرة مع بوابة اعتماد بشري ولوحة ولي الأمر', keywords: 'اطفال براعم الايمان اسره ولي امر العاب شهاده عقيده وضوء صلاه' },
  { route: 'courses', title: 'المسارات والمناهج التعليمية', subtitle: '5 مسارات و5 مراحل و12 قسمًا علميًا مع اختبارات وتقدم منفصل', keywords: 'مسارات مناهج دورات دروس اختبارات مراحل اقسام علميه' },
  { route: 'dhikr', title: 'رحلة الذكر اليومية', subtitle: 'أذكار الصباح والمساء وما بعد الصلاة مع عداد يومي وتذكير ومزامنة', keywords: 'ذكر اذكار تسبيح صباح مساء استغفار دعاء ورد يومي' },
  { route: 'library', title: 'المكتبة الإسلامية الموثوقة', subtitle: 'فهرس مراجع رسمية آمنة مع قائمة القراءة والاقتباس الجاهز', keywords: 'مكتبه كتب مراجع مصادر اقتباس قراءه' },
  { route: 'challenges', title: 'التحديات ومجموعات الدراسة', subtitle: 'تحديات تشجيعية هادئة ومجموعات دراسة بقيادة المعلمين وواجبات', keywords: 'تحديات مجموعات دراسه حلقه معلم واجبات رمز دعوه' },
  { route: 'teacher', title: 'بوابة المعلمين والباحثين والمراجعين', subtitle: 'إدارة المسودات ودورة المراجعة الشرعية ومجموعات التعليم', keywords: 'معلم باحث مراجع بوابه صلاحيات مسوده مراجعه شرعيه' },
  { route: 'dashboard', title: 'لوحة التقدم والإنجازات', subtitle: 'إحصاءات الحفظ والأيام المتتالية وساعات الاستماع والمزامنة', keywords: 'لوحه تقدم احصاءات انجازات شارات مزامنه زائر' },
  { route: 'ask-religion', title: 'اسأل عن دينك', subtitle: 'إجابات مبسطة من القرآن والسنة ومصادر أهل العلم الموثوقة', keywords: 'اسال عن دينك سؤال ديني فتوى حكم شرعي دار الافتاء الازهر ادله فيديوهات' },
  { route: 'assistant', title: 'المساعد التعليمي', subtitle: 'إرشاد لتنظيم جداول الحفظ والمراجعة (مفصول عن النص الشرعي)', keywords: 'مساعد تعليمي جدول خطه تنظيم' },
  { route: 'auth', title: 'الحساب وتسجيل الدخول', subtitle: 'تسجيل الدخول بالبريد أو Google وإنشاء حساب واستعادة كلمة المرور', keywords: 'حساب تسجيل دخول انشاء باسورد كلمه مرور خروج جوجل google' },
  { route: 'settings', title: 'إعدادات التسميع الذكي', subtitle: 'ضبط لغة الصوت ودقة المطابقة وحساسية الميكروفون وصوت الشيخ والعرض', keywords: 'اعدادات settings تفضيلات ميكروفون مايك صوت شيخ لغه دقه تسميع' },
  { route: 'planner', title: 'حاسبة خطة الحفظ', subtitle: 'تخطيط الوتيرة اليومية والأسبوعية والشهرية وحفظ الهدف اليومي', keywords: 'خطه حفظ حاسبه جدول يومي اسبوعي شهري هدف' },
  { route: 'verify-certificate', title: 'التحقق من الشهادات', subtitle: 'التحقق من رمز شهادة إتمام مقرر تعليمي وطباعتها', keywords: 'شهاده شهادات تحقق رمز اتمام دوره' },
  { route: 'sources', title: 'المصادر والتحقق وميثاق الأمانة', subtitle: 'مصادر القرآن وبصمة SHA-256 وسياسة المجانية والمراجعة البشرية', keywords: 'مصادر تحقق sha256 امانه علميه مجاني' },
  { route: 'privacy', title: 'سياسة الخصوصية', subtitle: 'حماية بيانات الكبار والأطفال وحذف الحساب والتسجيل المحلي', keywords: 'خصوصيه امان حمايه حذف بيانات' },
  { route: 'about', title: 'من نحن والهوية البصرية', subtitle: 'التعريف بمنصة HIFZ by AMIR والشعار والأيقونات', keywords: 'من نحن عن التطبيق شعار هويه' },
  { route: 'install', title: 'تثبيت ومشاركة التطبيق', subtitle: 'تثبيت HIFZ كتطبيق على الهاتف والكمبيوتر', keywords: 'تثبيت تنزيل تطبيق مشاركه pwa هاتف' },
];

export function buildStaticSearchIndex(
  reviewDecisions: Record<string, ContentReviewDecision> = {},
): StaticSearchEntry[] {
  const entries: StaticSearchEntry[] = [];

  for (const p of SITE_PAGES) {
    entries.push({
      id: `page:${p.route}`,
      category: 'pages',
      categoryLabelAr: 'قسم في الموقع',
      title: p.title,
      subtitle: p.subtitle,
      keywords: `${p.title} ${p.subtitle} ${p.keywords}`,
      action: { kind: 'route', route: p.route },
    });
  }

  for (const r of VERIFIED_RECITERS) {
    entries.push({
      id: `reciter:${r.id}`,
      category: 'reciters',
      categoryLabelAr: 'قارئ موثق',
      title: r.nameAr,
      subtitle: `${r.countryAr} · ${r.styleAr}`,
      keywords: `${r.nameAr} ${r.fullNameAr} ${r.countryAr} ${r.styleAr} ${r.bioAr}`,
      action: { kind: 'reciter', reciterId: r.id },
    });
  }

  for (const t of TAFSIR_SOURCES) {
    entries.push({
      id: `tafsir:${t.slug}`,
      category: 'tafsir',
      categoryLabelAr: 'مصدر تفسير',
      title: t.nameAr,
      subtitle: t.authorAr,
      keywords: `${t.nameAr} ${t.shortLabel} ${t.authorAr} ${t.categoryLabelAr}`,
      action: { kind: 'route', route: 'tafsir' },
    });
  }

  for (const h of HADITH_COLLECTIONS) {
    entries.push({
      id: `hadith:${h.id}`,
      category: 'hadith',
      categoryLabelAr: 'كتاب حديث',
      title: h.nameAr,
      subtitle: `${h.categoryAr} · ${h.authorAr}`,
      keywords: `${h.nameAr} ${h.shortNameAr} ${h.authorAr} ${h.categoryAr} ${h.descriptionAr}`,
      action: { kind: 'route', route: 'hadith' },
    });
  }

  for (const lesson of FULL_TAJWEED_LESSONS) {
    entries.push({
      id: `tajweed:${lesson.id}`,
      category: 'tajweed',
      categoryLabelAr: 'درس تجويد',
      title: lesson.title,
      subtitle: lesson.summary,
      keywords: `${lesson.title} ${lesson.summary} ${lesson.keyPoints.join(' ')} ${lesson.sourceRef}`,
      action: { kind: 'route', route: 'tajweed' },
    });
  }

  for (const s of SEERAH_LESSONS) {
    entries.push({
      id: `seerah:${s.id}`,
      category: 'seerah',
      categoryLabelAr: 'درس سيرة نبوية',
      title: s.title,
      subtitle: `${s.periodLabel} · ${s.summary}`,
      keywords: `${s.title} ${s.periodLabel} ${s.summary} ${s.keyPeople.join(' ')} ${s.keyPlaces.join(' ')}`,
      action: { kind: 'route', route: 'seerah' },
    });
  }

  for (const j of JUZ_STARTS) {
    entries.push({
      id: `juz:${j.juz}`,
      category: 'quran',
      categoryLabelAr: 'جزء قرآني',
      title: `${j.nameAr} (الجزء ${j.juz})`,
      subtitle: `يبدأ من سورة رقم ${j.surah} — الآية ${j.ayah}`,
      keywords: `${j.nameAr} الجزء ${j.juz} جزء ${j.juz}`,
      action: { kind: 'quran', surah: j.surah, ayah: j.ayah, openAs: 'memorize' },
    });
  }

  for (const m of MUTASHABIHAT_ENTRIES) {
    const firstRef = m.refs[0];
    if (!firstRef) continue;
    entries.push({
      id: `mut:${m.id}`,
      category: 'mutashabihat',
      categoryLabelAr: 'متشابهات لفظية',
      title: m.title,
      subtitle: m.differenceNote,
      keywords: `${m.title} ${m.differenceNote} ${m.refs.map((r) => r.label).join(' ')}`,
      action: { kind: 'quran', surah: firstRef.surah, ayah: firstRef.ayah, openAs: 'memorize' },
    });
  }

  for (const book of ISLAMIC_LIBRARY_CATALOG) {
    const catLabel = LIBRARY_CATEGORY_LABELS_AR[book.category];
    entries.push({
      id: `library:${book.id}`,
      category: 'library',
      categoryLabelAr: `المكتبة · ${catLabel}`,
      title: book.titleAr,
      subtitle: `${book.authorAr} · ${book.sourceNameAr}`,
      keywords: `${book.titleAr} ${book.authorAr} ${book.sourceNameAr} ${book.editionNoteAr} ${catLabel} مكتبه كتاب مرجع`,
      action: { kind: 'route', route: 'library' },
    });
  }

  for (const track of LEARNING_TRACKS) {
    entries.push({
      id: `track:${track.id}`,
      category: 'pages',
      categoryLabelAr: 'مسار تعليمي',
      title: track.titleAr,
      subtitle: track.descriptionAr,
      keywords: `${track.titleAr} ${track.descriptionAr} مسار تعليم منهج`,
      action: { kind: 'route', route: 'courses' },
    });
  }

  for (const dept of SCIENTIFIC_DEPARTMENTS) {
    entries.push({
      id: `dept:${dept.id}`,
      category: 'pages',
      categoryLabelAr: 'قسم علمي',
      title: dept.titleAr,
      subtitle: dept.descriptionAr,
      keywords: `${dept.titleAr} ${dept.descriptionAr} ${dept.governanceNoteAr} قسم علمي`,
      action: { kind: 'route', route: dept.defaultRoute },
    });
  }

  // Strictly obey Sharia governance gate: ONLY human-approved dhikr enters global search
  for (const dhikr of getApprovedDhikrItems(reviewDecisions)) {
    entries.push({
      id: `dhikr:${dhikr.id}`,
      category: 'pages',
      categoryLabelAr: 'رحلة الذكر (معتمد)',
      title: dhikr.titleAr,
      subtitle: dhikr.sourceRef,
      keywords: `${dhikr.titleAr} ${dhikr.textAr} ${dhikr.sourceRef} ذكر اذكار دعاء`,
      action: { kind: 'route', route: 'dhikr' },
    });
  }

  // Strictly obey 3-state content protection policy: ONLY human-approved kids content enters global search!
  for (const item of filterApprovedContent(AQIDAH_LESSONS, reviewDecisions)) {
    entries.push({
      id: `kids:${item.id}`,
      category: 'kids',
      categoryLabelAr: 'براعم الإيمان · العقيدة',
      title: item.title,
      subtitle: item.keyTakeaway,
      keywords: `${item.title} ${item.keyTakeaway} ${item.shortTag} اطفال`,
      action: { kind: 'route', route: 'kids' },
    });
  }
  for (const item of filterApprovedContent(MANNERS_LESSONS, reviewDecisions)) {
    entries.push({
      id: `kids:${item.id}`,
      category: 'kids',
      categoryLabelAr: 'براعم الإيمان · الآداب',
      title: item.title,
      subtitle: item.keyTakeaway,
      keywords: `${item.title} ${item.keyTakeaway} ${item.shortTag} اطفال`,
      action: { kind: 'route', route: 'kids' },
    });
  }
  for (const item of filterApprovedContent(PROPHETS_STORIES, reviewDecisions)) {
    entries.push({
      id: `kids:${item.id}`,
      category: 'kids',
      categoryLabelAr: 'براعم الإيمان · قصص الأنبياء',
      title: `${item.nameAr} — ${item.titleAr}`,
      subtitle: item.lessons[0] || item.titleAr,
      keywords: `${item.nameAr} ${item.titleAr} انبياء قصص اطفال`,
      action: { kind: 'route', route: 'kids' },
    });
  }
  for (const item of filterApprovedContent(KIDS_SEERAH_STAGES, reviewDecisions)) {
    entries.push({
      id: `kids:${item.id}`,
      category: 'kids',
      categoryLabelAr: 'براعم الإيمان · السيرة للأطفال',
      title: item.titleAr,
      subtitle: item.periodLabel,
      keywords: `${item.titleAr} ${item.periodLabel} سيره اطفال`,
      action: { kind: 'route', route: 'kids' },
    });
  }
  for (const item of filterApprovedContent(ADHKAR_ITEMS, reviewDecisions)) {
    entries.push({
      id: `kids:${item.id}`,
      category: 'kids',
      categoryLabelAr: 'براعم الإيمان · الأذكار',
      title: item.title,
      subtitle: item.simpleMeaning,
      keywords: `${item.title} ${item.text} ${item.simpleMeaning} اذكار ادعيه`,
      action: { kind: 'route', route: 'kids' },
    });
  }

  return entries;
}

export function searchGlobalIndex(params: {
  query: string;
  category: GlobalSearchCategory;
  staticIndex: StaticSearchEntry[];
  quranBundle: QuranBundle | null;
  maxResults?: number;
}): GlobalSearchResult[] {
  const maxResults = params.maxResults ?? 40;
  const raw = params.query.trim();
  const norm = normalizeArabicQuery(raw);
  if (!norm) return [];

  const results: GlobalSearchResult[] = [];
  const wantsCategory = (cat: Exclude<GlobalSearchCategory, 'all'>) =>
    params.category === 'all' || params.category === cat;

  // 1. Direct surah:ayah jump (e.g. 2:255 or ٢:٢٥٥)
  const coord = parseSurahAyahQuery(raw);
  if (coord && wantsCategory('quran') && params.quranBundle) {
    const surahObj = params.quranBundle.surahs.find((s) => s.number === coord.surah);
    const ayahObj = surahObj?.ayahs.find((a) => a.number === coord.ayah);
    if (surahObj && ayahObj) {
      results.push({
        id: `ayah-jump:${coord.surah}:${coord.ayah}`,
        category: 'quran',
        categoryLabelAr: 'انتقال مباشر للآية',
        title: `${surahObj.name} — الآية ${ayahObj.number}`,
        subtitle: `سورة رقم ${surahObj.number} · ${formatAyahCount(surahObj.numberOfAyahs)}`,
        arabicVerseText: ayahObj.text,
        score: 1000,
        surah: surahObj.number,
        ayah: ayahObj.number,
        action: { kind: 'quran', surah: surahObj.number, ayah: ayahObj.number, openAs: 'memorize' },
      });
    }
  }

  // 2. Match static site items
  for (const item of params.staticIndex) {
    if (!wantsCategory(item.category)) continue;
    const normTitle = normalizeArabicQuery(item.title);
    const normKw = normalizeArabicQuery(item.keywords);
    let score = 0;
    if (normTitle === norm) score = 200;
    else if (normTitle.startsWith(norm)) score = 140;
    else if (normTitle.includes(norm)) score = 100;
    else if (normKw.includes(norm)) score = 60;
    else {
      const tokens = norm.split(' ').filter(Boolean);
      if (tokens.length > 1 && tokens.every((tk) => normTitle.includes(tk) || normKw.includes(tk))) {
        score = 45;
      }
    }
    if (score > 0) {
      results.push({
        id: item.id,
        category: item.category,
        categoryLabelAr: item.categoryLabelAr,
        title: item.title,
        subtitle: item.subtitle,
        score,
        action: item.action,
      });
    }
  }

  // 3. Match Surahs (114) & Ayahs (6,236) verbatim from verified Tanzil bundle
  if (params.quranBundle && wantsCategory('quran')) {
    const tokens = norm.split(' ').filter(Boolean);
    for (const surah of params.quranBundle.surahs) {
      const normName = normalizeArabicQuery(surah.name);
      const normEng = surah.englishName.toLowerCase();
      let sScore = 0;
      if (String(surah.number) === norm || normName === norm || normName === `سوره ${norm}`) sScore = 190;
      else if (normName.includes(norm) || normEng.includes(norm)) sScore = 130;
      if (sScore > 0) {
        results.push({
          id: `surah:${surah.number}`,
          category: 'quran',
          categoryLabelAr: 'سورة قرآنية',
          title: `${surah.number}. ${surah.name}`,
          subtitle: `${formatRevelationTypeAr(surah.revelationType)} · ${formatAyahCount(surah.numberOfAyahs)}`,
          score: sScore,
          surah: surah.number,
          ayah: 1,
          action: { kind: 'quran', surah: surah.number, ayah: 1, openAs: 'memorize' },
        });
      }
    }

    if (norm.length >= 2) {
      let ayahMatches = 0;
      const ayahLimit = 25;
      for (const surah of params.quranBundle.surahs) {
        for (const ayah of surah.ayahs) {
          const normVerse = normalizeArabicQuery(ayah.text);
          const matched =
            normVerse.includes(norm) ||
            (tokens.length > 1 && tokens.every((tk) => normVerse.includes(tk)));
          if (matched) {
            results.push({
              id: `ayah:${surah.number}:${ayah.number}`,
              category: 'quran',
              categoryLabelAr: 'آية قرآنية (Tanzil v1.1)',
              title: `${surah.name} — الآية ${ayah.number}`,
              subtitle: `سورة ${surah.number} : آية ${ayah.number}`,
              arabicVerseText: ayah.text, // Displayed verbatim without modification
              score: normVerse.includes(norm) ? 85 : 50,
              surah: surah.number,
              ayah: ayah.number,
              action: { kind: 'quran', surah: surah.number, ayah: ayah.number, openAs: 'memorize' },
            });
            ayahMatches += 1;
            if (ayahMatches >= ayahLimit) break;
          }
        }
        if (ayahMatches >= ayahLimit) break;
      }
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, maxResults);
}
