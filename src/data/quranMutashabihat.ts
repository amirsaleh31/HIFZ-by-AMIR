export interface MutashabihatEntry {
  id: string;
  title: string;
  differenceNote: string;
  sourceRef: string;
  refs: Array<{ surah: number; ayah: number; label: string }>;
}

/**
 * Universally agreed starting coordinates of the 30 Juz (أجزاء) in the Madani Mushaf (Hafs 'an 'Asim).
 */
export const JUZ_STARTS: Array<{ juz: number; surah: number; ayah: number; nameAr: string }> = [
  { juz: 1, surah: 1, ayah: 1, nameAr: 'الجزء الأول' },
  { juz: 2, surah: 2, ayah: 142, nameAr: 'الجزء الثاني' },
  { juz: 3, surah: 2, ayah: 253, nameAr: 'الجزء الثالث' },
  { juz: 4, surah: 3, ayah: 93, nameAr: 'الجزء الرابع' },
  { juz: 5, surah: 4, ayah: 24, nameAr: 'الجزء الخامس' },
  { juz: 6, surah: 4, ayah: 148, nameAr: 'الجزء السادس' },
  { juz: 7, surah: 5, ayah: 82, nameAr: 'الجزء السابع' },
  { juz: 8, surah: 6, ayah: 111, nameAr: 'الجزء الثامن' },
  { juz: 9, surah: 7, ayah: 88, nameAr: 'الجزء التاسع' },
  { juz: 10, surah: 8, ayah: 41, nameAr: 'الجزء العاشر' },
  { juz: 11, surah: 9, ayah: 93, nameAr: 'الجزء الحادي عشر' },
  { juz: 12, surah: 11, ayah: 6, nameAr: 'الجزء الثاني عشر' },
  { juz: 13, surah: 12, ayah: 53, nameAr: 'الجزء الثالث عشر' },
  { juz: 14, surah: 15, ayah: 1, nameAr: 'الجزء الرابع عشر' },
  { juz: 15, surah: 17, ayah: 1, nameAr: 'الجزء الخامس عشر' },
  { juz: 16, surah: 18, ayah: 75, nameAr: 'الجزء السادس عشر' },
  { juz: 17, surah: 21, ayah: 1, nameAr: 'الجزء السابع عشر' },
  { juz: 18, surah: 23, ayah: 1, nameAr: 'الجزء الثامن عشر' },
  { juz: 19, surah: 25, ayah: 21, nameAr: 'الجزء التاسع عشر' },
  { juz: 20, surah: 27, ayah: 56, nameAr: 'الجزء العشرون' },
  { juz: 21, surah: 29, ayah: 46, nameAr: 'الجزء الحادي والعشرون' },
  { juz: 22, surah: 33, ayah: 31, nameAr: 'الجزء الثاني والعشرون' },
  { juz: 23, surah: 36, ayah: 28, nameAr: 'الجزء الثالث والعشرون' },
  { juz: 24, surah: 39, ayah: 32, nameAr: 'الجزء الرابع والعشرون' },
  { juz: 25, surah: 41, ayah: 47, nameAr: 'الجزء الخامس والعشرون' },
  { juz: 26, surah: 46, ayah: 1, nameAr: 'الجزء السادس والعشرون' },
  { juz: 27, surah: 51, ayah: 31, nameAr: 'الجزء السابع والعشرون' },
  { juz: 28, surah: 58, ayah: 1, nameAr: 'الجزء الثامن والعشرون' },
  { juz: 29, surah: 67, ayah: 1, nameAr: 'الجزء التاسع والعشرون' },
  { juz: 30, surah: 78, ayah: 1, nameAr: 'الجزء الثلاثون (عمّ)' },
];

/**
 * Resolves a Madani Mushaf page number (1..604) to its starting (surah, ayah) coordinates ONLY.
 * Quran text is ALWAYS loaded locally from the SHA-256 verified Tanzil v1.1 bundle.
 */
export async function resolveMushafPageStart(pageNumber: number): Promise<{ surah: number; ayah: number }> {
  const safePage = Math.max(1, Math.min(604, Math.floor(pageNumber)));
  try {
    const { getPageEntry, loadVerifiedMushafMeta } = await import('../lib/mushaf-meta');
    const state = await loadVerifiedMushafMeta();
    const entry = getPageEntry(state.meta, safePage);
    if (entry?.startSurah && entry?.startAyah) {
      return { surah: entry.startSurah, ayah: entry.startAyah };
    }
  } catch {
    // Fallback to online metadata lookup if local verified metadata cannot be loaded
  }
  const res = await fetch(`https://api.alquran.cloud/v1/page/${safePage}/ar.muyassar`);
  if (!res.ok) {
    throw new Error('تعذر جلب موضع الصفحة حاليًا من الفهرس.');
  }
  const payload = (await res.json()) as {
    data?: { ayahs?: Array<{ surah?: { number?: number }; numberInSurah?: number }> };
  };
  const first = payload?.data?.ayahs?.[0];
  if (!first?.surah?.number || !first?.numberInSurah) {
    throw new Error('تعذر تحديد بداية الصفحة المطلوبة.');
  }
  return { surah: first.surah.number, ayah: first.numberInSurah };
}

/**
 * Well-known classical Mutashabihat (المتشابهات اللفظية) pointers referencing ONLY (surah, ayah).
 * Actual verse text is fetched verbatim from the SHA-256 verified Tanzil v1.1 bundle at runtime.
 */
