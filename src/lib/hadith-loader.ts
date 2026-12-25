export interface HadithCollectionMeta {
  id: string;
  editionKey: string;
  infoKey: string;
  nameAr: string;
  shortNameAr: string;
  authorAr: string;
  categoryAr: string;
  descriptionAr: string;
  singleSection: boolean;
  defaultNoteAr: string;
  sourceUrl: string;
}

export interface HadithSectionMeta {
  id: string;
  title: string;
  firstNumber: number;
  lastNumber: number;
}

export interface HadithGrade {
  name: string;
  grade: string;
}

export interface HadithItem {
  hadithnumber: number;
  arabicnumber: number;
  text: string;
  grades: HadithGrade[];
}

export const HADITH_COLLECTIONS: HadithCollectionMeta[] = [
  {
    id: 'nawawi',
    editionKey: 'ara-nawawi',
    infoKey: 'nawawi',
    nameAr: 'الأربعون النووية',
    shortNameAr: 'الأربعون النووية',
    authorAr: 'الإمام يحيى بن شرف النووي (ت 676هـ)',
    categoryAr: 'مختارات جوامع الكلم',
    descriptionAr: 'اثنان وأربعون حديثًا جامعًا لقواعد الإسلام وأصوله، مناسبة جدًا للحفظ والتأسيس.',
    singleSection: true,
    defaultNoteAr: 'تُعرض النصوص كما وردت من مصدر fawazahmed0/hadith-api (دون تعديل أو توليد بالذكاء الاصطناعي). يُنصح بمراجعة الطبعات المحققة عند الحاجة الفقهية.',
    sourceUrl: 'https://github.com/fawazahmed0/hadith-api',
  },
  {
    id: 'qudsi',
    editionKey: 'ara-qudsi',
    infoKey: 'qudsi',
    nameAr: 'الأربعون القدسية',
    shortNameAr: 'الأحاديث القدسية',
    authorAr: 'منتخبات الأحاديث القدسية المشهورة',
    categoryAr: 'مختارات الأحاديث القدسية',
    descriptionAr: 'مجموعة من أربعين حديثًا قدسيًا في الرحمة والتوحيد والعبادة.',
    singleSection: true,
    defaultNoteAr: 'الأحاديث القدسية فيها الصحيح والحسن وغير ذلك حسب إسناد كل حديث؛ راجع التخريج العلمي المعتمد لكل حديث قبل الاستدلال الفقهي.',
    sourceUrl: 'https://github.com/fawazahmed0/hadith-api',
  },
  {
    id: 'bukhari',
    editionKey: 'ara-bukhari',
    infoKey: 'bukhari',
    nameAr: 'صحيح البخاري',
    shortNameAr: 'صحيح البخاري',
    authorAr: 'الإمام محمد بن إسماعيل البخاري (ت 256هـ)',
    categoryAr: 'الصحيحان',
    descriptionAr: 'الجامع المسند الصحيح المختصر — أصح الكتب بعد كتاب الله تعالى.',
    singleSection: false,
    defaultNoteAr: 'أحاديث صحيح البخاري المسندة متفق على تلقيها بالقبول عند أهل الحديث؛ يُعرض النص العربي كما ورد في المصدر مع الترقيم.',
    sourceUrl: 'https://github.com/fawazahmed0/hadith-api',
  },
  {
    id: 'muslim',
    editionKey: 'ara-muslim',
    infoKey: 'muslim',
    nameAr: 'صحيح مسلم',
    shortNameAr: 'صحيح مسلم',
    authorAr: 'الإمام مسلم بن الحجاج القشيري (ت 261هـ)',
    categoryAr: 'الصحيحان',
    descriptionAr: 'المسند الصحيح المختصر بنقل العدل عن العدل — ثاني الصحيحين.',
    singleSection: false,
    defaultNoteAr: 'أحاديث صحيح مسلم المسندة متلقاة بالقبول عند أهل الحديث؛ يُعرض النص العربي كما ورد في المصدر دون تعديل.',
    sourceUrl: 'https://github.com/fawazahmed0/hadith-api',
  },
  {
    id: 'abudawud',
    editionKey: 'ara-abudawud',
    infoKey: 'abudawud',
    nameAr: 'سنن أبي داود',
    shortNameAr: 'أبو داود',
    authorAr: 'الإمام سليمان بن الأشعث السجستاني (ت 275هـ)',
    categoryAr: 'السنن الأربعة',
    descriptionAr: 'من أمهات كتب السنن، يعتني بأحاديث الأحكام والعبادات.',
    singleSection: false,
    defaultNoteAr: 'تشتمل كتب السنن على الصحيح والحسن والضعيف؛ تُعرض درجات الحكم إن توفرت من المصدر نفسه دون اختراع أي تصحيح أو تضعيف.',
    sourceUrl: 'https://github.com/fawazahmed0/hadith-api',
  },
  {
    id: 'tirmidhi',
    editionKey: 'ara-tirmidhi',
    infoKey: 'tirmidhi',
    nameAr: 'جامع الترمذي',
    shortNameAr: 'الترمذي',
    authorAr: 'الإمام محمد بن عيسى الترمذي (ت 279هـ)',
    categoryAr: 'السنن الأربعة',
    descriptionAr: 'من أجمع كتب السنن في الفقه والآداب والفضائل والعلل.',
    singleSection: false,
    defaultNoteAr: 'تُعرض درجات الحكم المرفقة من المصدر (إن توفرت) كما هي، ولا تُولّد أحكام بالذكاء الاصطناعي.',
    sourceUrl: 'https://github.com/fawazahmed0/hadith-api',
  },
  {
    id: 'nasai',
    editionKey: 'ara-nasai',
    infoKey: 'nasai',
    nameAr: 'سنن النسائي',
    shortNameAr: 'النسائي',
    authorAr: 'الإمام أحمد بن شعيب النسائي (ت 303هـ)',
    categoryAr: 'السنن الأربعة',
    descriptionAr: 'السنن الصغرى (المجتبى)، من أدق كتب السنن شرطًا وإسنادًا.',
    singleSection: false,
    defaultNoteAr: 'تُعرض درجات الحكم المرفقة من المصدر (إن توفرت) فقط؛ ويُرجع للتحقيق العلمي المتخصص عند عدم توفرها.',
    sourceUrl: 'https://github.com/fawazahmed0/hadith-api',
  },
  {
    id: 'ibnmajah',
    editionKey: 'ara-ibnmajah',
    infoKey: 'ibnmajah',
    nameAr: 'سنن ابن ماجه',
    shortNameAr: 'ابن ماجه',
    authorAr: 'الإمام محمد بن يزيد القزويني ابن ماجه (ت 273هـ)',
    categoryAr: 'السنن الأربعة',
    descriptionAr: 'سادس الكتب الستة المشهورة في الحديث النبوي الشريف.',
    singleSection: false,
    defaultNoteAr: 'يضم سنن ابن ماجه الصحيح والحسن والضعيف؛ تُعرض درجات الحكم كما يوردها المصدر دون تعديل أو اختراع.',
    sourceUrl: 'https://github.com/fawazahmed0/hadith-api',
  },
];

