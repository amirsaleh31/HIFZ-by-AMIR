export interface ReciterSpec {
  id: string;
  nameAr: string;
  fullNameAr: string;
  countryAr: string;
  styleAr: string;
  narrationAr: string;
  folder: string;
  mp3QuranId: number;
  mp3QuranServer: string;
  expectedSurahCount: number;
  bioAr: string;
  rightsNoteAr: string;
  sources: Array<{ name: string; url: string }>;
}

export interface LiveSurahAvailability {
  reciterId: string;
  availableSurahs: number[];
  surahTotal: number;
  verifiedAtIso: string;
  moshafName: string;
}

export const VERIFIED_RECITERS: ReciterSpec[] = [
  {
    id: 'abdulbasit',
    nameAr: 'عبد الباسط عبد الصمد',
    fullNameAr: 'الشيخ عبد الباسط محمد عبد الصمد (1927–1988م)',
    countryAr: 'مصر',
    styleAr: 'مرتل · حفص عن عاصم',
    narrationAr: 'حفص عن عاصم',
    folder: 'Abdul_Basit_Murattal_192kbps',
    mp3QuranId: 51,
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/',
    expectedSurahCount: 114,
    bioAr: 'من أبرز قراء مصر والعالم الإسلامي في القرن العشرين، عُرف بإتقان الوقف والابتداء وجودة الأداء في المصحف المرتل.',
    rightsNoteAr: 'تُبث التسجيلات مجانًا لأغراض التعليم والاستماع غير التجاري عبر MP3Quran.net وEveryAyah.com؛ وتبقى الحقوق المعنوية والأصلية للقارئ والجهات المنتجة.',
    sources: [
      { name: 'MP3Quran.net', url: 'https://mp3quran.net/' },
      { name: 'EveryAyah.com', url: 'https://everyayah.com/' },
    ],
  },
  {
    id: 'husary',
    nameAr: 'محمود خليل الحصري',
    fullNameAr: 'الشيخ محمود خليل الحصري (1917–1980م)',
    countryAr: 'مصر',
    styleAr: 'مرتل · حفص عن عاصم',
    narrationAr: 'حفص عن عاصم',
    folder: 'Husary_128kbps',
    mp3QuranId: 118,
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/',
    expectedSurahCount: 114,
    bioAr: 'شيخ عموم المقارئ المصرية الأسبق، وأول من سجل المصحف المرتل كاملًا بالإذاعة المصرية؛ مرجع أساسي لتعلم النطق والتجويد.',
    rightsNoteAr: 'تُبث التسجيلات مجانًا لأغراض التعليم والاستماع غير التجاري عبر MP3Quran.net وEveryAyah.com؛ وتبقى الحقوق المعنوية والأصلية للقارئ والجهات المنتجة.',
    sources: [
      { name: 'MP3Quran.net', url: 'https://mp3quran.net/' },
      { name: 'EveryAyah.com', url: 'https://everyayah.com/' },
    ],
  },
  {
    id: 'minshawy',
    nameAr: 'محمد صديق المنشاوي',
    fullNameAr: 'الشيخ محمد صديق المنشاوي (1920–1969م)',
    countryAr: 'مصر',
    styleAr: 'مرتل · حفص عن عاصم',
    narrationAr: 'حفص عن عاصم',
    folder: 'Minshawy_Murattal_128kbps',
    mp3QuranId: 112,
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/',
    expectedSurahCount: 114,
    bioAr: 'من أعلام التلاوة الخاشعة في العالم الإسلامي، تميّز بنبرته المؤثرة وأدائه المتقن لأحكام الترتيل.',
    rightsNoteAr: 'تُبث التسجيلات مجانًا لأغراض التعليم والاستماع غير التجاري عبر MP3Quran.net وEveryAyah.com؛ وتبقى الحقوق المعنوية والأصلية للقارئ والجهات المنتجة.',
    sources: [
      { name: 'MP3Quran.net', url: 'https://mp3quran.net/' },
      { name: 'EveryAyah.com', url: 'https://everyayah.com/' },
    ],
  },
  {
    id: 'alafasy',
    nameAr: 'مشاري راشد العفاسي',
    fullNameAr: 'الشيخ مشاري بن راشد العفاسي',
    countryAr: 'الكويت',
    styleAr: 'مرتل · حفص عن عاصم',
    narrationAr: 'حفص عن عاصم',
    folder: 'Alafasy_128kbps',
    mp3QuranId: 123,
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/',
    expectedSurahCount: 114,
    bioAr: 'إمام المسجد الكبير بالكويت، عُرف بوضوح مخارج الحروف وجودة التسجيل الصوتي التي تيسّر الحفظ والمراجعة.',
    rightsNoteAr: 'تُبث التسجيلات مجانًا لأغراض التعليم والاستماع غير التجاري عبر MP3Quran.net وEveryAyah.com؛ وتبقى الحقوق المعنوية والأصلية للقارئ والجهات المنتجة.',
    sources: [
      { name: 'MP3Quran.net', url: 'https://mp3quran.net/' },
      { name: 'EveryAyah.com', url: 'https://everyayah.com/' },
    ],
  },
  {
    id: 'sudais',
    nameAr: 'عبد الرحمن السديس',
    fullNameAr: 'الشيخ عبد الرحمن بن عبد العزيز السديس',
    countryAr: 'المملكة العربية السعودية',
    styleAr: 'مرتل · حفص عن عاصم',
    narrationAr: 'حفص عن عاصم',
    folder: 'Abdurrahmaan_As-Sudais_192kbps',
    mp3QuranId: 54,
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/',
    expectedSurahCount: 114,
    bioAr: 'إمام وخطيب المسجد الحرام بمكة المكرمة، من أشهر التلاوات المنتشرة عالميًا برواية حفص عن عاصم.',
    rightsNoteAr: 'تُبث التسجيلات مجانًا لأغراض التعليم والاستماع غير التجاري عبر MP3Quran.net وEveryAyah.com؛ وتبقى الحقوق المعنوية والأصلية للقارئ والجهات المنتجة.',
    sources: [
      { name: 'MP3Quran.net', url: 'https://mp3quran.net/' },
      { name: 'EveryAyah.com', url: 'https://everyayah.com/' },
    ],
  },
  {
    id: 'muaiqly',
    nameAr: 'ماهر المعيقلي',
    fullNameAr: 'الشيخ ماهر بن حمد المعيقلي',
    countryAr: 'المملكة العربية السعودية',
    styleAr: 'مرتل · حفص عن عاصم',
    narrationAr: 'حفص عن عاصم',
    folder: 'MaherAlMuaiqly128kbps',
    mp3QuranId: 102,
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/maher-muaiqly/r1/',
    expectedSurahCount: 114,
    bioAr: 'إمام وخطيب المسجد الحرام بمكة المكرمة، اشتهر بتلاوته الهادئة المتزنة التي يفضلها كثير من الحفاظ.',
    rightsNoteAr: 'تُبث التسجيلات مجانًا لأغراض التعليم والاستماع غير التجاري عبر MP3Quran.net وEveryAyah.com؛ وتبقى الحقوق المعنوية والأصلية للقارئ والجهات المنتجة.',
    sources: [
      { name: 'MP3Quran.net', url: 'https://mp3quran.net/' },
      { name: 'EveryAyah.com', url: 'https://everyayah.com/' },
    ],
  },
  {
    id: 'ghamdi',
    nameAr: 'سعد الغامدي',
    fullNameAr: 'الشيخ سعد بن سعيد الغامدي',
    countryAr: 'المملكة العربية السعودية',
    styleAr: 'مرتل · حفص عن عاصم',
    narrationAr: 'حفص عن عاصم',
    folder: 'Ghamadi_40kbps',
    mp3QuranId: 30,
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/saad-ghamdi/r1/',
    expectedSurahCount: 114,
    bioAr: 'قارئ معروف بإيقاع الترتيل المنظّم وهدوء الصوت، ما يجعله مناسبًا للاستماع الطويل ومراجعة الأجزاء.',
    rightsNoteAr: 'تُبث التسجيلات مجانًا لأغراض التعليم والاستماع غير التجاري عبر MP3Quran.net وEveryAyah.com؛ وتبقى الحقوق المعنوية والأصلية للقارئ والجهات المنتجة.',
    sources: [
      { name: 'MP3Quran.net', url: 'https://mp3quran.net/' },
      { name: 'EveryAyah.com', url: 'https://everyayah.com/' },
    ],
  },
  {
    id: 'dosari',
    nameAr: 'ياسر الدوسري',
    fullNameAr: 'الشيخ ياسر بن راشد الدوسري',
    countryAr: 'المملكة العربية السعودية',
    styleAr: 'مرتل · حفص عن عاصم',
    narrationAr: 'حفص عن عاصم',
    folder: 'Yasser_Ad-Dussary_128kbps',
    mp3QuranId: 92,
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1/',
    expectedSurahCount: 114,
    bioAr: 'إمام وخطيب المسجد الحرام بمكة المكرمة، يمتاز بأداء متقن وخاشع برواية حفص عن عاصم.',
    rightsNoteAr: 'تُبث التسجيلات مجانًا لأغراض التعليم والاستماع غير التجاري عبر MP3Quran.net وEveryAyah.com؛ وتبقى الحقوق المعنوية والأصلية للقارئ والجهات المنتجة.',
    sources: [
      { name: 'MP3Quran.net', url: 'https://mp3quran.net/' },
      { name: 'EveryAyah.com', url: 'https://everyayah.com/' },
    ],
  },
];