export const MUTASHABIHAT_ENTRIES: MutashabihatEntry[] = [
  {
    id: 'mut-1',
    title: 'ذلك الكتاب / تلك آيات الكتاب / الم',
    differenceNote: 'في البقرة «ذَٰلِكَ ٱلْكِتَٰبُ» بلا تنكير، وفي يونس ولقمان «تِلْكَ ءَايَٰتُ ٱلْكِتَٰبِ ٱلْحَكِيمِ».',
    sourceRef: 'درة التنزيل وغرة التأويل للخطيب الإسكافي؛ متشابهات القرآن للحفاظ.',
    refs: [
      { surah: 2, ayah: 2, label: 'البقرة · ٢' },
      { surah: 10, ayah: 1, label: 'يونس · ١' },
      { surah: 31, ayah: 2, label: 'لقمان · ٢' },
    ],
  },
  {
    id: 'mut-2',
    title: 'وإذ قلنا للملائكة اسجدوا لآدم',
    differenceNote: 'في البقرة «فَسَجَدُواْ إِلَّآ إِبْلِيسَ أَبَىٰ وَٱسْتَكْبَرَ»، وفي الكهف «فَسَجَدُوٓاْ إِلَّآ إِبْلِيسَ كَانَ مِنَ ٱلْجِنِّ»، وفي طه «فَسَجَدُوٓاْ إِلَّآ إِبْلِيسَ أَبَىٰ».',
    sourceRef: 'درة التنزيل وغرة التأويل للخطيب الإسكافي.',
    refs: [
      { surah: 2, ayah: 34, label: 'البقرة · ٣٤' },
      { surah: 18, ayah: 50, label: 'الكهف · ٥٠' },
      { surah: 20, ayah: 116, label: 'طه · ١١٦' },
    ],
  },
  {
    id: 'mut-3',
    title: 'وبشر الذين آمنوا / إن الذين آمنوا',
    differenceNote: 'تتكرر صفة الثواب مع اختلاف حرف العطف أو التوكيد في مطالع البقرة والممتحنة والتين.',
    sourceRef: 'مجمع المتشابهات القرآنية المعتمد للحفاظ.',
    refs: [
      { surah: 2, ayah: 25, label: 'البقرة · ٢٥' },
      { surah: 2, ayah: 82, label: 'البقرة · ٨٢' },
      { surah: 103, ayah: 3, label: 'العصر · ٣' },
    ],
  },
  {
    id: 'mut-4',
    title: 'إلى أجل مسمى (البقرة / الرعد / لقمان)',
    differenceNote: 'تأمل الفواصل في ختام كل آية للربط بين موضوع السورة والختام.',
    sourceRef: 'الإتقان في علوم القرآن للسيوطي — باب المتشابهات.',
    refs: [
      { surah: 2, ayah: 282, label: 'البقرة · ٢٨٢' },
      { surah: 13, ayah: 2, label: 'الرعد · ٢' },
      { surah: 31, ayah: 29, label: 'لقمان · ٢٩' },
    ],
  },
  {
    id: 'mut-5',
    title: 'يا أيها الذين آمنوا كتب عليكم',
    differenceNote: 'في البقرة آية ١٧٨ «ٱلْقِصَاصُ» وفي آية ١٨٣ «ٱلصِّيَامُ»، كلاهما بلفظ «كُتِبَ عَلَيْكُمُ».',
    sourceRef: 'ضبط المتشابهات اللفظية في القرآن الكريم.',
    refs: [
      { surah: 2, ayah: 178, label: 'البقرة · ١٧٨' },
      { surah: 2, ayah: 183, label: 'البقرة · ١٨٣' },
    ],
  },
  {
    id: 'mut-6',
    title: 'قد أفلح المؤمنون / قد أفلح من زكاها',
    differenceNote: 'في المؤمنون جمع «ٱلْمُؤْمِنُونَ»، وفي الشمس والأعلى مفرد موصول «مَن زَكَّىٰهَا» و«مَن تَزَكَّىٰ».',
    sourceRef: 'ضبط المتشابهات اللفظية في القرآن الكريم.',
    refs: [
      { surah: 23, ayah: 1, label: 'المؤمنون · ١' },
      { surah: 91, ayah: 9, label: 'الشمس · ٩' },
      { surah: 87, ayah: 14, label: 'الأعلى · ١٤' },
    ],
  },
  {
    id: 'mut-7',
    title: 'قل يا أيها الكافرون / ولا أنا عابد',
    differenceNote: 'انتبه لتكرار «لَآ أَعْبُدُ مَا تَعْبُدُونَ» مع اختلاف «مَآ أَعْبُدُ» و«عَٰبِدٌ مَّا عَبَدتُّمْ» في سورة الكافرون.',
    sourceRef: 'مصحف الحفاظ المتشابهات اللفظية.',
    refs: [
      { surah: 109, ayah: 2, label: 'الكافرون · ٢' },
      { surah: 109, ayah: 4, label: 'الكافرون · ٤' },
    ],
  },
  {
    id: 'mut-8',
    title: 'فإن مع العسر يسرا / إن مع العسر يسرا',
    differenceNote: 'الأولى مقترنة بالفاء «فَإِنَّ»، والثانية مؤكدة بدون فاء «إِنَّ» في سورة الشرح.',
    sourceRef: 'مصحف الحفاظ المتشابهات اللفظية.',
    refs: [
      { surah: 94, ayah: 5, label: 'الشرح · ٥' },
      { surah: 94, ayah: 6, label: 'الشرح · ٦' },
    ],
  },
];

export function getMutashabihatForSurah(surahNumber: number): MutashabihatEntry[] {
  return MUTASHABIHAT_ENTRIES.filter((entry) => entry.refs.some((r) => r.surah === surahNumber));
}