const BUKHARI_BOOK_LABELS_AR: Record<string, string> = {
  '1': 'بدء الوحي',
  '2': 'الإيمان',
  '3': 'العلم',
  '4': 'الوضوء',
  '5': 'الغسل',
  '6': 'الحيض',
  '7': 'التيمم',
  '8': 'الصلاة',
  '9': 'مواقيت الصلاة',
  '10': 'الأذان',
  '11': 'الجمعة',
  '12': 'صلاة الخوف',
  '13': 'العيدين',
  '14': 'الوتر',
  '15': 'الاستسقاء',
  '16': 'الكسوف',
  '17': 'سجود القرآن',
  '18': 'التقصير',
  '19': 'التهجد',
  '20': 'فضل الصلاة في مسجد مكة والمدينة',
  '21': 'العمل في الصلاة',
  '22': 'السهو',
  '23': 'الجنائز',
  '24': 'الزكاة',
  '25': 'الحج',
  '26': 'العمرة',
  '27': 'المحصر',
  '28': 'جزاء الصيد',
  '29': 'فضائل المدينة',
  '30': 'الصوم',
  '31': 'صلاة التراويح',
  '32': 'فضل ليلة القدر',
  '33': 'الاعتكاف',
  '34': 'البيوع',
  '35': 'السلم',
  '36': 'الشفعة',
  '37': 'الإجارة',
  '38': 'الحوالات',
  '39': 'الكفالة',
  '40': 'الوكالة',
  '41': 'الحرث والمزارعة',
  '42': 'المساقاة',
  '43': 'في الاستقراض وأداء الديون والحجر والتفليس',
  '44': 'الخصومات',
  '45': 'اللقطة',
  '46': 'المظالم والغصب',
  '47': 'الشركة',
  '48': 'الرهن',
  '49': 'العتق',
  '50': 'المكاتب',
  '51': 'الهبة وفضلها والتحريض عليها',
  '52': 'الشهادات',
  '53': 'الصلح',
  '54': 'الشروط',
  '55': 'الوصايا',
  '56': 'الجهاد والسير',
  '57': 'فرض الخمس',
  '58': 'الجزية والموادعة',
  '59': 'بدء الخلق',
  '60': 'أحاديث الأنبياء',
  '61': 'المناقب',
  '62': 'فضائل أصحاب النبي ﷺ',
  '63': 'مناقب الأنصار',
  '64': 'المغازي',
  '65': 'التفسير',
  '66': 'فضائل القرآن',
  '67': 'النكاح',
  '68': 'الطلاق',
  '69': 'النفقات',
  '70': 'الأطعمة',
  '71': 'العقيقة',
  '72': 'الذبائح والصيد',
  '73': 'الأضاحي',
  '74': 'الأشربة',
  '75': 'المرضى',
  '76': 'الطب',
  '77': 'اللباس',
  '78': 'الأدب',
  '79': 'الاستئذان',
  '80': 'الدعوات',
  '81': 'الرقاق',
  '82': 'القدر',
  '83': 'الأيمان والنذور',
  '84': 'كفارات الأيمان',
  '85': 'الفرائض',
  '86': 'الحدود',
  '87': 'الديات',
  '88': 'استتابة المرتدين والمعاندين وقتالهم',
  '89': 'الإكراه',
  '90': 'الحيل',
  '91': 'التعبير',
  '92': 'الفتن',
  '93': 'الأحكام',
  '94': 'التمني',
  '95': 'أخبار الآحاد',
  '96': 'الاعتصام بالكتاب والسنة',
  '97': 'التوحيد',
};

