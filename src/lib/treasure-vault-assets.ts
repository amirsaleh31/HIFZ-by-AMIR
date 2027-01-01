import { SEERAH_LESSONS } from '../data/seerahContent';
import { VERIFIED_ADHKAR_ADDITIONS } from '../data/verifiedAdhkarAdditions';
import { ISLAMIC_LIBRARY_CATALOG } from './islamic-library';

export type TreasureTier = 'daily' | 'featured' | 'rare' | 'royal' | 'exceptional';
export type VaultContentStatus = 'published' | 'hidden' | 'in_review';
export type VaultDownloadKind =
  | 'wallpaper_mobile'
  | 'wallpaper_desktop'
  | 'art_panel'
  | 'geometry_design'
  | 'verified_dhikr_card'
  | 'certificate'
  | 'wallpaper_pack'
  | 'seerah_card'
  | 'library_reference'
  | 'media_link'
  | 'collectible';

export type VaultEquipSlot =
  | 'theme'
  | 'counter_shape'
  | 'counter_frame'
  | 'tap_effect'
  | 'cabinet_cover'
  | 'milestone_style'
  | 'profile_frame'
  | 'journey_bg'
  | 'card_style'
  | 'title';

export type VaultWallpaperStyle =
  | 'royal-arch'
  | 'emerald-star'
  | 'dawn-geometry'
  | 'sapphire-rings'
  | 'imperial-mashrabiya'
  | 'arabesque-medallion'
  | 'andalusian-dome'
  | 'kufic-lattice'
  | 'star-rosette';

export const ALL_WALLPAPER_STYLES: readonly VaultWallpaperStyle[] = [
  'royal-arch',
  'emerald-star',
  'dawn-geometry',
  'sapphire-rings',
  'imperial-mashrabiya',
  'arabesque-medallion',
  'andalusian-dome',
  'kufic-lattice',
  'star-rosette',
];

export const WALLPAPER_STYLE_LABELS_AR: Record<VaultWallpaperStyle, string> = {
  'royal-arch': 'القوس الذهبي الملكي',
  'emerald-star': 'النجمة الزمردية الإثني عشرية',
  'dawn-geometry': 'أقواس الفجر المتدرجة',
  'sapphire-rings': 'المدارات الليلية المتداخلة',
  'imperial-mashrabiya': 'المشربية الملكية المربعة',
  'arabesque-medallion': 'الوردة الأرابيسكية البتلية',
  'andalusian-dome': 'القبة الأندلسية المضلعة',
  'kufic-lattice': 'الشبكة الكوفية الهندسية',
  'star-rosette': 'النجمة الثمانية المزدوجة',
};

export interface VaultTierMeta {
  id: TreasureTier;
  labelAr: string;
  descAr: string;
  accentHex: string;
  borderClass: string;
  textClass: string;
}

/**
 * Aesthetic treasure tiers purely for organizing visual/content variety.
 * Never represent religious rank, merit, or standing before Allah.
 */
export const TREASURE_TIERS: Record<TreasureTier, VaultTierMeta> = {
  daily: {
    id: 'daily',
    labelAr: 'الكنوز اليومية',
    descAr: 'هدايا أنيقة وعملية للاستخدام اليومي.',
    accentHex: '#C9A24B',
    borderClass: 'border-[#C9A24B]/40',
    textClass: 'text-[#8C6A1D] dark:text-[#DEC07A]',
  },
  featured: {
    id: 'featured',
    labelAr: 'الكنوز المميزة',
    descAr: 'بطاقات موثقة وتصاميم مختارة بعناية.',
    accentHex: '#5CC4A0',
    borderClass: 'border-[#5CC4A0]/45',
    textClass: 'text-[#12694D] dark:text-[#6AD4AE]',
  },
  rare: {
    id: 'rare',
    labelAr: 'الكنوز النادرة',
    descAr: 'مقتنيات حصرية وزخارف هندسية عالية الدقة.',
    accentHex: '#7DA8E8',
    borderClass: 'border-[#7DA8E8]/45',
    textClass: 'text-[#28559A] dark:text-[#9FC1F2]',
  },
  royal: {
    id: 'royal',
    labelAr: 'الكنوز الملكية',
    descAr: 'ثيمات وإطارات فاخرة وشهادات قابلة للتخصيص.',
    accentHex: '#D4AF37',
    borderClass: 'border-[#D4AF37]/60',
    textClass: 'text-[#8A6211] dark:text-[#F4D98D]',
  },
  exceptional: {
    id: 'exceptional',
    labelAr: 'المجموعات الاستثنائية',
    descAr: 'باقات متناسقة كاملة ومقتنيات مخصصة لخزانة «كنوزي».',
    accentHex: '#E0A48A',
    borderClass: 'border-[#E0A48A]/55',
    textClass: 'text-[#8C4D34] dark:text-[#F0C0AC]',
  },
};

export const VAULT_STATUS_LABELS_AR: Record<VaultContentStatus, string> = {
  published: 'منشور',
  hidden: 'مخفي',
  in_review: 'قيد المراجعة',
};

export const EQUIP_SLOT_LABELS_AR: Record<VaultEquipSlot, string> = {
  theme: 'ثيم رحلة الذكر',
  counter_shape: 'شكل العداد المركزي',
  counter_frame: 'إطار العداد الزخرفي',
  tap_effect: 'تأثير الضغط الهادئ',
  cabinet_cover: 'غلاف خزانة «كنوزي»',
  milestone_style: 'أسلوب عرض المحطات',
  profile_frame: 'إطار الملف الرمزي',
  journey_bg: 'خلفية صفحة رحلة الذكر',
  card_style: 'تصميم بطاقة الإنجاز',
  title: 'لقب تحفيزي غير ديني',
};

export interface VaultCollectibleOption {
  id: string;
  labelAr: string;
  descAr: string;
  accentHex?: string;
}

export const TREASURE_COUNTER_SHAPES: readonly VaultCollectibleOption[] = [
  { id: 'classic-orb', labelAr: 'الدائرة الذهبية الكلاسيكية', descAr: 'الدائرة المألوفة الهادئة.', accentHex: '#D4AF37' },
  { id: 'octagonal-medallion', labelAr: 'الوسام الثماني الملكي', descAr: 'شكل هندسي إسلامي ثماني الحواف.', accentHex: '#E5C97B' },
  { id: 'mihrab-arch', labelAr: 'قوس المحراب الفاخر', descAr: 'قوس هادئ مستلهم من العمارة الإسلامية.', accentHex: '#5CC4A0' },
  { id: 'scalloped-rosette', labelAr: 'الوردة الهندسية المذهبة', descAr: 'حواف ناعمة متناسقة بزوايا متوازنة.', accentHex: '#E0A48A' },
];

export const TREASURE_COUNTER_FRAMES: readonly VaultCollectibleOption[] = [
  { id: 'simple-ring', labelAr: 'حلقة بسيطة', descAr: 'حلقة تقدم نقية وواضحة.', accentHex: '#D4AF37' },
  { id: 'double-filigree', labelAr: 'إطار فيليجري مزدوج', descAr: 'حلقتان متداخلتان بدقة زخرفية.', accentHex: '#F3D88B' },
  { id: 'star-crown', labelAr: 'تاج النجمة الثمانية', descAr: 'نقاط هندسية مضيئة تحيط بالعداد.', accentHex: '#7DA8E8' },
  { id: 'royal-bezel', labelAr: 'إطار ملكي مضيء', descAr: 'هالة ذهبية خافتة متدرجة حول الحلقة.', accentHex: '#E0A48A' },
];

export const TREASURE_TAP_EFFECTS: readonly VaultCollectibleOption[] = [
  { id: 'soft-pulse', labelAr: 'نبض لطيف', descAr: 'استجابة لمسية ناعمة ومقتصدة.' },
  { id: 'gold-ripple', labelAr: 'موجة ذهبية هادئة', descAr: 'حلقة ضوئية رقيقة تتلاشى سريعًا.' },
  { id: 'halo-shimmer', labelAr: 'هالة ضوئية ناعمة', descAr: 'إشراقة قصيرة حول حافة العداد.' },
];

