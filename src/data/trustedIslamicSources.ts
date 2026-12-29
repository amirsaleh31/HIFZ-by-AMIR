export interface TrustedOfficialSite {
  id: string;
  nameAr: string;
  domain: string;
  categoryAr: string;
  searchUrlTemplate: string;
  homepageUrl: string;
  descriptionAr: string;
}

export interface TrustedYouTubeChannel {
  id: string;
  nameAr: string;
  matchTokens: string[];
  noteAr: string;
}

/**
 * Allowlist of official, widely recognized Islamic scholarly & fatwa institutions.
 * Only URLs belonging to these domains may be labeled as trusted scholarly references.
 */
export const TRUSTED_OFFICIAL_SITES: TrustedOfficialSite[] = [
  {
    id: 'dar-alifta',
    nameAr: 'دار الإفتاء المصرية',
    domain: 'dar-alifta.org',
    categoryAr: 'جهة إفتاء رسمية',
    searchUrlTemplate: 'https://www.dar-alifta.org/ar/fatwas/search?q={q}',
    homepageUrl: 'https://www.dar-alifta.org/ar',
    descriptionAr: 'الجهة الرسمية للإفتاء في جمهورية مصر العربية — فتاوى موثقة وطلب فتوى مباشرة.',
  },
  {
    id: 'azhar',
    nameAr: 'الأزهر الشريف ومجمع البحوث الإسلامية',
    domain: 'azhar.eg',
    categoryAr: 'مؤسسة علمية رسمية',
    searchUrlTemplate: 'https://www.google.com/search?q=site:azhar.eg+{q}',
    homepageUrl: 'https://www.azhar.eg/',
    descriptionAr: 'بوابة الأزهر الشريف ومجمع البحوث الإسلامية ومركز الأزهر العالمي للفتوى الإلكترونية.',
  },
  {
    id: 'alifta-sa',
    nameAr: 'الرئاسة العامة للبحوث العلمية والإفتاء',
    domain: 'alifta.gov.sa',
    categoryAr: 'جهة إفتاء رسمية',
    searchUrlTemplate: 'https://www.google.com/search?q=site:alifta.gov.sa+{q}',
    homepageUrl: 'https://www.alifta.gov.sa/',
    descriptionAr: 'فتاوى اللجنة الدائمة للبحوث العلمية والإفتاء وهيئة كبار العلماء.',
  },
  {
    id: 'dorar',
    nameAr: 'موسوعة الدرر السنية',
    domain: 'dorar.net',
    categoryAr: 'موسوعة علمية وحديثية',
    searchUrlTemplate: 'https://dorar.net/hadith/search?q={q}',
    homepageUrl: 'https://dorar.net/',
    descriptionAr: 'موسوعة حديثية وفقهية وعقدية متخصصة في التخريج والحكم على الأحاديث.',
  },
  {
    id: 'islamweb',
    nameAr: 'مركز الفتوى – إسلام ويب',
    domain: 'islamweb.net',
    categoryAr: 'مركز فتاوى معتمد',
    searchUrlTemplate: 'https://www.google.com/search?q=site:islamweb.net/ar/fatwa+{q}',
    homepageUrl: 'https://www.islamweb.net/ar/fatwa/',
    descriptionAr: 'مكتبة واسعة من الفتاوى المؤصلة بأقوال المذاهب الفقهية والأدلة.',
  },
  {
    id: 'binbaz',
    nameAr: 'الموقع الرسمي للشيخ ابن باز',
    domain: 'binbaz.org.sa',
    categoryAr: 'موقع علمي رسمي',
    searchUrlTemplate: 'https://www.google.com/search?q=site:binbaz.org.sa+{q}',
    homepageUrl: 'https://binbaz.org.sa/',
    descriptionAr: 'الموقع الرسمي لفتاوى ودروس سماحة الشيخ عبد العزيز بن باز رحمه الله.',
  },
  {
    id: 'islamqa',
    nameAr: 'الإسلام سؤال وجواب',
    domain: 'islamqa.info',
    categoryAr: 'موسوعة فتاوى',
    searchUrlTemplate: 'https://www.google.com/search?q=site:islamqa.info/ar+{q}',
    homepageUrl: 'https://islamqa.info/ar',
    descriptionAr: 'إجابات علمية مؤصلة بالأدلة من الكتاب والسنة وأقوال أهل العلم.',
  },
  {
    id: 'sunnah',
    nameAr: 'Sunnah.com (موسوعة الحديث)',
    domain: 'sunnah.com',
    categoryAr: 'مرجع حديثي',
    searchUrlTemplate: 'https://sunnah.com/search?q={q}',
    homepageUrl: 'https://sunnah.com/',
    descriptionAr: 'مرجع رقمي لكتب السنة الستة وغيرها للتحقق من أرقام الأحاديث ومصادرها.',
  },
  {
    id: 'tanzil',
    nameAr: 'مشروع تنزيل (Tanzil.net)',
    domain: 'tanzil.net',
    categoryAr: 'مصدر القرآن المعتمد',
    searchUrlTemplate: 'https://tanzil.net/',
    homepageUrl: 'https://tanzil.net/',
    descriptionAr: 'المصدر المعتمد لنص القرآن الكريم العثماني برواية حفص عن عاصم.',
  },
];

export const TRUSTED_OFFICIAL_DOMAINS: string[] = TRUSTED_OFFICIAL_SITES.map((s) => s.domain);

/**
 * Additional trusted academic / reference domains allowed when verified via URL citation.
 */