const MUSLIM_BOOK_LABELS_AR: Record<string, string> = {
  '1': 'الإيمان',
  '2': 'الطهارة',
  '3': 'الحيض',
  '4': 'الصلاة',
  '5': 'المساجد ومواضع الصلاة',
  '6': 'صلاة المسافرين وقصرها',
  '7': 'الجمعة',
  '8': 'صلاة العيدين',
  '9': 'صلاة الاستسقاء',
  '10': 'الكسوف',
  '11': 'الجنائز',
  '12': 'الزكاة',
  '13': 'الصيام',
  '14': 'الاعتكاف',
  '15': 'الحج',
  '16': 'النكاح',
  '17': 'الرضاع',
  '18': 'الطلاق',
  '19': 'اللعان',
  '20': 'العتق',
  '21': 'البيوع',
  '22': 'المساقاة',
  '23': 'الفرائض',
  '24': 'الهبات',
  '25': 'الوصية',
  '26': 'النذر',
  '27': 'الأيمان',
  '28': 'القسامة والمحاربين والقصاص والديات',
  '29': 'الحدود',
  '30': 'الأقضية',
  '31': 'اللقطة',
  '32': 'الجهاد والسير',
  '33': 'الإمارة',
  '34': 'الصيد والذبائح وما يؤكل من الحيوان',
  '35': 'الأضاحي',
  '36': 'الأشربة',
  '37': 'اللباس والزينة',
  '38': 'الآداب',
  '39': 'السلام',
  '40': 'الألفاظ من الأدب وغيرها',
  '41': 'الشعر',
  '42': 'الرؤيا',
  '43': 'الفضائل',
  '44': 'فضائل الصحابة',
  '45': 'البر والصلة والآداب',
  '46': 'القدر',
  '47': 'العلم',
  '48': 'الذكر والدعاء والتوبة والاستغفار',
  '49': 'الرقاق',
  '50': 'التوبة',
  '51': 'صفات المنافقين وأحكامهم',
  '52': 'صفة القيامة والجنة والنار',
  '53': 'الجنة وصفة نعيمها وأهلها',
  '54': 'الفتن وأشراط الساعة',
  '55': 'الزهد والرقائق',
  '56': 'التفسير',
};