export const TREASURE_CABINET_COVERS: readonly VaultCollectibleOption[] = [
  { id: 'classic-vault', labelAr: 'غلاف الخزانة الملكي', descAr: 'أسود ليلي هادئ مع خطوط ذهبية.' },
  { id: 'velvet-night', labelAr: 'غلاف المخمل الليلي', descAr: 'تدرج داكن مخملي مع ذهب وردي ناعم.' },
  { id: 'emerald-archive', labelAr: 'غلاف الأرشيف الزمردي', descAr: 'لمسة زمردية كلاسيكية راقية.' },
];

export const TREASURE_MILESTONE_STYLES: readonly VaultCollectibleOption[] = [
  { id: 'classic-cards', labelAr: 'بطاقات المحطات الكلاسيكية', descAr: 'عرض واضح ومباشر للمحطات.' },
  { id: 'royal-seals', labelAr: 'أختام ملكية مذهبة', descAr: 'تصميم أختام دائرية للمحطات المكتملة.' },
  { id: 'minimal-timeline', labelAr: 'مسار زمني هادئ', descAr: 'قائمة متدرجة قليلة التشتيت.' },
];

export const TREASURE_PROFILE_FRAMES: readonly VaultCollectibleOption[] = [
  { id: 'plain-frame', labelAr: 'إطار بسيط', descAr: 'الإطار الافتراضي.' },
  { id: 'gold-wreath', labelAr: 'إطار هندسي ذهبي', descAr: 'حافة مزدوجة ذهبية حول الاسم واللقب.' },
  { id: 'emerald-seal', labelAr: 'ختم زمردي هادئ', descAr: 'إطار رمزي زمردي أنيق.' },
];

export const TREASURE_JOURNEY_BGS: readonly VaultCollectibleOption[] = [
  { id: 'plain', labelAr: 'خلفية هادئة نقية', descAr: 'أقصى تركيز وبساطة.' },
  { id: 'subtle-mashrabiya', labelAr: 'نقش مشربية خافت', descAr: 'نسيج هندسي شفاف لا يشتت القراءة.' },
  { id: 'radial-sanctuary', labelAr: 'إضاءة محرابية ناعمة', descAr: 'تدرج دافئ خفيف في أعلى الصفحة.' },
];

export const TREASURE_CARD_STYLES: readonly VaultCollectibleOption[] = [
  { id: 'royal-obsidian', labelAr: 'الأسود والذهب الملكي', descAr: 'الخلفية الكلاسيكية الفاخرة.', accentHex: '#D4AF37' },
  { id: 'emerald-gold', labelAr: 'الزمرد والذهب', descAr: 'ألوان هادئة مستوحاة من الزخارف الأندلسية.', accentHex: '#5CC4A0' },
  { id: 'sapphire-ivory', labelAr: 'الياقوتي والعاج', descAr: 'أزرق ليلي عميق مع بريق ذهبي دافئ.', accentHex: '#7DA8E8' },
  { id: 'rose-obsidian', labelAr: 'السبج والذهب الوردي', descAr: 'لوحة دافئة فاخرة بتباين عالٍ.', accentHex: '#E0A48A' },
];

export interface CustomPalettePreset {
  id: string;
  labelAr: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  textHex: string;
  /** Empty means free/default for all users; otherwise requires owning that `card_style` collectible. */
  requiredCardStyle?: string;
}

export const CUSTOM_PALETTE_PRESETS: ReadonlyArray<CustomPalettePreset> = [
  { id: 'royal-gold', labelAr: 'الأسود والذهب الملكي', bgStart: '#09090B', bgEnd: '#1A150B', accent: '#D4AF37', textHex: '#F7EED4' },
  { id: 'emerald-heritage', labelAr: 'الزمرد التراثي', bgStart: '#051510', bgEnd: '#0E2E25', accent: '#5CC4A0', textHex: '#EAF7F2' },
  {
    id: 'sapphire-calm',
    labelAr: 'الأزرق الليلي (مقتنى الياقوتي)',
    bgStart: '#061120',
    bgEnd: '#12294A',
    accent: '#C9A24B',
    textHex: '#EEF3FA',
    requiredCardStyle: 'sapphire-ivory',
  },
  {
    id: 'rose-obsidian',
    labelAr: 'السبج والذهب الوردي (مقتنى السبج)',
    bgStart: '#140E11',
    bgEnd: '#2A1B20',
    accent: '#E0A48A',
    textHex: '#F9EEE9',
    requiredCardStyle: 'rose-obsidian',
  },
];

export function isCardPaletteUnlocked(
  unlockedCardStyles: readonly string[] | undefined,
  paletteId: string,
): boolean {
  const preset = CUSTOM_PALETTE_PRESETS.find((p) => p.id === paletteId);
  if (!preset || !preset.requiredCardStyle) return true;
  return (unlockedCardStyles ?? []).includes(preset.requiredCardStyle);
}

export function getPaletteIdForCardStyle(cardStyleValue?: string): string {
  if (cardStyleValue === 'emerald-gold') return 'emerald-heritage';
  if (cardStyleValue === 'sapphire-ivory') return 'sapphire-calm';
  if (cardStyleValue === 'rose-obsidian') return 'rose-obsidian';
  return 'royal-gold';
}

export interface VaultEquippedLoadout {
  theme: string;
  counter_shape: string;
  counter_frame: string;
  tap_effect: string;
  cabinet_cover: string;
  milestone_style: string;
  profile_frame: string;
  journey_bg: string;
  card_style: string;
  title: string;
}

export const DEFAULT_VAULT_EQUIPPED: VaultEquippedLoadout = {
  theme: 'royal-gold',
  counter_shape: 'classic-orb',
  counter_frame: 'simple-ring',
  tap_effect: 'soft-pulse',
  cabinet_cover: 'classic-vault',
  milestone_style: 'classic-cards',
  profile_frame: 'plain-frame',
  journey_bg: 'plain',
  card_style: 'royal-obsidian',
  title: '',
};

export interface GiftCustomSnapshot {
  includeName: boolean;
  customName: string;
  paletteId: string;
  customAccentHex?: string;
}

/**
 * Curated internal study pathways for the 7 `media_link` treasure items.
 * Strictly honest: guides pointing to existing FREE internal sections,
 * with zero invented religious texts, hadiths, or fake exclusive audio claims.
 */
export interface CuratedPathwayGuide {
  giftId: string;
  route: string;
  badgeAr: string;
  headingAr: string;
  summaryAr: string;
  stepsAr: readonly string[];
  honestyNoteAr: string;
}

