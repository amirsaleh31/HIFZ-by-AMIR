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

export const CUSTOM_PALETTE_PRESETS: ReadonlyArray<{
  id: string;
  labelAr: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  textHex: string;
}> = [
  { id: 'royal-gold', labelAr: 'الأسود والذهب الملكي', bgStart: '#09090B', bgEnd: '#1A150B', accent: '#D4AF37', textHex: '#F7EED4' },
  { id: 'emerald-heritage', labelAr: 'الزمرد التراثي', bgStart: '#051510', bgEnd: '#0E2E25', accent: '#5CC4A0', textHex: '#EAF7F2' },
  { id: 'sapphire-calm', labelAr: 'الأزرق الليلي', bgStart: '#061120', bgEnd: '#12294A', accent: '#C9A24B', textHex: '#EEF3FA' },
  { id: 'rose-obsidian', labelAr: 'السبج والذهب الوردي', bgStart: '#140E11', bgEnd: '#2A1B20', accent: '#E0A48A', textHex: '#F9EEE9' },
];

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

// ---- XML / SVG Safe Escaping & Rich Original Artwork Generators ----

function xmlEscape(input: string): string {
  return String(input)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function wrapArabicLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === 0) lines.push('');
  return lines;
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

function buildGeometryGroup(style: VaultWallpaperStyle, cx: number, cy: number, radius: number, accent: string): string {
  if (style === 'kufic-lattice') {
    const s = radius * 0.65;
    return `
      <g transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <rect x="${-s}" y="${-s}" width="${s * 2}" height="${s * 2}" stroke-width="4" stroke-opacity="0.7" />
        <rect x="${-s * 0.78}" y="${-s * 0.78}" width="${s * 1.56}" height="${s * 1.56}" stroke-width="2" stroke-opacity="0.45" />
        <rect x="${-s * 0.56}" y="${-s * 0.56}" width="${s * 1.12}" height="${s * 1.12}" stroke-width="3" stroke-opacity="0.65" />
        <rect x="${-s * 0.34}" y="${-s * 0.34}" width="${s * 0.68}" height="${s * 0.68}" stroke-width="2" stroke-opacity="0.8" />
        <path d="M ${-s} 0 H ${-s * 0.56} M ${s * 0.56} 0 H ${s} M 0 ${-s} V ${-s * 0.56} M 0 ${s * 0.56} V ${s}" stroke-width="4" stroke-opacity="0.75" />
        <path d="M ${-s * 0.78} ${-s * 0.78} L ${-s * 0.34} ${-s * 0.34} M ${s * 0.78} ${-s * 0.78} L ${s * 0.34} ${-s * 0.34} M ${-s * 0.78} ${s * 0.78} L ${-s * 0.34} ${s * 0.34} M ${s * 0.78} ${s * 0.78} L ${s * 0.34} ${s * 0.34}" stroke-width="2" stroke-opacity="0.45" />
        <circle r="${s * 0.16}" fill="${accent}" fill-opacity="0.18" stroke-width="2" />
      </g>`;
  }

  if (style === 'star-rosette' || style === 'arabesque-medallion') {
    const sq = radius * 0.68;
    const angles = [0, 30, 60, 90, 120, 150];
    const petals = angles
      .map(
        (deg) =>
          `<rect x="${-sq * 0.78}" y="${-sq * 0.78}" width="${sq * 1.56}" height="${sq * 1.56}" transform="rotate(${deg})" stroke-opacity="0.32" stroke-width="2" />`,
      )
      .join('');
    return `
      <g transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <circle r="${radius}" stroke-opacity="0.22" stroke-width="2" />
        <circle r="${radius * 0.88}" stroke-opacity="0.4" stroke-width="1.5" stroke-dasharray="10 8" />
        ${petals}
        <circle r="${radius * 0.42}" stroke-opacity="0.7" stroke-width="3" />
        <circle r="${radius * 0.22}" fill="${accent}" fill-opacity="0.12" stroke-opacity="0.85" stroke-width="2" />
      </g>`;
  }

  if (style === 'andalusian-dome' || style === 'royal-arch') {
    const aw = radius * 0.84;
    const ah = radius * 1.15;
    return `
      <g transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
        <path d="M ${-aw} ${ah * 0.65} V ${-ah * 0.1} Q ${-aw} ${-ah * 0.68} 0 ${-ah * 0.92} Q ${aw} ${-ah * 0.68} ${aw} ${-ah * 0.1} V ${ah * 0.65} Z" stroke-width="3.5" stroke-opacity="0.72" />
        <path d="M ${-aw * 0.84} ${ah * 0.56} V ${-ah * 0.08} Q ${-aw * 0.84} ${-ah * 0.55} 0 ${-ah * 0.74} Q ${aw * 0.84} ${-ah * 0.55} ${aw * 0.84} ${-ah * 0.08} V ${ah * 0.56} Z" stroke-width="1.8" stroke-opacity="0.42" />
        <circle cy="${-ah * 0.18}" r="${radius * 0.36}" stroke-width="2" stroke-opacity="0.55" />
        <rect x="${-radius * 0.24}" y="${-ah * 0.18 - radius * 0.24}" width="${radius * 0.48}" height="${radius * 0.48}" stroke-opacity="0.5" stroke-width="1.8" />
        <rect x="${-radius * 0.24}" y="${-ah * 0.18 - radius * 0.24}" width="${radius * 0.48}" height="${radius * 0.48}" transform="rotate(45 0 ${-ah * 0.18})" stroke-opacity="0.5" stroke-width="1.8" />
      </g>`;
  }

  // Default 8-point geometric star / mashrabiya / sapphire rings
  const sq = radius * 0.66;
  return `
    <g transform="translate(${cx},${cy})" fill="none" stroke="url(#goldGrad)">
      <circle r="${radius * 1.05}" stroke-opacity="0.18" stroke-width="1.5" />
      <circle r="${radius * 0.92}" stroke-opacity="0.48" stroke-width="2.5" />
      <circle r="${radius * 0.78}" stroke-opacity="0.28" stroke-width="1.5" stroke-dasharray="6 10" />
      <rect x="${-sq}" y="${-sq}" width="${sq * 2}" height="${sq * 2}" stroke-opacity="0.55" stroke-width="2.5" />
      <rect x="${-sq}" y="${-sq}" width="${sq * 2}" height="${sq * 2}" transform="rotate(45)" stroke-opacity="0.55" stroke-width="2.5" />
      <circle r="${radius * 0.42}" stroke-opacity="0.7" stroke-width="2.5" />
      <circle r="${radius * 0.18}" fill="${accent}" fill-opacity="0.14" stroke-opacity="0.88" stroke-width="2" />
    </g>`;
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
  const cy = orientation === 'mobile' ? h * 0.42 : orientation === 'desktop' ? h * 0.45 : h * 0.44;
  const radius = orientation === 'mobile' ? 300 : orientation === 'desktop' ? 250 : 280;
  const style = params.wallpaperStyle ?? 'royal-arch';
  const palette = resolvePalette(params.paletteId, style, params.accentHex);

  const safeTitle = xmlEscape(params.titleAr.slice(0, 48));
  const safeSubtitle = xmlEscape((params.subtitleAr || 'HIFZ by AMIR · خزانة الكنوز').slice(0, 64));
  const safeName =
    params.includeName && params.customName?.trim()
      ? xmlEscape(params.customName.trim().slice(0, 42))
      : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" direction="rtl">
  <defs>
    <radialGradient id="vaultBg" cx="50%" cy="42%" r="72%">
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
  ${buildGeometryGroup(style, cx, cy, radius, palette.accent)}
  <text x="${cx}" y="${cy + radius + 120}" text-anchor="middle" fill="${palette.textHex}" font-family="system-ui, -apple-system, sans-serif" font-size="${orientation === 'mobile' ? 46 : 42}" font-weight="700">${safeTitle}</text>
  ${
    safeName
      ? `<text x="${cx}" y="${cy + radius + 180}" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, -apple-system, sans-serif" font-size="${orientation === 'mobile' ? 34 : 30}" font-weight="600">${safeName}</text>`
      : ''
  }
  <text x="${cx}" y="${cy + radius + (safeName ? 235 : 182)}" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, -apple-system, sans-serif" font-size="${orientation === 'mobile' ? 24 : 22}" opacity="0.82">${safeSubtitle}</text>
</svg>`;
}

export function generateVerifiedDhikrCardSvg(params: {
  titleAr: string;
  dhikrTextAr: string;
  sourceRefAr: string;
  gradeAr?: string;
  meaningAr?: string;
  paletteId?: string;
}): string {
  const palette = resolvePalette(params.paletteId, 'royal-arch');
  const lines = wrapArabicLines(params.dhikrTextAr, 42, 7);
  const textSvg = lines
    .map(
      (line, idx) =>
        `<text x="600" y="${430 + idx * 64}" text-anchor="middle" fill="${palette.textHex}" font-family="system-ui, -apple-system, sans-serif" font-size="38" font-weight="700">${xmlEscape(line)}</text>`,
    )
    .join('');

  const meaningLines = params.meaningAr ? wrapArabicLines(params.meaningAr, 60, 2) : [];
  const meaningSvg = meaningLines
    .map(
      (line, idx) =>
        `<text x="600" y="${935 + idx * 34}" text-anchor="middle" fill="#D5CCB8" font-family="system-ui, -apple-system, sans-serif" font-size="22">${xmlEscape(line)}</text>`,
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200" direction="rtl">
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
  <rect width="1200" height="1200" fill="url(#dBg)" />
  <rect x="42" y="42" width="1116" height="1116" rx="34" fill="none" stroke="url(#goldGrad)" stroke-width="3" stroke-opacity="0.65" />
  <rect x="64" y="64" width="1072" height="1072" rx="26" fill="none" stroke="url(#goldGrad)" stroke-width="1.2" stroke-opacity="0.32" />
  <text x="600" y="165" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="24" font-weight="600">بطاقة ذكر موثّقة · HIFZ by AMIR</text>
  <text x="600" y="245" text-anchor="middle" fill="${palette.textHex}" font-family="system-ui, sans-serif" font-size="40" font-weight="700">${xmlEscape(params.titleAr)}</text>
  <line x1="340" y1="295" x2="860" y2="295" stroke="url(#goldGrad)" stroke-opacity="0.55" stroke-width="2" />
  ${textSvg}
  <line x1="340" y1="880" x2="860" y2="880" stroke="url(#goldGrad)" stroke-opacity="0.4" stroke-width="1.5" />
  ${meaningSvg}
  <text x="600" y="1038" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="22" font-weight="600">المصدر: ${xmlEscape(params.sourceRefAr.slice(0, 72))}</text>
  ${params.gradeAr ? `<text x="600" y="1078" text-anchor="middle" fill="#BFB59F" font-family="system-ui, sans-serif" font-size="19">الدرجة: ${xmlEscape(params.gradeAr.slice(0, 60))}</text>` : ''}
</svg>`;
}