const ARABIC_BOOK_LABELS: Record<string, Record<string, string>> = {
  bukhari: BUKHARI_BOOK_LABELS_AR,
  muslim: MUSLIM_BOOK_LABELS_AR,
};

const HADITH_CDN_BASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1';

let infoCache: Record<string, { metadata?: { sections?: Record<string, string>; section_details?: Record<string, { hadithnumber_first?: number; hadithnumber_last?: number }> } }> | null = null;
const sectionCache = new Map<string, HadithItem[]>();
const fullCollectionCache = new Map<string, HadithItem[]>();

export function getHadithCollection(id: string): HadithCollectionMeta | undefined {
  return HADITH_COLLECTIONS.find((c) => c.id === id);
}

/**
 * Checks whether an upstream Hadith text contains an unnumbered reference tag
 * such as `[رقم:]` so the UI can flag it transparently without altering or
 * inventing missing numbers.
 */
export function hasEmptyHadithRefMarker(text: string): boolean {
  return /\[رقم:\s*\]/.test(String(text ?? ''));
}

/**
 * Fetches valid section/book metadata for a multi-book Hadith collection.
 * Returns only sections that contain at least one hadith.
 */
export async function fetchCollectionSections(collection: HadithCollectionMeta): Promise<HadithSectionMeta[]> {
  if (collection.singleSection) {
    return [{ id: 'all', title: collection.nameAr, firstNumber: 1, lastNumber: collection.id === 'nawawi' ? 42 : 40 }];
  }

  if (!infoCache) {
    const res = await fetch(`${HADITH_CDN_BASE}/info.json`);
    if (!res.ok) {
      throw new Error(`تعذر جلب فهرس كتب الحديث من المصدر (HTTP ${res.status}).`);
    }
    infoCache = await res.json();
  }

  const meta = infoCache?.[collection.infoKey]?.metadata;
  const sections = meta?.sections || {};
  const details = meta?.section_details || {};
  const arMap = ARABIC_BOOK_LABELS[collection.id];

  const list: HadithSectionMeta[] = [];
  for (const [id, rawTitle] of Object.entries(sections)) {
    const title = (rawTitle || '').trim();
    const d = details[id];
    const first = Number(d?.hadithnumber_first ?? 0);
    const last = Number(d?.hadithnumber_last ?? 0);
    if (!id || id === '0' || (!title && last <= 0)) continue;
    if (last <= 0) continue;
    const arLabel = arMap?.[id];
    list.push({
      id,
      title: arLabel ? `كتاب ${arLabel}` : title || `كتاب ${id}`,
      firstNumber: first,
      lastNumber: last,
    });
  }

  list.sort((a, b) => Number(a.id) - Number(b.id));
  return list;
}