export const CURATED_PATHWAY_GUIDES: Readonly<Record<string, CuratedPathwayGuide>> = {
  gift_knw_seerah: {
    giftId: 'gift_knw_seerah',
    route: '#/seerah',
    badgeAr: 'دليل قراءة منظم · قسم مجاني متاح للجميع',
    headingAr: 'مسار السيرة النبوية المرتب زمنيًا',
    summaryAr: 'بطاقة خطة عملية للاستفادة من دروس السيرة الموثقة داخل المنصة دون استعجال.',
    stepsAr: [
      'ابدأ بفترة «قبل البعثة» للتعرف على النسب والمولد والنشأة.',
      'انتقل إلى العهد المكي واستخرج فائدة تربوية واحدة من كل درس.',
      'دوّن مصادر الدرس وملاحظات المراجعة البشرية عند الحاجة للتثبت.',
    ],
    honestyNoteAr: 'إحالة تعليمية منظمة إلى قسم السيرة المجاني داخل HIFZ by AMIR وليست محتوىً مقفولًا أو مدفوعًا.',
  },
  gift_knw_tafsir: {
    giftId: 'gift_knw_tafsir',
    route: '#/tafsir',
    badgeAr: 'دليل تدبر منظم · قسم مجاني متاح للجميع',
    headingAr: 'وقفة مع التفسير الموثق',
    summaryAr: 'خطوات بسيطة للجمع بين التلاوة اليومية وفهم معاني الآيات من مصادرها المعتمدة.',
    stepsAr: [
      'اختر سورة أو آيات وردك اليومي من المصحف العثماني داخل التطبيق.',
      'افتح قسم التفسير واقرأ المعنى الإجمالي للآيات بتأنٍ.',
      'ارجع إلى بطاقة المصدر الرسمي المذكورة عند الرغبة في التوسع.',
    ],
    honestyNoteAr: 'بطاقة إرشادية لقسم التفسير المجاني داخل المنصة ولا تتضمن تفسيرًا مولّدًا غير مراجع.',
  },
  gift_knw_hadith: {
    giftId: 'gift_knw_hadith',
    route: '#/hadith',
    badgeAr: 'دليل مطالعة موثق · قسم مجاني متاح للجميع',
    headingAr: 'بوابة الحديث النبوي ومصادره',
    summaryAr: 'بطاقة مساعدة لتصفح الأحاديث المفهرسة وملاحظة المصدر والدرجة قبل الحفظ أو النقل.',
    stepsAr: [
      'افتح بوابة الحديث واختر بابًا واحدًا مناسبًا لوقتك اليوم.',
      'تحقق دائمًا من اسم المصدر ورقم الحديث والدرجة المرفقة.',
      'اقتصر على حفظ النصوص الموثقة والمشار إليها بمصادر واضحة.',
    ],
    honestyNoteAr: 'بطاقة تنظيمية لقسم الحديث المجاني داخل التطبيق ولا تنشئ أي أحاديث أو أحكام جديدة.',
  },
  gift_med_reciters: {
    giftId: 'gift_med_reciters',
    route: '#/reciters',
    badgeAr: 'بطاقة استماع · قسم مجاني متاح للجميع',
    headingAr: 'مكتبة كبار القراء',
    summaryAr: 'دليل هادئ لاختيار قارئك الافتراضي وتحسين الاستماع والمراجعة اليومية.',
    stepsAr: [
      'افتح مكتبة القراء وجرّب الاستماع لمقطع قصير من سورة مألوفة.',
      'اعتمد قارئًا مناسبًا لسرعة حفظك وترديدك اليومي.',
      'استمع إلى الورد قبل الحفظ لضبط النطق والوقف والابتداء.',
    ],
    honestyNoteAr: 'إحالة منظمة لمكتبة القراء المجانية داخل المنصة دون ملفات صوتية مدفوعة أو غير مرخصة.',
  },
  gift_med_listen: {
    giftId: 'gift_med_listen',
    route: '#/listen',
    badgeAr: 'بطاقة جلسة استماع · قسم مجاني متاح للجميع',
    headingAr: 'جلسة استماع هادئة للقرآن الكريم',
    summaryAr: 'اقتراح عملي لتخصيص جلسة استماع متواصلة هادئة أثناء المراجعة أو قبل النوم.',
    stepsAr: [
      'اختر السورة أو المقطع من مشغّل الاستماع المتواصل.',
      'حدد مدة هادئة ومريحة (مثل ١٠ إلى ١٥ دقيقة) دون تشتيت.',
      'اربط الاستماع بموضع حفظك الحالي في المصحف لتثبيت المراجعة.',
    ],
    honestyNoteAr: 'بطاقة تخطيط لجلسة استماع عبر المشغّل المجاني داخل HIFZ by AMIR.',
  },
  gift_med_courses: {
    giftId: 'gift_med_courses',
    route: '#/courses',
    badgeAr: 'بطاقة تخطيط تعليمي · قسم مجاني متاح للجميع',
    headingAr: 'خطة المسارات التعليمية المنظمة',
    summaryAr: 'إرشاد عملي لترتيب خطوتك القادمة في المسارات التعليمية المجانية المتاحة.',
    stepsAr: [
      'اختر مسارًا واحدًا فقط في كل أسبوع لتجنب التشتت.',
      'خصّص درسًا قصيرًا وثابتًا في وقت مناسب من يومك.',
      'راجع ما أنجزته نهاية الأسبوع قبل الانتقال للدرس التالي.',
    ],
    honestyNoteAr: 'بطاقة تنظيمية للمسارات التعليمية المجانية داخل التطبيق وليست دورة مدفوعة أو شهادة رسمية.',
  },
  gift_med_tajweed: {
    giftId: 'gift_med_tajweed',
    route: '#/tajweed',
    badgeAr: 'بطاقة مراجعة · قسم مجاني متاح للجميع',
    headingAr: 'مرجع التجويد التفاعلي',
    summaryAr: 'خطة مختصرة لتثبيت حكم تجويدي واحد في كل جلسة ومطابقته أثناء التلاوة.',
    stepsAr: [
      'افتح صفحة التجويد واختر قاعدة واحدة للمراجعة اليوم.',
      'اقرأ الأمثلة المبسطة بتركيز وحاول تمييزها في صفحة من المصحف.',
      'داوم على التدرج العملي والاستماع للقراء المتقنين لضبط الأداء.',
    ],
    honestyNoteAr: 'بطاقة مراجعة مساعدة لصفحة التجويد المجانية داخل المنصة ولا تغني عن التلقي المباشر من معلم متقن.',
  },
};

export function resolveCuratedPathwayGuide(giftId: string): CuratedPathwayGuide | null {
  return CURATED_PATHWAY_GUIDES[giftId] ?? null;
}

// ---- XML / SVG Safe Escaping, Font Stack & Validation ----

/**
 * Arabic-aware font stack referencing web-loaded Google Fonts (when online)
 * with graceful native OS Arabic fallbacks. We intentionally do NOT embed
 * unverified/unlicensed font binaries inside standalone SVG exports.
 */
export const SVG_ARABIC_FONT_STACK =
  "'IBM Plex Sans Arabic', 'Amiri', 'Traditional Arabic', 'Segoe UI', system-ui, -apple-system, sans-serif";

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;

function visualLength(text: string): number {
  return text.replace(ARABIC_DIACRITICS_RE, '').length;
}