export function generateSeerahStudyCardSvg(params: {
  titleAr: string;
  periodLabelAr: string;
  summaryAr: string;
  keyLessonAr: string;
  sourcesAr: string;
  paletteId?: string;
}): string {
  const palette = resolvePalette(params.paletteId, 'emerald-star');
  const sumLines = wrapArabicLines(params.summaryAr, 56, 4);
  const lesLines = wrapArabicLines(params.keyLessonAr, 56, 3);
  const sumSvg = sumLines
    .map((l, i) => `<text x="600" y="${410 + i * 48}" text-anchor="middle" fill="${palette.textHex}" font-family="system-ui, sans-serif" font-size="30">${xmlEscape(l)}</text>`)
    .join('');
  const lesSvg = lesLines
    .map((l, i) => `<text x="600" y="${695 + i * 44}" text-anchor="middle" fill="#E3DAC5" font-family="system-ui, sans-serif" font-size="26">${xmlEscape(l)}</text>`)
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1060" viewBox="0 0 1200 1060" direction="rtl">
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
  <rect width="1200" height="1060" fill="url(#sBg)" />
  <rect x="40" y="40" width="1120" height="980" rx="30" fill="none" stroke="url(#goldGrad)" stroke-width="3" stroke-opacity="0.6" />
  <text x="600" y="140" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="23" font-weight="600">بطاقة سيرة نبوية موثقة · ${xmlEscape(params.periodLabelAr)}</text>
  <text x="600" y="235" text-anchor="middle" fill="${palette.textHex}" font-family="system-ui, sans-serif" font-size="46" font-weight="700">${xmlEscape(params.titleAr)}</text>
  <line x1="320" y1="285" x2="880" y2="285" stroke="url(#goldGrad)" stroke-opacity="0.45" stroke-width="2" />
  <text x="600" y="345" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="24" font-weight="600">ملخص الدرس</text>
  ${sumSvg}
  <line x1="380" y1="600" x2="820" y2="600" stroke="url(#goldGrad)" stroke-opacity="0.35" stroke-width="1.5" />
  <text x="600" y="645" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="24" font-weight="600">فائدة تربوية مستفادة</text>
  ${lesSvg}
  <text x="600" y="920" text-anchor="middle" fill="#BDB39D" font-family="system-ui, sans-serif" font-size="20">المصادر: ${xmlEscape(params.sourcesAr.slice(0, 76))}</text>
  <text x="600" y="962" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="18" opacity="0.82">HIFZ by AMIR · خزانة الكنوز التعليمية</text>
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
  const safeName = xmlEscape((params.recipientName.trim() || 'مستخدم HIFZ by AMIR').slice(0, 48));
  const safeTitle = xmlEscape((params.titleAr.trim() || 'المثابر').slice(0, 40));
  const safeHeading = xmlEscape((params.headingAr || 'شهادة تقدير معنوية للاستمرار').slice(0, 48));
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
  <text x="800" y="185" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="30" font-weight="600">HIFZ TREASURE VAULT · خزانة الكنوز</text>
  <text x="800" y="290" text-anchor="middle" fill="${palette.textHex}" font-family="system-ui, sans-serif" font-size="56" font-weight="700">${safeHeading}</text>
  <text x="800" y="385" text-anchor="middle" fill="#CFC6B2" font-family="system-ui, sans-serif" font-size="28">تُمنح تقديرًا للمواظبة الشخصية الهادئة إلى</text>
  <text x="800" y="495" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="64" font-weight="700">${safeName}</text>
  <line x1="420" y1="530" x2="1180" y2="530" stroke="url(#goldGrad)" stroke-opacity="0.55" stroke-width="2" />
  <text x="800" y="625" text-anchor="middle" fill="${palette.textHex}" font-family="system-ui, sans-serif" font-size="32">لوصوله إلى محطة ${params.milestoneCount.toLocaleString('ar-EG')} تسبيحة ضمن أهدافه الشخصية</text>
  <text x="800" y="705" text-anchor="middle" fill="${palette.accent}" font-family="system-ui, sans-serif" font-size="34" font-weight="600">اللقب التحفيزي: ${safeTitle}</text>
  <text x="800" y="835" text-anchor="middle" fill="#B5AC98" font-family="system-ui, sans-serif" font-size="22">تاريخ الإصدار: ${dateLabel}</text>
  <text x="800" y="905" text-anchor="middle" fill="#908876" font-family="system-ui, sans-serif" font-size="20">ملاحظة: بطاقة تقدير شخصية تحفيزية فقط وليست تقييمًا دينيًا أو شهادةً شرعية رسمية.</text>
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