function normalizeHadithPayload(payload: unknown): HadithItem[] {
  const rawHadiths =
    payload && typeof payload === 'object' && Array.isArray((payload as { hadiths?: unknown }).hadiths)
      ? ((payload as { hadiths: Array<{ hadithnumber?: number; arabicnumber?: number; text?: string; grades?: Array<{ name?: string; grade?: string }> }> }).hadiths)
      : null;

  if (!rawHadiths) {
    throw new Error('بنية بيانات الحديث الواردة من المصدر غير متوقعة.');
  }

  return rawHadiths
    .filter((h) => typeof h?.text === 'string' && h.text.trim().length > 0 && typeof h?.hadithnumber === 'number')
    .map((h) => ({
      hadithnumber: Number(h.hadithnumber),
      arabicnumber: Number(h.arabicnumber ?? h.hadithnumber),
      text: String(h.text).trim(),
      grades: Array.isArray(h.grades)
        ? h.grades
            .filter((g) => typeof g?.name === 'string' && typeof g?.grade === 'string')
            .map((g) => ({ name: String(g.name), grade: String(g.grade) }))
        : [],
    }));
}

/**
 * Fetches authentic unmodified Arabic Hadith texts for one collection/section.
 * Never synthesizes or alters Hadith content on failure.
 */
export async function fetchHadithSectionItems(
  collection: HadithCollectionMeta,
  sectionId: string,
): Promise<HadithItem[]> {
  if (sectionId === '__all__') {
    return fetchAllCollectionHadiths(collection);
  }

  // Prevent invalid requests like .../ara-bukhari/sections/all.min.json (HTTP 404)
  if (!collection.singleSection && (!sectionId || sectionId === 'all')) {
    return fetchAllCollectionHadiths(collection);
  }

  const key = `${collection.id}:${collection.singleSection ? 'all' : sectionId}`;
  const cached = sectionCache.get(key);
  if (cached) return cached;

  const url = collection.singleSection
    ? `${HADITH_CDN_BASE}/editions/${collection.editionKey}.min.json`
    : `${HADITH_CDN_BASE}/editions/${collection.editionKey}/sections/${encodeURIComponent(sectionId)}.min.json`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`تعذر جلب الأحاديث من المصدر (HTTP ${res.status}).`);
  }

  const items = normalizeHadithPayload(await res.json());
  sectionCache.set(key, items);
  return items;
}

/**
 * Fetches ALL available hadiths for a collection (e.g., all 7,589 hadiths of Sahih al-Bukhari).
 */
export async function fetchAllCollectionHadiths(collection: HadithCollectionMeta): Promise<HadithItem[]> {
  const cached = fullCollectionCache.get(collection.id);
  if (cached) return cached;

  const url = `${HADITH_CDN_BASE}/editions/${collection.editionKey}.min.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`تعذر تحميل الكتاب الكامل من المصدر (HTTP ${res.status}).`);
  }

  const items = normalizeHadithPayload(await res.json());
  fullCollectionCache.set(collection.id, items);
  return items;
}

const GRADE_MAP_AR: Record<string, string> = {
  sahih: 'صحيح',
  'sahih - bukhari and muslim': 'صحيح (متفق عليه)',
  hasan: 'حسن',
  'hasan sahih': 'حسن صحيح',
  'hasan - sahih': 'حسن صحيح',
  daif: 'ضعيف',
  "da'if": 'ضعيف',
  'daif jiddan': 'ضعيف جدًا',
  mawdu: 'موضوع',
  'isnad sahih': 'إسناده صحيح',
  'isnad hasan': 'إسناده حسن',
  'isnad daif': 'إسناده ضعيف',
};

const SCHOLAR_MAP_AR: Record<string, string> = {
  'al-albani': 'الألباني',
  'ahmad muhammad shakir': 'أحمد محمد شاكر',
  'zubair ali zai': 'زبير علي زئي',
  'shuaib al arnaout': 'شعيب الأرناؤوط',
  'abu ghuddah': 'عبد الفتاح أبو غدة',
};

export function formatGradeAr(grade: HadithGrade): string {
  const gKey = grade.grade.trim().toLowerCase();
  const sKey = grade.name.trim().toLowerCase();
  const gLabel = GRADE_MAP_AR[gKey] ?? grade.grade.trim();
  const sLabel = SCHOLAR_MAP_AR[sKey] ?? grade.name.trim();
  return `${sLabel}: ${gLabel}`;
}