function xmlEscape(input: string): string {
  return String(input)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Lossless Arabic-aware word wrapper.
 * - Counts base visible glyphs (ignoring combining harakat) so diacritized text wraps accurately.
 * - NEVER truncates, drops, or alters any word or diacritic mark.
 */
export function wrapArabicWords(text: string, maxVisualCharsPerLine: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (!current || visualLength(candidate) <= maxVisualCharsPerLine) {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface SvgValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateSvgMarkup(svg: string): SvgValidationResult {
  if (!svg || typeof svg !== 'string') {
    return { valid: false, reason: 'المحتوى فارغ.' };
  }
  const trimmed = svg.trim();
  if (!trimmed.includes('<svg') || !trimmed.endsWith('</svg>')) {
    return { valid: false, reason: 'بنية SVG غير مكتملة.' };
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes('<script') || lower.includes('javascript:') || /\son[a-z]+\s*=/i.test(trimmed)) {
    return { valid: false, reason: 'تم رفض عنصر غير آمن داخل SVG.' };
  }
  const openCount = (trimmed.match(/<svg\b/g) ?? []).length;
  const closeCount = (trimmed.match(/<\/svg>/g) ?? []).length;
  if (openCount !== closeCount || openCount < 1) {
    return { valid: false, reason: 'وسوم SVG غير متوازنة.' };
  }
  return { valid: true };
}

function resolvePalette(paletteId?: string, styleHint?: VaultWallpaperStyle, overrideAccent?: string) {
  const matched = CUSTOM_PALETTE_PRESETS.find((p) => p.id === paletteId);
  let bgStart = matched?.bgStart ?? '#09090B';
  let bgEnd = matched?.bgEnd ?? '#18140C';
  let accent = matched?.accent ?? '#D4AF37';
  const textHex = matched?.textHex ?? '#F8EED3';

  if (!matched && styleHint) {
    if (styleHint === 'emerald-star') {
      bgStart = '#051410';
      bgEnd = '#0C2C23';
      accent = '#5CC4A0';
    } else if (styleHint === 'dawn-geometry') {
      bgStart = '#17120C';
      bgEnd = '#2D2215';
      accent = '#E0BC6D';
    } else if (styleHint === 'sapphire-rings') {
      bgStart = '#06111F';
      bgEnd = '#102744';
      accent = '#C9A24B';
    } else if (styleHint === 'andalusian-dome') {
      bgStart = '#120E0B';
      bgEnd = '#261C15';
      accent = '#E0A48A';
    } else if (styleHint === 'kufic-lattice') {
      bgStart = '#0B0C10';
      bgEnd = '#181B24';
      accent = '#D4AF37';
    } else if (styleHint === 'star-rosette') {
      bgStart = '#071419';
      bgEnd = '#102A33';
      accent = '#7DA8E8';
    } else if (styleHint === 'imperial-mashrabiya') {
      bgStart = '#09090B';
      bgEnd = '#1E180E';
      accent = '#E5C97B';
    }
  }

  if (overrideAccent && /^#[0-9a-fA-F]{6}$/.test(overrideAccent)) {
    accent = overrideAccent;
  }
  return { bgStart, bgEnd, accent, textHex };
}

function buildCornerFlourishes(w: number, h: number, stroke: string): string {
  const m = 64;
  const len = 54;
  return `
    <g fill="none" stroke="${stroke}" stroke-opacity="0.5" stroke-width="2" stroke-linecap="round">
      <path d="M ${m} ${m + len} V ${m + 14} Q ${m} ${m} ${m + 14} ${m} H ${m + len}" />
      <path d="M ${w - m} ${m + len} V ${m + 14} Q ${w - m} ${m} ${w - m - 14} ${m} H ${w - m - len}" />
      <path d="M ${m} ${h - m - len} V ${h - m - 14} Q ${m} ${h - m} ${m + 14} ${h - m} H ${m + len}" />
      <path d="M ${w - m} ${h - m - len} V ${h - m - 14} Q ${w - m} ${h - m} ${w - m - 14} ${h - m} H ${w - m - len}" />
      <circle cx="${m + 18}" cy="${m + 18}" r="4" />
      <circle cx="${w - m - 18}" cy="${m + 18}" r="4" />
      <circle cx="${m + 18}" cy="${h - m - 18}" r="4" />
      <circle cx="${w - m - 18}" cy="${h - m - 18}" r="4" />
    </g>`;
}

/**
 * 9 genuinely distinct architectural & geometric Islamic-inspired vector compositions.
 * Each style produces unique geometry paths/polygons rather than mere color swaps.
 */
function buildGeometryGroup(style: VaultWallpaperStyle, cx: number, cy: number, radius: number, accent: string): string {
  const n = (v: number) => Number(v.toFixed(1));

  switch (style) {
    case 'kufic-lattice': {
      const s = radius * 0.68;
      return `
      <g data-geometry="kufic-lattice" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <rect x="${n(-s)}" y="${n(-s)}" width="${n(s * 2)}" height="${n(s * 2)}" stroke-width="4.5" stroke-opacity="0.78" />
        <rect x="${n(-s * 0.78)}" y="${n(-s * 0.78)}" width="${n(s * 1.56)}" height="${n(s * 1.56)}" stroke-width="2" stroke-opacity="0.48" />
        <rect x="${n(-s * 0.56)}" y="${n(-s * 0.56)}" width="${n(s * 1.12)}" height="${n(s * 1.12)}" stroke-width="3.2" stroke-opacity="0.68" />
        <rect x="${n(-s * 0.34)}" y="${n(-s * 0.34)}" width="${n(s * 0.68)}" height="${n(s * 0.68)}" stroke-width="2.2" stroke-opacity="0.82" />
        <path d="M ${n(-s)} 0 H ${n(-s * 0.56)} M ${n(s * 0.56)} 0 H ${n(s)} M 0 ${n(-s)} V ${n(-s * 0.56)} M 0 ${n(s * 0.56)} V ${n(s)}" stroke-width="4.5" stroke-opacity="0.8" />
        <path d="M ${n(-s * 0.78)} ${n(-s * 0.34)} H ${n(-s * 0.56)} M ${n(s * 0.56)} ${n(s * 0.34)} H ${n(s * 0.78)} M ${n(-s * 0.34)} ${n(-s * 0.78)} V ${n(-s * 0.56)} M ${n(s * 0.34)} ${n(s * 0.56)} V ${n(s * 0.78)}" stroke-width="3" stroke-opacity="0.62" />
        <rect x="${n(-s * 0.14)}" y="${n(-s * 0.14)}" width="${n(s * 0.28)}" height="${n(s * 0.28)}" fill="${accent}" fill-opacity="0.22" stroke-width="2.4" />
      </g>`;
    }

    case 'royal-arch': {
      const aw = radius * 0.84;
      const ah = radius * 1.12;
      return `
      <g data-geometry="royal-arch" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <path d="M ${n(-aw)} ${n(ah * 0.66)} V ${n(-ah * 0.1)} Q ${n(-aw)} ${n(-ah * 0.68)} 0 ${n(-ah * 0.94)} Q ${n(aw)} ${n(-ah * 0.68)} ${n(aw)} ${n(-ah * 0.1)} V ${n(ah * 0.66)} Z" stroke-width="4" stroke-opacity="0.8" />
        <path d="M ${n(-aw * 0.82)} ${n(ah * 0.56)} V ${n(-ah * 0.08)} Q ${n(-aw * 0.82)} ${n(-ah * 0.54)} 0 ${n(-ah * 0.74)} Q ${n(aw * 0.82)} ${n(-ah * 0.54)} ${n(aw * 0.82)} ${n(-ah * 0.08)} V ${n(ah * 0.56)} Z" stroke-width="2" stroke-opacity="0.48" />
        <path d="M ${n(-aw * 1.06)} ${n(ah * 0.66)} H ${n(aw * 1.06)} M ${n(-aw * 0.98)} ${n(ah * 0.73)} H ${n(aw * 0.98)}" stroke-width="3" stroke-opacity="0.65" />
        <line x1="${n(-aw * 0.91)}" y1="${n(-ah * 0.05)}" x2="${n(-aw * 0.91)}" y2="${n(ah * 0.66)}" stroke-width="2" stroke-opacity="0.42" />
        <line x1="${n(aw * 0.91)}" y1="${n(-ah * 0.05)}" x2="${n(aw * 0.91)}" y2="${n(ah * 0.66)}" stroke-width="2" stroke-opacity="0.42" />
        <circle cy="${n(-ah * 0.22)}" r="${n(radius * 0.34)}" stroke-width="2.2" stroke-opacity="0.64" />
        <path d="M 0 ${n(-ah * 0.52)} L ${n(radius * 0.1)} ${n(-ah * 0.42)} L 0 ${n(-ah * 0.32)} L ${n(-radius * 0.1)} ${n(-ah * 0.42)} Z" fill="${accent}" fill-opacity="0.26" stroke-width="1.8" />
        <circle cy="${n(-ah * 0.22)}" r="${n(radius * 0.12)}" fill="${accent}" fill-opacity="0.18" stroke-width="2" />
      </g>`;
    }

    case 'andalusian-dome': {
      const rx = radius * 0.92;
      const ribs = [-0.72, -0.46, -0.2, 0.2, 0.46, 0.72]
        .map(
          (k) =>
            `<path d="M 0 ${n(-radius * 0.88)} Q ${n(rx * k * 1.45)} ${n(-radius * 0.2)} ${n(rx * k * 0.9)} ${n(radius * 0.62)}" stroke-width="2" stroke-opacity="0.5" />`,
        )
        .join('');
      return `
      <g data-geometry="andalusian-dome" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <path d="M ${n(-rx)} ${n(radius * 0.62)} Q ${n(-rx * 0.95)} ${n(-radius * 0.55)} 0 ${n(-radius * 0.88)} Q ${n(rx * 0.95)} ${n(-radius * 0.55)} ${n(rx)} ${n(radius * 0.62)} Z" stroke-width="3.6" stroke-opacity="0.78" />
        <ellipse cy="${n(radius * 0.62)}" rx="${n(rx)}" ry="${n(radius * 0.14)}" stroke-width="2.5" stroke-opacity="0.6" />
        ${ribs}
        <circle cy="${n(-radius * 0.24)}" r="${n(radius * 0.2)}" fill="${accent}" fill-opacity="0.16" stroke-width="2.4" />
        <polygon points="0,${n(-radius * 0.98)} ${n(radius * 0.08)},${n(-radius * 0.88)} 0,${n(-radius * 0.78)} ${n(-radius * 0.08)},${n(-radius * 0.88)}" fill="${accent}" fill-opacity="0.34" stroke-width="1.6" />
      </g>`;
    }

    case 'emerald-star': {
      const pts: string[] = [];
      const spikes = 12;
      for (let i = 0; i < spikes * 2; i += 1) {
        const ang = (i * Math.PI) / spikes - Math.PI / 2;
        const r = i % 2 === 0 ? radius * 0.92 : radius * 0.52;
        pts.push(`${n(r * Math.cos(ang))},${n(r * Math.sin(ang))}`);
      }
      const innerHex: string[] = [];
      for (let i = 0; i < 6; i += 1) {
        const ang = (i * Math.PI) / 3;
        innerHex.push(`${n(radius * 0.36 * Math.cos(ang))},${n(radius * 0.36 * Math.sin(ang))}`);
      }
      return `
      <g data-geometry="emerald-star" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <circle r="${n(radius * 0.98)}" stroke-width="2" stroke-opacity="0.36" />
        <polygon points="${pts.join(' ')}" fill="${accent}" fill-opacity="0.08" stroke-width="3" stroke-opacity="0.82" />
        <polygon points="${innerHex.join(' ')}" stroke-width="2.4" stroke-opacity="0.72" />
        <polygon points="${innerHex.join(' ')}" transform="rotate(30)" stroke-width="2" stroke-opacity="0.48" />
        <circle r="${n(radius * 0.14)}" fill="${accent}" fill-opacity="0.24" stroke-width="2" />
      </g>`;
    }

    case 'dawn-geometry': {
      const arcs = [0.95, 0.76, 0.58, 0.4]
        .map(
          (k, idx) =>
            `<path d="M ${n(-radius * k)} ${n(radius * 0.25)} A ${n(radius * k)} ${n(radius * k)} 0 0 1 ${n(radius * k)} ${n(radius * 0.25)}" stroke-width="${idx === 0 ? 3.2 : 2}" stroke-opacity="${n(0.38 + idx * 0.14)}" />`,
        )
        .join('');
      const rays = [-72, -48, -24, 0, 24, 48, 72]
        .map((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          return `<line x1="${n(radius * 0.24 * Math.cos(rad))}" y1="${n(radius * 0.25 + radius * 0.24 * Math.sin(rad))}" x2="${n(radius * 1.02 * Math.cos(rad))}" y2="${n(radius * 0.25 + radius * 1.02 * Math.sin(rad))}" stroke-width="1.6" stroke-opacity="0.45" />`;
        })
        .join('');
      return `
      <g data-geometry="dawn-geometry" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        ${rays}
        ${arcs}
        <line x1="${n(-radius * 1.06)}" y1="${n(radius * 0.25)}" x2="${n(radius * 1.06)}" y2="${n(radius * 0.25)}" stroke-width="3" stroke-opacity="0.78" />
        <line x1="${n(-radius * 0.74)}" y1="${n(radius * 0.39)}" x2="${n(radius * 0.74)}" y2="${n(radius * 0.39)}" stroke-width="1.8" stroke-opacity="0.44" />
        <line x1="${n(-radius * 0.42)}" y1="${n(radius * 0.52)}" x2="${n(radius * 0.42)}" y2="${n(radius * 0.52)}" stroke-width="1.4" stroke-opacity="0.32" />
        <circle cy="${n(radius * 0.25)}" r="${n(radius * 0.16)}" fill="${accent}" fill-opacity="0.22" stroke-width="2.4" />
      </g>`;
    }

    case 'sapphire-rings': {
      return `
      <g data-geometry="sapphire-rings" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <ellipse rx="${n(radius * 0.98)}" ry="${n(radius * 0.46)}" transform="rotate(-24)" stroke-width="2.6" stroke-opacity="0.72" />
        <ellipse rx="${n(radius * 0.98)}" ry="${n(radius * 0.46)}" transform="rotate(24)" stroke-width="2.6" stroke-opacity="0.72" />
        <ellipse rx="${n(radius * 0.94)}" ry="${n(radius * 0.34)}" transform="rotate(90)" stroke-width="1.8" stroke-dasharray="10 8" stroke-opacity="0.54" />
        <circle r="${n(radius * 0.56)}" stroke-width="2.2" stroke-opacity="0.6" />
        <circle cx="${n(-radius * 0.78)}" cy="${n(-radius * 0.24)}" r="10" fill="${accent}" fill-opacity="0.7" />
        <circle cx="${n(radius * 0.78)}" cy="${n(radius * 0.24)}" r="10" fill="${accent}" fill-opacity="0.7" />
        <circle cy="${n(-radius * 0.56)}" r="8" fill="${accent}" fill-opacity="0.55" />
        <circle cy="${n(radius * 0.56)}" r="8" fill="${accent}" fill-opacity="0.55" />
        <circle r="${n(radius * 0.2)}" fill="${accent}" fill-opacity="0.18" stroke-width="2.6" />
      </g>`;
    }

    case 'imperial-mashrabiya': {
      const cells: string[] = [];
      const step = radius * 0.34;
      for (let gx = -2; gx <= 2; gx += 1) {
        for (let gy = -2; gy <= 2; gy += 1) {
          if (Math.abs(gx) + Math.abs(gy) > 2) continue;
          const x = gx * step;
          const y = gy * step;
          const d = step * 0.42;
          cells.push(
            `<polygon points="${n(x)},${n(y - d)} ${n(x + d)},${n(y)} ${n(x)},${n(y + d)} ${n(x - d)},${n(y)}" stroke-width="2" stroke-opacity="0.64" fill="${(gx + gy) % 2 === 0 ? accent : 'none'}" fill-opacity="0.09" />`,
          );
        }
      }
      const frame = radius * 0.96;
      return `
      <g data-geometry="imperial-mashrabiya" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <polygon points="0,${n(-frame)} ${n(frame)},0 0,${n(frame)} ${n(-frame)},0" stroke-width="3.4" stroke-opacity="0.78" />
        <polygon points="0,${n(-frame * 0.88)} ${n(frame * 0.88)},0 0,${n(frame * 0.88)} ${n(-frame * 0.88)},0" stroke-width="1.5" stroke-opacity="0.4" />
        ${cells.join('')}
        <circle r="${n(step * 0.26)}" fill="${accent}" fill-opacity="0.28" stroke-width="2" />
      </g>`;
    }

    case 'arabesque-medallion': {
      const petals = Array.from({ length: 12 })
        .map((_, i) => {
          const deg = i * 30;
          return `<path d="M 0 ${n(-radius * 0.28)} C ${n(radius * 0.22)} ${n(-radius * 0.48)}, ${n(radius * 0.22)} ${n(-radius * 0.8)}, 0 ${n(-radius * 0.92)} C ${n(-radius * 0.22)} ${n(-radius * 0.8)}, ${n(-radius * 0.22)} ${n(-radius * 0.48)}, 0 ${n(-radius * 0.28)} Z" transform="rotate(${deg})" stroke-width="2" stroke-opacity="0.66" fill="${i % 2 === 0 ? accent : 'none'}" fill-opacity="0.09" />`;
        })
        .join('');
      return `
      <g data-geometry="arabesque-medallion" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <circle r="${n(radius * 0.98)}" stroke-width="2.2" stroke-opacity="0.42" stroke-dasharray="8 8" />
        ${petals}
        <circle r="${n(radius * 0.34)}" stroke-width="2.6" stroke-opacity="0.78" />
        <circle r="${n(radius * 0.16)}" fill="${accent}" fill-opacity="0.24" stroke-width="2" />
      </g>`;
    }

    case 'star-rosette': {
      const outerPts: string[] = [];
      for (let i = 0; i < 16; i += 1) {
        const ang = (i * Math.PI) / 8 - Math.PI / 2;
        const r = i % 2 === 0 ? radius * 0.92 : radius * 0.62;
        outerPts.push(`${n(r * Math.cos(ang))},${n(r * Math.sin(ang))}`);
      }
      const sq = radius * 0.56;
      return `
      <g data-geometry="star-rosette" transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <circle r="${n(radius * 1.02)}" stroke-width="1.8" stroke-opacity="0.34" />
        <polygon points="${outerPts.join(' ')}" stroke-width="2.8" stroke-opacity="0.78" />
        <rect x="${n(-sq)}" y="${n(-sq)}" width="${n(sq * 2)}" height="${n(sq * 2)}" stroke-width="2.2" stroke-opacity="0.58" />
        <rect x="${n(-sq)}" y="${n(-sq)}" width="${n(sq * 2)}" height="${n(sq * 2)}" transform="rotate(45)" stroke-width="2.2" stroke-opacity="0.58" />
        <circle r="${n(radius * 0.28)}" stroke-width="2.5" stroke-opacity="0.82" />
        <circle r="${n(radius * 0.12)}" fill="${accent}" fill-opacity="0.26" stroke-width="1.8" />
      </g>`;
    }
  }
}

export function generateVaultArtworkSvg(params: {
  titleAr: string;
  subtitleAr?: string;
  wallpaperStyle?: VaultWallpaperStyle;
  paletteId?: string;
  accentHex?: string;
  orientation?: 'mobile' | 'desktop' | 'square';
  includeName?: boolean;
  customName?: string;
}): string {
  const orientation = params.orientation ?? 'mobile';
  const w = orientation === 'mobile' ? 1080 : orientation === 'desktop' ? 1920 : 1200;
  const h = orientation === 'mobile' ? 1920 : orientation === 'desktop' ? 1080 : 1200;
  const cx = w / 2;
  const cy = orientation === 'mobile' ? h * 0.42 : orientation === 'desktop' ? h * 0.44 : h * 0.43;
  const radius = orientation === 'mobile' ? 300 : orientation === 'desktop' ? 245 : 275;
  const style = params.wallpaperStyle ?? 'royal-arch';
  const palette = resolvePalette(params.paletteId, style, params.accentHex);

  const titleLines = wrapArabicWords(params.titleAr, orientation === 'mobile' ? 32 : 44);
  const safeSubtitle = xmlEscape(params.subtitleAr || 'HIFZ by AMIR · خزانة الكنوز');
  const safeName =
    params.includeName && params.customName?.trim()
      ? xmlEscape(params.customName.trim().slice(0, 48))
      : '';

  const titleBaseY = cy + radius + (orientation === 'desktop' ? 92 : 118);
  const titleFontSize = orientation === 'mobile' ? 46 : 42;
  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="${cx}" y="${Math.round(titleBaseY + idx * (titleFontSize + 12))}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="${titleFontSize}" font-weight="700">${xmlEscape(line)}</text>`,
    )
    .join('');

  const afterTitleY = titleBaseY + titleLines.length * (titleFontSize + 12) + 8;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" direction="rtl">
  <defs>
    <radialGradient id="vaultBg" cx="50%" cy="42%" r="74%">
      <stop offset="0%" stop-color="${palette.bgEnd}" />
      <stop offset="100%" stop-color="${palette.bgStart}" />
    </radialGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FBF0CB" />
      <stop offset="50%" stop-color="${palette.accent}" />
      <stop offset="100%" stop-color="#8C6720" />
    </linearGradient>
    <pattern id="meshPattern" width="60" height="60" patternUnits="userSpaceOnUse">
      <path d="M 30 0 L 60 30 L 30 60 L 0 30 Z" fill="none" stroke="${palette.accent}" stroke-opacity="0.06" stroke-width="1" />
    </pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#vaultBg)" />
  <rect width="${w}" height="${h}" fill="url(#meshPattern)" />
  <rect x="44" y="44" width="${w - 88}" height="${h - 88}" rx="34" fill="none" stroke="url(#goldGrad)" stroke-opacity="0.34" stroke-width="2.5" />
  <rect x="64" y="64" width="${w - 128}" height="${h - 128}" rx="26" fill="none" stroke="url(#goldGrad)" stroke-opacity="0.16" stroke-width="1.2" />
  ${buildCornerFlourishes(w, h, palette.accent)}
  ${buildGeometryGroup(style, cx, cy, radius, palette.accent)}
  ${titleSvg}
  ${
    safeName
      ? `<text x="${cx}" y="${Math.round(afterTitleY + 12)}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="${orientation === 'mobile' ? 34 : 30}" font-weight="600">${safeName}</text>`
      : ''
  }
  <text x="${cx}" y="${Math.round(afterTitleY + (safeName ? 66 : 16))}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="${orientation === 'mobile' ? 24 : 22}" opacity="0.86">${safeSubtitle}</text>
</svg>`;
}

/**
 * Generates a lossless, dynamic-height verified dhikr card SVG.
 * Zero words, diacritics, or source/grade details are ever dropped or truncated.
 */
export function generateVerifiedDhikrCardSvg(params: {
  titleAr: string;
  dhikrTextAr: string;
  sourceRefAr: string;
  gradeAr?: string;
  meaningAr?: string;
  paletteId?: string;
}): string {
  const palette = resolvePalette(params.paletteId, 'royal-arch');
  const titleLines = wrapArabicWords(params.titleAr, 34);
  const dhikrLines = wrapArabicWords(params.dhikrTextAr, 42);
  const meaningLines = params.meaningAr ? wrapArabicWords(params.meaningAr, 58) : [];
  const sourceLines = wrapArabicWords(`المصدر: ${params.sourceRefAr}`, 56);
  const gradeLines = params.gradeAr ? wrapArabicWords(`الدرجة: ${params.gradeAr}`, 58) : [];

  const w = 1200;
  let y = 160;
  const headerY = y;
  y += 78;

  const titleStartY = y;
  const titleLineH = 54;
  y += titleLines.length * titleLineH + 22;

  const topDividerY = y;
  y += 76;

  const dhikrStartY = y;
  const dhikrLineH = 66;
  y += dhikrLines.length * dhikrLineH + 28;

  const bottomDividerY = y;
  y += 56;

  const meaningStartY = y;
  const meaningLineH = 38;
  if (meaningLines.length > 0) {
    y += meaningLines.length * meaningLineH + 28;
  }

  const sourceStartY = y;
  const sourceLineH = 34;
  y += sourceLines.length * sourceLineH + 14;

  const gradeStartY = y;
  const gradeLineH = 30;
  if (gradeLines.length > 0) {
    y += gradeLines.length * gradeLineH + 12;
  }

  const h = Math.max(1200, y + 110);

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="600" y="${titleStartY + idx * titleLineH}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="40" font-weight="700">${xmlEscape(line)}</text>`,
    )
    .join('');

  const textSvg = dhikrLines
    .map(
      (line, idx) =>
        `<text x="600" y="${dhikrStartY + idx * dhikrLineH}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="36" font-weight="700">${xmlEscape(line)}</text>`,
    )
    .join('');

  const meaningSvg = meaningLines
    .map(
      (line, idx) =>
        `<text x="600" y="${meaningStartY + idx * meaningLineH}" text-anchor="middle" fill="#D8CFB9" font-family="${SVG_ARABIC_FONT_STACK}" font-size="22">${xmlEscape(line)}</text>`,
    )
    .join('');

  const sourceSvg = sourceLines
    .map(
      (line, idx) =>
        `<text x="600" y="${sourceStartY + idx * sourceLineH}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="22" font-weight="600">${xmlEscape(line)}</text>`,
    )
    .join('');

  const gradeSvg = gradeLines
    .map(
      (line, idx) =>
        `<text x="600" y="${gradeStartY + idx * gradeLineH}" text-anchor="middle" fill="#C4B9A2" font-family="${SVG_ARABIC_FONT_STACK}" font-size="20">${xmlEscape(line)}</text>`,
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" direction="rtl">
  <defs>
    <radialGradient id="dBg" cx="50%" cy="38%" r="72%">
      <stop offset="0%" stop-color="${palette.bgEnd}" />
      <stop offset="100%" stop-color="${palette.bgStart}" />
    </radialGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FBF0CB" />
      <stop offset="50%" stop-color="${palette.accent}" />
      <stop offset="100%" stop-color="#8C6720" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#dBg)" />
  <rect x="42" y="42" width="${w - 84}" height="${h - 84}" rx="34" fill="none" stroke="url(#goldGrad)" stroke-width="3" stroke-opacity="0.65" />
  <rect x="64" y="64" width="${w - 128}" height="${h - 128}" rx="26" fill="none" stroke="url(#goldGrad)" stroke-width="1.2" stroke-opacity="0.32" />
  ${buildCornerFlourishes(w, h, palette.accent)}
  <text x="600" y="${headerY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="24" font-weight="600">بطاقة ذكر موثّقة · HIFZ by AMIR</text>
  ${titleSvg}
  <line x1="300" y1="${topDividerY}" x2="900" y2="${topDividerY}" stroke="url(#goldGrad)" stroke-opacity="0.55" stroke-width="2" />
  ${textSvg}
  <line x1="320" y1="${bottomDividerY}" x2="880" y2="${bottomDividerY}" stroke="url(#goldGrad)" stroke-opacity="0.4" stroke-width="1.5" />
  ${meaningSvg}
  ${sourceSvg}
  ${gradeSvg}
</svg>`;
}

/**
 * Generates a lossless, dynamic-height Seerah study card SVG.
 * Every word of summary, key lesson, and sources is preserved verbatim.
 */
export function generateSeerahStudyCardSvg(params: {
  titleAr: string;
  periodLabelAr: string;
  summaryAr: string;
  keyLessonAr: string;
  sourcesAr: string;
  paletteId?: string;
}): string {
  const palette = resolvePalette(params.paletteId, 'emerald-star');
  const titleLines = wrapArabicWords(params.titleAr, 30);
  const sumLines = wrapArabicWords(params.summaryAr, 50);
  const lesLines = wrapArabicWords(params.keyLessonAr, 50);
  const sourceLines = wrapArabicWords(`المصادر: ${params.sourcesAr}`, 56);

  const w = 1200;
  let y = 140;
  const headerY = y;
  y += 82;

  const titleStartY = y;
  const titleLineH = 58;
  y += titleLines.length * titleLineH + 20;

  const topDividerY = y;
  y += 62;

  const sumHeadingY = y;
  y += 58;

  const sumStartY = y;
  const sumLineH = 48;
  y += sumLines.length * sumLineH + 26;

  const midDividerY = y;
  y += 54;

  const lesHeadingY = y;
  y += 56;

  const lesStartY = y;
  const lesLineH = 44;
  y += lesLines.length * lesLineH + 34;

  const sourceStartY = y;
  const sourceLineH = 34;
  y += sourceLines.length * sourceLineH + 24;

  const footerY = y + 18;
  const h = Math.max(1060, footerY + 95);

  const titleSvg = titleLines
    .map(
      (l, i) =>
        `<text x="600" y="${titleStartY + i * titleLineH}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="44" font-weight="700">${xmlEscape(l)}</text>`,
    )
    .join('');
  const sumSvg = sumLines
    .map(
      (l, i) =>
        `<text x="600" y="${sumStartY + i * sumLineH}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="29">${xmlEscape(l)}</text>`,
    )
    .join('');
  const lesSvg = lesLines
    .map(
      (l, i) =>
        `<text x="600" y="${lesStartY + i * lesLineH}" text-anchor="middle" fill="#E3DAC5" font-family="${SVG_ARABIC_FONT_STACK}" font-size="26">${xmlEscape(l)}</text>`,
    )
    .join('');
  const sourceSvg = sourceLines
    .map(
      (l, i) =>
        `<text x="600" y="${sourceStartY + i * sourceLineH}" text-anchor="middle" fill="#C4B9A2" font-family="${SVG_ARABIC_FONT_STACK}" font-size="20">${xmlEscape(l)}</text>`,
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" direction="rtl">
  <defs>
    <radialGradient id="sBg" cx="50%" cy="35%" r="72%">
      <stop offset="0%" stop-color="${palette.bgEnd}" />
      <stop offset="100%" stop-color="${palette.bgStart}" />
    </radialGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FBF0CB" />
      <stop offset="50%" stop-color="${palette.accent}" />
      <stop offset="100%" stop-color="#8C6720" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sBg)" />
  <rect x="40" y="40" width="${w - 80}" height="${h - 80}" rx="30" fill="none" stroke="url(#goldGrad)" stroke-width="3" stroke-opacity="0.6" />
  ${buildCornerFlourishes(w, h, palette.accent)}
  <text x="600" y="${headerY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="23" font-weight="600">بطاقة سيرة نبوية موثقة · ${xmlEscape(params.periodLabelAr)}</text>
  ${titleSvg}
  <line x1="300" y1="${topDividerY}" x2="900" y2="${topDividerY}" stroke="url(#goldGrad)" stroke-opacity="0.45" stroke-width="2" />
  <text x="600" y="${sumHeadingY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="24" font-weight="600">ملخص الدرس</text>
  ${sumSvg}
  <line x1="360" y1="${midDividerY}" x2="840" y2="${midDividerY}" stroke="url(#goldGrad)" stroke-opacity="0.35" stroke-width="1.5" />
  <text x="600" y="${lesHeadingY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="24" font-weight="600">فائدة تربوية مستفادة</text>
  ${lesSvg}
  ${sourceSvg}
  <text x="600" y="${footerY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="18" opacity="0.86">HIFZ by AMIR · خزانة الكنوز التعليمية</text>
</svg>`;
}

/**
 * Downloadable & previewable study pathway card SVG for the 7 `media_link` items.
 */
export function generateCuratedPathwayCardSvg(params: {
  guide: CuratedPathwayGuide;
  paletteId?: string;
}): string {
  const palette = resolvePalette(params.paletteId, 'sapphire-rings');
  const titleLines = wrapArabicWords(params.guide.headingAr, 34);
  const summaryLines = wrapArabicWords(params.guide.summaryAr, 52);
  const noteLines = wrapArabicWords(params.guide.honestyNoteAr, 60);

  const stepBlocks: string[] = [];
  const w = 1200;
  let y = 148;
  const badgeY = y;
  y += 74;

  const titleStartY = y;
  y += titleLines.length * 56 + 18;

  const dividerY = y;
  y += 58;

  const summaryStartY = y;
  y += summaryLines.length * 42 + 34;

  const stepsStartHeadingY = y;
  y += 52;

  params.guide.stepsAr.forEach((step, idx) => {
    const sLines = wrapArabicWords(step, 48);
    const boxTop = y;
    const boxH = Math.max(76, sLines.length * 38 + 30);
    stepBlocks.push(`
      <rect x="120" y="${boxTop}" width="960" height="${boxH}" rx="18" fill="${palette.accent}" fill-opacity="0.08" stroke="${palette.accent}" stroke-opacity="0.35" stroke-width="1.5" />
      <circle cx="1028" cy="${boxTop + boxH / 2}" r="22" fill="${palette.accent}" fill-opacity="0.24" stroke="${palette.accent}" stroke-width="1.6" />
      <text x="1028" y="${boxTop + boxH / 2 + 7}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="22" font-weight="700">${(idx + 1).toLocaleString('ar-EG')}</text>
      ${sLines
        .map(
          (l, li) =>
            `<text x="980" y="${boxTop + 42 + li * 36}" text-anchor="end" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="24">${xmlEscape(l)}</text>`,
        )
        .join('')}
    `);
    y += boxH + 18;
  });

  y += 24;
  const noteStartY = y;
  y += noteLines.length * 30 + 28;
  const footerY = y;
  const h = Math.max(1060, footerY + 90);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" direction="rtl">
  <defs>
    <radialGradient id="pBg" cx="50%" cy="35%" r="72%">
      <stop offset="0%" stop-color="${palette.bgEnd}" />
      <stop offset="100%" stop-color="${palette.bgStart}" />
    </radialGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FBF0CB" />
      <stop offset="50%" stop-color="${palette.accent}" />
      <stop offset="100%" stop-color="#8C6720" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pBg)" />
  <rect x="40" y="40" width="${w - 80}" height="${h - 80}" rx="30" fill="none" stroke="url(#goldGrad)" stroke-width="3" stroke-opacity="0.6" />
  ${buildCornerFlourishes(w, h, palette.accent)}
  <text x="600" y="${badgeY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="22" font-weight="600">${xmlEscape(params.guide.badgeAr)}</text>
  ${titleLines
    .map(
      (l, i) =>
        `<text x="600" y="${titleStartY + i * 56}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="42" font-weight="700">${xmlEscape(l)}</text>`,
    )
    .join('')}
  <line x1="300" y1="${dividerY}" x2="900" y2="${dividerY}" stroke="url(#goldGrad)" stroke-opacity="0.45" stroke-width="2" />
  ${summaryLines
    .map(
      (l, i) =>
        `<text x="600" y="${summaryStartY + i * 42}" text-anchor="middle" fill="#DED5C0" font-family="${SVG_ARABIC_FONT_STACK}" font-size="26">${xmlEscape(l)}</text>`,
    )
    .join('')}
  <text x="600" y="${stepsStartHeadingY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="25" font-weight="700">خطة الاستفادة العملية</text>
  ${stepBlocks.join('')}
  ${noteLines
    .map(
      (l, i) =>
        `<text x="600" y="${noteStartY + i * 30}" text-anchor="middle" fill="#BDB39D" font-family="${SVG_ARABIC_FONT_STACK}" font-size="19">${xmlEscape(l)}</text>`,
    )
    .join('')}
  <text x="600" y="${footerY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="18" opacity="0.88">HIFZ by AMIR · المسار الداخلي: ${xmlEscape(params.guide.route)}</text>