const EXTRA_ALLOWED_DOMAINS = [
  'binothaimeen.net',
  'alukah.net',
  'quranenc.com',
  'qurancomplex.gov.sa',
  'islamhouse.com',
];

/**
 * Official YouTube channel tokens verified against the real `author_name` returned by YouTube oEmbed.
 * Never invent video IDs or URLs; only display videos whose real oEmbed metadata matches this list.
 */
export const TRUSTED_YOUTUBE_CHANNELS: TrustedYouTubeChannel[] = [
  {
    id: 'dar-alifta-yt',
    nameAr: 'دار الإفتاء المصرية',
    matchTokens: ['دار الإفتاء المصرية', 'dar al-ifta', 'dar alifta', 'daralifta'],
    noteAr: 'القناة الرسمية لدار الإفتاء المصرية',
  },
  {
    id: 'al-azhar-yt',
    nameAr: 'الأزهر الشريف',
    matchTokens: ['الأزهر الشريف', 'al-azhar', 'alazhar', 'مركز الأزهر العالمي للفتوى'],
    noteAr: 'القناة الرسمية للأزهر الشريف ومركز الفتوى',
  },
  {
    id: 'alifta-sa-yt',
    nameAr: 'الرئاسة العامة للبحوث العلمية والإفتاء',
    matchTokens: ['الرئاسة العامة للبحوث العلمية', 'اللجنة الدائمة', 'alifta'],
    noteAr: 'القناة الرسمية للرئاسة العامة للبحوث العلمية والإفتاء',
  },
  {
    id: 'binbaz-yt',
    nameAr: 'الموقع الرسمي للشيخ ابن باز',
    matchTokens: ['ابن باز', 'بن باز', 'binbaz', 'bin baz'],
    noteAr: 'مقاطع رسمية من دروس وفتاوى الشيخ ابن باز رحمه الله',
  },
  {
    id: 'binothaimeen-yt',
    nameAr: 'مؤسسة الشيخ ابن عثيمين الخيرية',
    matchTokens: ['ابن عثيمين', 'بن عثيمين', 'othaimeen', 'uthaymeen'],
    noteAr: 'مقاطع رسمية من دروس وفتاوى الشيخ ابن عثيمين رحمه الله',
  },
  {
    id: 'dorar-yt',
    nameAr: 'مؤسسة الدرر السنية',
    matchTokens: ['الدرر السنية', 'dorar'],
    noteAr: 'القناة الرسمية لموسوعة الدرر السنية',
  },
  {
    id: 'islamweb-yt',
    nameAr: 'إسلام ويب',
    matchTokens: ['إسلام ويب', 'islamweb'],
    noteAr: 'القناة الرسمية لشبكة إسلام ويب',
  },
  {
    id: 'kfgqpc-yt',
    nameAr: 'مجمع الملك فهد لطباعة المصحف الشريف',
    matchTokens: ['مجمع الملك فهد', 'king fahd complex', 'kfgqpc'],
    noteAr: 'القناة الرسمية لمجمع الملك فهد',
  },
  {
    id: 'othman-alkamees-yt',
    nameAr: 'الشيخ عثمان الخميس',
    matchTokens: ['عثمان الخميس', 'othman alkamees', 'othman khamees'],
    noteAr: 'القناة الرسمية للشيخ د. عثمان الخميس',
  },
  {
    id: 'almaqari-yt',
    nameAr: 'قناة الإقراء / التجويد المعتمدة',
    matchTokens: ['أيمن سويد', 'ايمن سويد', 'ayman suwaid', 'الإقراء'],
    noteAr: 'دروس التجويد ومخارج الحروف',
  },
];

/**
 * Checks whether a URL uses https/http and belongs strictly to a trusted official domain.
 */
export function isAllowedOfficialUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const allAllowed = [...TRUSTED_OFFICIAL_DOMAINS, ...EXTRA_ALLOWED_DOMAINS];
    return allAllowed.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function getOfficialSiteByUrl(rawUrl: string): TrustedOfficialSite | undefined {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
    return TRUSTED_OFFICIAL_SITES.find((s) => host === s.domain || host.endsWith(`.${s.domain}`));
  } catch {
    return undefined;
  }
}

export function buildOfficialSearchUrl(site: TrustedOfficialSite, query: string): string {
  const encoded = encodeURIComponent(query.trim());
  return site.searchUrlTemplate.replace('{q}', encoded);
}

/**
 * Matches a YouTube channel author_name returned by YouTube oEmbed against the trusted list.
 */
export function matchTrustedYouTubeChannel(authorName: string): TrustedYouTubeChannel | undefined {
  const norm = authorName.trim().toLowerCase();
  if (!norm) return undefined;
  return TRUSTED_YOUTUBE_CHANNELS.find((ch) =>
    ch.matchTokens.some((tok) => norm.includes(tok.toLowerCase())),
  );
}

/**
 * Validates and canonicalizes a YouTube watch URL (`https://www.youtube.com/watch?v=<11-char-id>`).
 */
export function extractCanonicalYouTubeUrl(rawUrl: string): { videoId: string; url: string } | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') ?? '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.slice('/shorts/'.length).split('/')[0] ?? '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.slice('/embed/'.length).split('/')[0] ?? '';
      }
    }
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
    return { videoId, url: `https://www.youtube.com/watch?v=${videoId}` };
  } catch {
    return null;
  }
}

export const OFFICIAL_FATWA_REFERRAL_SITES: TrustedOfficialSite[] = TRUSTED_OFFICIAL_SITES.filter((s) =>
  ['dar-alifta', 'azhar', 'alifta-sa', 'dorar', 'islamweb', 'binbaz'].includes(s.id),
);