const availabilityCache = new Map<string, LiveSurahAvailability>();

export function getReciterById(id: string): ReciterSpec | undefined {
  return VERIFIED_RECITERS.find((r) => r.id === id);
}

export function getReciterByFolder(folder: string): ReciterSpec | undefined {
  return VERIFIED_RECITERS.find((r) => r.folder === folder);
}

export function buildEveryAyahUrl(reciterFolder: string, surahNumber: number, ayahNumber: number): string {
  const s = String(surahNumber).padStart(3, '0');
  const a = String(ayahNumber).padStart(3, '0');
  return `https://everyayah.com/data/${reciterFolder}/${s}${a}.mp3`;
}

export function buildFullSurahUrl(reciter: ReciterSpec, surahNumber: number): string {
  const s = String(surahNumber).padStart(3, '0');
  const base = reciter.mp3QuranServer.endsWith('/') ? reciter.mp3QuranServer : `${reciter.mp3QuranServer}/`;
  return `${base}${s}.mp3`;
}

/**
 * Verifies live surah availability directly from MP3Quran API v3 for Hafs an Asim (murattal)
 * matching the reciter's configured server URL. Never marks missing surahs as available.
 */
export async function fetchReciterSurahAvailability(reciter: ReciterSpec): Promise<LiveSurahAvailability> {
  const cached = availabilityCache.get(reciter.id);
  if (cached) return cached;

  const res = await fetch(
    `https://www.mp3quran.net/api/v3/reciters?language=ar&reciter=${encodeURIComponent(String(reciter.mp3QuranId))}`,
  );
  if (!res.ok) {
    throw new Error(`تعذر التحقق من توفر السور من MP3Quran.net (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    reciters?: Array<{
      id?: number;
      moshaf?: Array<{
        rewaya_id?: number;
        name?: string;
        server?: string;
        surah_total?: number;
        surah_list?: string;
      }>;
    }>;
  };

  const entry = data.reciters?.find((r) => r.id === reciter.mp3QuranId);
  const moshaf =
    entry?.moshaf?.find((m) => m.rewaya_id === 1 && m.server === reciter.mp3QuranServer) ??
    entry?.moshaf?.find((m) => m.rewaya_id === 1 && m.name?.includes('مرتل'));

  if (!moshaf || typeof moshaf.surah_list !== 'string') {
    throw new Error('لم يُعثر على مصحف مرتل برواية حفص عن عاصم لهذا القارئ في المصدر حاليًا.');
  }

  const availableSurahs = moshaf.surah_list
    .split(',')
    .map((n) => Number(n.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114)
    .sort((a, b) => a - b);

  const result: LiveSurahAvailability = {
    reciterId: reciter.id,
    availableSurahs,
    surahTotal: availableSurahs.length,
    verifiedAtIso: new Date().toISOString(),
    moshafName: moshaf.name || 'حفص عن عاصم - مرتل',
  };

  availabilityCache.set(reciter.id, result);
  return result;
}