</svg>`;
}

/**
 * Downloadable & previewable bibliographic reference card SVG for `library_reference` items.
 */
export function generateLibraryReferenceCardSvg(params: {
  titleAr: string;
  authorAr: string;
  editionNoteAr: string;
  sourceNameAr: string;
  licenseNoteAr: string;
  officialUrl: string;
  paletteId?: string;
}): string {
  const palette = resolvePalette(params.paletteId, 'royal-arch');
  const titleLines = wrapArabicWords(params.titleAr, 34);
  const authorLines = wrapArabicWords(`المؤلف / الجهة: ${params.authorAr}`, 52);
  const editionLines = wrapArabicWords(`الوصف: ${params.editionNoteAr}`, 52);
  const sourceLines = wrapArabicWords(`المصدر المعتمد: ${params.sourceNameAr}`, 54);
  const licenseLines = wrapArabicWords(`الترخيص والنسبة: ${params.licenseNoteAr}`, 54);

  const w = 1200;
  let y = 152;
  const headerY = y;
  y += 78;
  const titleStartY = y;
  y += titleLines.length * 56 + 22;
  const divY = y;
  y += 66;
  const authorStartY = y;
  y += authorLines.length * 40 + 22;
  const editionStartY = y;
  y += editionLines.length * 40 + 22;
  const sourceStartY = y;
  y += sourceLines.length * 38 + 20;
  const licenseStartY = y;
  y += licenseLines.length * 36 + 34;
  const urlY = y;
  y += 58;
  const footerY = y;
  const h = Math.max(1060, footerY + 90);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" direction="rtl">
  <defs>
    <radialGradient id="lBg" cx="50%" cy="35%" r="72%">
      <stop offset="0%" stop-color="${palette.bgEnd}" />
      <stop offset="100%" stop-color="${palette.bgStart}" />
    </radialGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FBF0CB" />
      <stop offset="50%" stop-color="${palette.accent}" />
      <stop offset="100%" stop-color="#8C6720" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#lBg)" />
  <rect x="40" y="40" width="${w - 80}" height="${h - 80}" rx="30" fill="none" stroke="url(#goldGrad)" stroke-width="3" stroke-opacity="0.6" />
  ${buildCornerFlourishes(w, h, palette.accent)}
  <text x="600" y="${headerY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="23" font-weight="600">بطاقة مرجعية موثقة · المكتبة الإسلامية</text>
  ${titleLines
    .map(
      (l, i) =>
        `<text x="600" y="${titleStartY + i * 56}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="42" font-weight="700">${xmlEscape(l)}</text>`,
    )
    .join('')}
  <line x1="300" y1="${divY}" x2="900" y2="${divY}" stroke="url(#goldGrad)" stroke-opacity="0.45" stroke-width="2" />
  ${authorLines
    .map(
      (l, i) =>
        `<text x="600" y="${authorStartY + i * 40}" text-anchor="middle" fill="#EAE0C8" font-family="${SVG_ARABIC_FONT_STACK}" font-size="26">${xmlEscape(l)}</text>`,
    )
    .join('')}
  ${editionLines
    .map(
      (l, i) =>
        `<text x="600" y="${editionStartY + i * 40}" text-anchor="middle" fill="#D5CCB6" font-family="${SVG_ARABIC_FONT_STACK}" font-size="24">${xmlEscape(l)}</text>`,
    )
    .join('')}
  ${sourceLines
    .map(
      (l, i) =>
        `<text x="600" y="${sourceStartY + i * 38}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="23" font-weight="600">${xmlEscape(l)}</text>`,
    )
    .join('')}
  ${licenseLines
    .map(
      (l, i) =>
        `<text x="600" y="${licenseStartY + i * 36}" text-anchor="middle" fill="#C4B9A2" font-family="${SVG_ARABIC_FONT_STACK}" font-size="20">${xmlEscape(l)}</text>`,
    )
    .join('')}
  <text x="600" y="${urlY}" text-anchor="middle" fill="#9FC1F2" font-family="monospace, system-ui" font-size="20">${xmlEscape(params.officialUrl)}</text>
  <text x="600" y="${footerY}" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="18" opacity="0.86">HIFZ by AMIR · بطاقة مرجعية (لا تعيد رفع نصوص محمية)</text>
</svg>`;
}

export function generateCustomVaultCertificateSvg(params: {
  recipientName: string;
  titleAr: string;
  milestoneCount: number;
  issuedDateIso: string;
  paletteId?: string;
  headingAr?: string;
}): string {
  const palette = resolvePalette(params.paletteId, 'royal-arch');
  const safeName = xmlEscape((params.recipientName.trim() || 'مستخدم HIFZ by AMIR').slice(0, 56));
  const safeTitle = xmlEscape((params.titleAr.trim() || 'المثابر').slice(0, 44));
  const headingLines = wrapArabicWords(params.headingAr || 'شهادة تقدير معنوية للاستمرار', 36);
  const dateLabel = xmlEscape(new Date(params.issuedDateIso).toLocaleDateString('ar-EG'));

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1060" viewBox="0 0 1600 1060" direction="rtl">
  <defs>
    <linearGradient id="cBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palette.bgStart}" />
      <stop offset="100%" stop-color="${palette.bgEnd}" />
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FBF0CB" />
      <stop offset="50%" stop-color="${palette.accent}" />
      <stop offset="100%" stop-color="#8C6720" />
    </linearGradient>
  </defs>
  <rect width="1600" height="1060" fill="url(#cBg)" />
  <rect x="44" y="44" width="1512" height="972" rx="28" fill="none" stroke="url(#goldGrad)" stroke-width="4" />
  <rect x="68" y="68" width="1464" height="924" rx="20" fill="none" stroke="url(#goldGrad)" stroke-opacity="0.45" stroke-width="1.5" />
  ${buildCornerFlourishes(1600, 1060, palette.accent)}
  <text x="800" y="185" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="30" font-weight="600">HIFZ TREASURE VAULT · خزانة الكنوز</text>
  ${headingLines
    .slice(0, 2)
    .map(
      (line, idx) =>
        `<text x="800" y="${275 + idx * 60}" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="52" font-weight="700">${xmlEscape(line)}</text>`,
    )
    .join('')}
  <text x="800" y="395" text-anchor="middle" fill="#CFC6B2" font-family="${SVG_ARABIC_FONT_STACK}" font-size="28">تُمنح تقديرًا للمواظبة الشخصية الهادئة إلى</text>
  <text x="800" y="500" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="62" font-weight="700">${safeName}</text>
  <line x1="420" y1="538" x2="1180" y2="538" stroke="url(#goldGrad)" stroke-opacity="0.55" stroke-width="2" />
  <text x="800" y="630" text-anchor="middle" fill="${palette.textHex}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="32">لوصوله إلى محطة ${params.milestoneCount.toLocaleString('ar-EG')} تسبيحة ضمن أهدافه الشخصية</text>
  <text x="800" y="710" text-anchor="middle" fill="${palette.accent}" font-family="${SVG_ARABIC_FONT_STACK}" font-size="34" font-weight="600">اللقب التحفيزي: ${safeTitle}</text>
  <text x="800" y="838" text-anchor="middle" fill="#B5AC98" font-family="${SVG_ARABIC_FONT_STACK}" font-size="22">تاريخ الإصدار: ${dateLabel}</text>
  <text x="800" y="908" text-anchor="middle" fill="#908876" font-family="${SVG_ARABIC_FONT_STACK}" font-size="20">ملاحظة: بطاقة تقدير شخصية تحفيزية فقط وليست تقييمًا دينيًا أو شهادةً شرعية رسمية.</text>
</svg>`;
}

/**
 * Real sourced content resolvers backed directly by verified project data modules.
 * Zero invented religious text or fake books.
 */
export function resolveVerifiedDhikrPayload(refId?: string) {
  if (!refId) return null;
  return VERIFIED_ADHKAR_ADDITIONS.find((a) => a.id === refId) ?? null;
}

export function resolveSeerahLessonPayload(refId?: string) {
  if (!refId) return null;
  return SEERAH_LESSONS.find((l) => l.id === refId) ?? null;
}

export function resolveLibraryBookPayload(refId?: string) {
  if (!refId) return null;
  return ISLAMIC_LIBRARY_CATALOG.find((b) => b.id === refId) ?? null;
}
