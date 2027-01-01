import { useEffect, useMemo, useState } from 'react';
import type {
  TasbihCounterSize,
  TasbihGoldGlowLevel,
  TasbihVisualMode,
} from '../../lib/dhikr-tasbih-engine';
import {
  CUSTOM_PALETTE_PRESETS,
  type VaultEquipSlot,
  type VaultEquippedLoadout,
} from '../../lib/treasure-vault-assets';

export interface TasbihVisualModeMeta {
  id: TasbihVisualMode;
  labelAr: string;
  shortDescAr: string;
  badgeAr: string;
}

export const TASBIH_VISUAL_MODES: readonly TasbihVisualModeMeta[] = [
  {
    id: 'royal-circular',
    labelAr: 'المسبحة الملكية الدائرية',
    shortDescAr: 'حبات ذهبية موزعة حول دائرة فاخرة تضيء تدريجيًا مع كل تسبيحة.',
    badgeAr: 'الافتراضي',
  },
  {
    id: 'royal-3d-beads',
    labelAr: 'المسبحة ثلاثية الأبعاد',
    shortDescAr: 'محاكاة CSS/SVG ثلاثية الأبعاد خفيفة لحبات الذهب والأسود الملكي دون إبطاء الهاتف.',
    badgeAr: 'اختياري',
  },
  {
    id: 'royal-watch',
    labelAr: 'عداد الساعة الملكية',
    shortDescAr: 'ميناء فاخر هادئ بحلقة إنجاز ومؤشر ذهبي دون عقارب مشتتة.',
    badgeAr: 'هادئ',
  },
];

export const COUNTER_SIZE_LABELS_AR: Record<TasbihCounterSize, string> = {
  compact: 'صغير',
  standard: 'متوسط',
  large: 'كبير',
};

export const GOLD_GLOW_LABELS_AR: Record<TasbihGoldGlowLevel, string> = {
  subtle: 'هادئ',
  balanced: 'متوازن',
  radiant: 'مضيء',
};

/**
 * Compact live visual preview for every equipable collectible slot inside
 * TreasurePreviewModal, MysteryTreasureBoxes reveal, and cabinet cards.
 */
export function CollectibleMiniPreview({
  slot,
  value,
  accentHex = '#D4AF37',
}: {
  slot: VaultEquipSlot;
  value: string;
  accentHex?: string;
}) {
  if (slot === 'theme') {
    const themeMap: Record<string, { from: string; to: string; accent: string; label: string }> = {
      'royal-gold': { from: '#1C160C', to: '#09090B', accent: '#D4AF37', label: 'الذهب الملكي' },
      'emerald-night': { from: '#0B241D', to: '#050F0C', accent: '#5CC4A0', label: 'الزمرد الليلي' },
      'ivory-dawn': { from: '#FBF6EA', to: '#E6D8B8', accent: '#9B7420', label: 'فجر العاج' },
      'sapphire-calm': { from: '#0B1B34', to: '#060E1C', accent: '#7DA8E8', label: 'الياقوتي المطمئن' },
      'obsidian-rose': { from: '#25171C', to: '#110B0E', accent: '#E0A48A', label: 'السبج والذهب الوردي' },
    };
    const t = themeMap[value] ?? themeMap['royal-gold'];
    return (
      <div
        className="mx-auto flex h-28 w-full max-w-xs items-center justify-between rounded-2xl border px-5"
        style={{
          background: `linear-gradient(135deg, ${t.from}, ${t.to})`,
          borderColor: `${t.accent}88`,
        }}
      >
        <div className="space-y-1 text-right">
          <span className="block text-[10px] font-semibold" style={{ color: t.accent }}>
            معاينة الثيم
          </span>
          <span
            className="block font-editorial text-lg font-bold"
            style={{ color: value === 'ivory-dawn' ? '#1A160E' : '#F8F2E2' }}
          >
            {t.label}
          </span>
        </div>
        <span
          className="h-12 w-12 rounded-full border-2"
          style={{ borderColor: t.accent, background: `${t.accent}24` }}
        />
      </div>
    );
  }

  if (slot === 'counter_shape') {
    const shapeCls =
      value === 'octagonal-medallion'
        ? 'rounded-2xl'
        : value === 'mihrab-arch'
          ? 'rounded-t-[999px] rounded-b-xl'
          : value === 'scalloped-rosette'
            ? 'rounded-[28px]'
            : 'rounded-full';
    const clipStyle: React.CSSProperties | undefined =
      value === 'octagonal-medallion'
        ? { clipPath: 'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)' }
        : undefined;
    return (
      <div className="mx-auto flex h-28 w-full max-w-xs items-center justify-center rounded-2xl border border-[#D4AF37]/25 bg-[#0A0A0D]">
        <div
          className={`flex h-20 w-20 items-center justify-center border-2 bg-gradient-to-b from-[#201A10] to-[#0B0A08] font-editorial text-xl font-bold text-[#FBF2DA] ${shapeCls}`}
          style={{ borderColor: accentHex, ...clipStyle }}
        >
          ٣٣
        </div>
      </div>
    );
  }

  if (slot === 'counter_frame') {
    return (
      <div className="mx-auto flex h-28 w-full max-w-xs items-center justify-center rounded-2xl border border-[#D4AF37]/25 bg-[#0A0A0D]">
        <svg viewBox="0 0 120 120" className="h-24 w-24" aria-hidden="true">
          <circle cx="60" cy="60" r="42" fill="#14110B" stroke={accentHex} strokeWidth="2" opacity="0.85" />
          {value === 'double-filigree' && (
            <circle cx="60" cy="60" r="52" fill="none" stroke={accentHex} strokeWidth="1.6" strokeDasharray="5 5" opacity="0.9" />
          )}
          {value === 'royal-bezel' && (
            <>
              <circle cx="60" cy="60" r="52" fill="none" stroke={accentHex} strokeWidth="2.5" opacity="0.45" />
              <circle cx="60" cy="60" r="47" fill="none" stroke="#F4D98D" strokeWidth="1" opacity="0.85" />
            </>
          )}
          {value === 'star-crown' &&
            Array.from({ length: 8 }).map((_, idx) => {
              const ang = (idx * Math.PI) / 4;
              return (
                <circle
                  key={idx}
                  cx={60 + 52 * Math.cos(ang)}
                  cy={60 + 52 * Math.sin(ang)}
                  r="3.2"
                  fill="#F4D98D"
                />
              );
            })}
          <text x="60" y="66" textAnchor="middle" fill="#FBF2DA" fontSize="18" fontWeight="700">
            ٣٣
          </text>
        </svg>
      </div>
    );
  }

  if (slot === 'tap_effect') {
    const ringCls =
      value === 'gold-ripple'
        ? 'ring-8 ring-[#D4AF37]/40'
        : value === 'halo-shimmer'
          ? 'ring-4 ring-[#F4D98D]/75 shadow-[0_0_26px_rgba(244,217,141,0.55)]'
          : 'ring-4 ring-[#D4AF37]/30';
    return (
      <div className="mx-auto flex h-28 w-full max-w-xs items-center justify-center rounded-2xl border border-[#D4AF37]/25 bg-[#0A0A0D]">
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-full border border-[#D4AF37]/80 bg-[#1B160D] text-xs font-bold text-[#FBF2DA] ${ringCls}`}
        >
          نبض
        </div>
      </div>
    );
  }

  if (slot === 'cabinet_cover') {
    const coverStyle =
      value === 'velvet-night'
        ? 'from-[#23141E] to-[#0B090C] border-[#E0A48A]/55'
        : value === 'emerald-archive'
          ? 'from-[#0D2A22] to-[#06100D] border-[#5CC4A0]/55'
          : 'from-[#1D180E] to-[#09090B] border-[#D4AF37]/55';
    return (
      <div className={`mx-auto flex h-24 w-full max-w-xs items-center justify-between rounded-2xl border bg-gradient-to-l px-5 text-white ${coverStyle}`}>
        <div className="text-right">
          <p className="text-[10px] text-[#E5C97B]">غلاف الخزانة</p>
          <p className="font-editorial text-lg font-bold">كنوزي الشخصية</p>
        </div>
        <span className="font-mono text-xs text-[#E5C97B]">VAULT</span>
      </div>
    );
  }

  if (slot === 'card_style') {
    const preset =
      CUSTOM_PALETTE_PRESETS.find((p) => p.requiredCardStyle === value) ??
      CUSTOM_PALETTE_PRESETS[0];
    return (
      <div
        className="mx-auto flex h-24 w-full max-w-xs items-center justify-between rounded-2xl border px-5"
        style={{
          background: `linear-gradient(135deg, ${preset.bgStart}, ${preset.bgEnd})`,
          borderColor: `${preset.accent}88`,
        }}
      >
        <div className="text-right">
          <p className="text-[10px]" style={{ color: preset.accent }}>
            لوحة بطاقات وشهادات
          </p>
          <p className="font-editorial text-base font-bold" style={{ color: preset.textHex }}>
            {preset.labelAr}
          </p>
        </div>
        <span className="h-8 w-8 rounded-lg border" style={{ backgroundColor: preset.accent, borderColor: preset.textHex }} />
      </div>
    );
  }

  if (slot === 'milestone_style') {
    return (
      <div className="mx-auto flex h-24 w-full max-w-xs items-center justify-center gap-3 rounded-2xl border border-[#D4AF37]/25 bg-[#0F0D09] px-4">
        {value === 'royal-seals' ? (
          [33, 100, 300].map((num) => (
            <span
              key={num}
              className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#D4AF37] bg-[#1D170C] font-editorial text-sm font-bold text-[#F4D98D]"
            >
              {num}
            </span>
          ))
        ) : (
          <div className="flex w-full flex-col gap-2 text-right text-[11px] text-[#E5DFCF]">
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37]" /> محطة ٣٣ تسبيحة</div>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#5CC4A0]" /> محطة ١٠٠ تسبيحة</div>
          </div>
        )}
      </div>
    );
  }

  if (slot === 'profile_frame') {
    const cls =
      value === 'emerald-seal'
        ? 'border-[#5CC4A0] ring-2 ring-[#5CC4A0]/35'
        : 'border-[#D4AF37] ring-2 ring-[#D4AF37]/35';
    return (
      <div className="mx-auto flex h-24 w-full max-w-xs items-center justify-center rounded-2xl border border-[#D4AF37]/25 bg-[#0F0D09] px-4">
        <div className={`rounded-xl border-2 px-5 py-2 text-center text-white ${cls}`}>
          <p className="font-editorial text-base font-bold">اسمك الشخصي</p>
          <p className="text-[10px] text-[#E5C97B]">اللقب التحفيزي</p>
        </div>
      </div>
    );
  }

  if (slot === 'journey_bg') {
    return (
      <div
        className="mx-auto flex h-24 w-full max-w-xs items-center justify-center rounded-2xl border border-[#D4AF37]/25 text-xs font-semibold text-[#F4D98D]"
        style={
          value === 'subtle-mashrabiya'
            ? {
                backgroundColor: '#0D0C0A',
                backgroundImage:
                  'repeating-linear-gradient(45deg, rgba(212,175,55,0.12) 0px, rgba(212,175,55,0.12) 1px, transparent 1px, transparent 18px), repeating-linear-gradient(-45deg, rgba(212,175,55,0.12) 0px, rgba(212,175,55,0.12) 1px, transparent 1px, transparent 18px)',
              }
            : {
                background: 'radial-gradient(circle at 50% 0%, rgba(212,175,55,0.28), #0C0B09 70%)',
              }
        }
      >
        {value === 'subtle-mashrabiya' ? 'نقش مشربية خافت' : 'إضاءة محرابية ناعمة'}
      </div>
    );
  }

  // Title preview
  return (
    <div className="mx-auto flex h-20 w-full max-w-xs items-center justify-center rounded-2xl border border-[#D4AF37]/35 bg-[#16130C] px-4">
      <p className="font-editorial text-xl font-bold text-[#F4D98D]">{value}</p>
    </div>
  );
}

interface RoyalTasbihStageProps {
  visualMode: TasbihVisualMode;
  phraseTextAr: string;
  phraseCategoryAr: string;
  todayItemCount: number;
  lifetimeItemCount: number;
  todayTotal: number;
  dailyGoal: number;
  goalsEnabled: boolean;
  dailyPct: number;
  tapPulse: boolean;
  accentHex: string;
  equipped: VaultEquippedLoadout;
  reduceMotion: boolean;
  counterSize: TasbihCounterSize;
  goldGlowLevel: TasbihGoldGlowLevel;
  onTap: () => void;
}

const TOTAL_BEADS = 33;

function getGlowStyle(level: TasbihGoldGlowLevel, pulsing: boolean): {
  haloOpacity: number;
  dropShadow: string;
} {
  if (level === 'subtle') {
    return {
      haloOpacity: pulsing ? 0.25 : 0.08,
      dropShadow: pulsing ? '0 0 28px rgba(212,175,55,0.2)' : '0 14px 36px rgba(0,0,0,0.34)',
    };
  }
  if (level === 'radiant') {
    return {
      haloOpacity: pulsing ? 0.55 : 0.26,
      dropShadow: pulsing ? '0 0 58px rgba(244,217,141,0.48)' : '0 18px 50px rgba(212,175,55,0.26)',
    };
  }
  return {
    haloOpacity: pulsing ? 0.4 : 0.16,
    dropShadow: pulsing ? '0 0 42px rgba(212,175,55,0.34)' : '0 16px 42px rgba(212,175,55,0.18)',
  };
}

function getStageMaxWidth(size: TasbihCounterSize): string {
  if (size === 'compact') return 'max-w-[272px] sm:max-w-[290px]';
  if (size === 'large') return 'max-w-[348px] sm:max-w-[388px]';
  return 'max-w-[312px] sm:max-w-[340px]';
}

function getNumberSizeClass(size: TasbihCounterSize): string {
  if (size === 'compact') return 'text-5xl sm:text-[54px]';
  if (size === 'large') return 'text-7xl sm:text-[82px]';
  return 'text-6xl sm:text-[70px]';
}

function getCounterShapeClass(shape: string): string {
  if (shape === 'octagonal-medallion') return 'rounded-[36px]';
  if (shape === 'mihrab-arch') return 'rounded-t-[999px] rounded-b-[28px]';
  if (shape === 'scalloped-rosette') return 'rounded-[46px]';
  return 'rounded-full';
}

function getCounterClipStyle(shape: string): React.CSSProperties | undefined {
  if (shape === 'octagonal-medallion') {
    return { clipPath: 'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)' };
  }
  return undefined;
}

function getTapEffectClass(effect: string, effectivePulse: boolean): string {
  if (!effectivePulse) return 'hover:border-[#F2D583]';
  if (effect === 'gold-ripple') return 'scale-[0.965] ring-8 ring-[#D4AF37]/42';
  if (effect === 'halo-shimmer') return 'scale-[0.975] ring-4 ring-[#F4D98D]/70 shadow-[0_0_46px_rgba(244,217,141,0.45)]';
  return 'scale-[0.97] ring-4 ring-[#D4AF37]/32';
}

function getFrameOverlayClass(frame: string): string {
  if (frame === 'royal-bezel') {
    return 'ring-2 ring-[#D4AF37]/45 shadow-[0_0_32px_rgba(212,175,55,0.22)]';
  }
  if (frame === 'double-filigree') {
    return 'ring-1 ring-dashed ring-[#F3D88B]/55 ring-offset-2 ring-offset-transparent';
  }
  return '';
}

export function RoyalTasbihStage({
  visualMode,
  phraseTextAr,
  phraseCategoryAr,
  todayItemCount,
  lifetimeItemCount,
  todayTotal,
  dailyGoal,
  goalsEnabled,
  dailyPct,
  tapPulse,
  accentHex,
  equipped,
  reduceMotion,
  counterSize,
  goldGlowLevel,
  onTap,
}: RoyalTasbihStageProps) {
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setPageVisible(document.visibilityState === 'visible');
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const allowMotion = !reduceMotion && pageVisible;
  const effectivePulse = allowMotion && tapPulse;
  const glow = getGlowStyle(goldGlowLevel, effectivePulse);
  const stageWidthClass = getStageMaxWidth(counterSize);
  const numberSizeClass = getNumberSizeClass(counterSize);

  const cyclePos = todayItemCount % TOTAL_BEADS;
  const litBeads = todayItemCount > 0 && cyclePos === 0 ? TOTAL_BEADS : cyclePos;
  const activeBeadIndex = todayItemCount > 0 ? (todayItemCount - 1) % TOTAL_BEADS : -1;

  const progressFraction = goalsEnabled
    ? Math.min(1, todayTotal / Math.max(1, dailyGoal))
    : Math.min(1, litBeads / TOTAL_BEADS);

  const targetSummary = goalsEnabled
    ? `الهدف اليومي: ${todayTotal.toLocaleString('ar-EG')} / ${dailyGoal.toLocaleString('ar-EG')} (${dailyPct}%)`
    : `دورة المسبحة: ${litBeads.toLocaleString('ar-EG')} / ${TOTAL_BEADS.toLocaleString('ar-EG')}`;

  const counterShapeClass = getCounterShapeClass(equipped.counter_shape);
  const counterClipStyle = getCounterClipStyle(equipped.counter_shape);
  const tapRingClass = getTapEffectClass(equipped.tap_effect, effectivePulse);
  const frameOverlayClass = getFrameOverlayClass(equipped.counter_frame);

  // ---- Mode 1: ROYAL CIRCULAR TASBIH (Default) ----
  const circularBeads = useMemo(
    () =>
      Array.from({ length: TOTAL_BEADS }).map((_, idx) => {
        const angleRad = (idx / TOTAL_BEADS) * Math.PI * 2 - Math.PI / 2;
        const r = 136;
        return {
          idx,
          x: 160 + r * Math.cos(angleRad),
          y: 160 + r * Math.sin(angleRad),
        };
      }),
    [],
  );

  // ---- Mode 2: 3D ROYAL BEADS (lightweight CSS/SVG 3D simulation) ----
  const strandBeads = useMemo(() => {
    const visibleCount = 11;
    const mid = Math.floor(visibleCount / 2);
    return Array.from({ length: visibleCount }).map((_, i) => {
      const offset = i - mid;
      const beadGlobalIndex = todayItemCount + offset;
      const isLit = beadGlobalIndex <= todayItemCount && beadGlobalIndex > 0;
      const isCurrent = offset === 0;
      const isGold = Math.abs(beadGlobalIndex) % 2 === 0;
      const absOff = Math.abs(offset);
      const xPct = 50 + offset * 8.4;
      const archLift = Math.pow(absOff / mid, 2) * 34;
      const scale = Math.max(0.56, 1.08 - absOff * 0.085);
      const zIndex = 20 - absOff;
      const opacity = Math.max(0.32, 1 - absOff * 0.13);
      return {
        slotKey: `slot_${i}`,
        beadId: beadGlobalIndex,
        xPct,
        archLift,
        scale,
        zIndex,
        opacity,
        isLit,
        isCurrent,
        isGold,
      };
    });
  }, [todayItemCount]);

  if (visualMode === 'royal-watch') {
    const watchRadius = 128;
    const watchCirc = 2 * Math.PI * watchRadius;
    const watchOffset = watchCirc * (1 - progressFraction);
    const markerAngle = progressFraction * Math.PI * 2 - Math.PI / 2;
    const markerX = 160 + watchRadius * Math.cos(markerAngle);
    const markerY = 160 + watchRadius * Math.sin(markerAngle);

    return (
      <div className="mx-auto w-full select-none space-y-3 text-center">
        <div
          className={`relative mx-auto aspect-square w-full ${stageWidthClass}`}
          data-tasbih-mode="royal-watch"
          data-counter-shape={equipped.counter_shape}
          data-counter-frame={equipped.counter_frame}
          data-tap-effect={equipped.tap_effect}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.28),transparent_68%)] blur-xl transition-opacity duration-300"
            style={{ opacity: glow.haloOpacity }}
          />
          {equipped.counter_frame === 'royal-bezel' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0.5 rounded-full border border-[#D4AF37]/40 shadow-[0_0_32px_rgba(212,175,55,0.24)]"
            />
          )}
          <svg
            viewBox="0 0 320 320"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="hifzWatchBezel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F6DC93" />
                <stop offset="48%" stopColor="#B88B28" />
                <stop offset="100%" stopColor="#6D4F12" />
              </linearGradient>
              <radialGradient id="hifzWatchFace" cx="50%" cy="35%" r="70%">
                <stop offset="0%" stopColor="#1E1A12" />
                <stop offset="70%" stopColor="#0E0D0B" />
                <stop offset="100%" stopColor="#060607" />
              </radialGradient>
            </defs>

            {/* Equipped Counter Frame Overlays */}
            {equipped.counter_frame === 'double-filigree' && (
              <circle
                cx="160"
                cy="160"
                r="156"
                fill="none"
                stroke={accentHex}
                strokeWidth="1.4"
                strokeDasharray="6 6"
                opacity="0.72"
              />
            )}
            {equipped.counter_frame === 'star-crown' &&
              Array.from({ length: 8 }).map((_, idx) => {
                const ang = (idx * Math.PI) / 4;
                return (
                  <circle
                    key={idx}
                    cx={160 + 155 * Math.cos(ang)}
                    cy={160 + 155 * Math.sin(ang)}
                    r="3.2"
                    fill={accentHex}
                    opacity="0.92"
                  />
                );
              })}

            {/* Luxury Watch Outer Bezel */}
            <circle cx="160" cy="160" r="150" fill="none" stroke="url(#hifzWatchBezel)" strokeWidth="2.5" opacity="0.85" />
            <circle cx="160" cy="160" r="144" fill="url(#hifzWatchFace)" stroke="#2F281A" strokeWidth="1.5" />

            {/* Fine Horological Index Marks (no sweeping hands) */}
            {Array.from({ length: 60 }).map((_, idx) => {
              const major = idx % 5 === 0;
              const ang = (idx / 60) * Math.PI * 2 - Math.PI / 2;
              const r1 = major ? 132 : 136;
              const r2 = 141;
              return (
                <line
                  key={idx}
                  x1={160 + r1 * Math.cos(ang)}
                  y1={160 + r1 * Math.sin(ang)}
                  x2={160 + r2 * Math.cos(ang)}
                  y2={160 + r2 * Math.sin(ang)}
                  stroke={major ? '#E8CA78' : '#7D6A40'}
                  strokeWidth={major ? 2.2 : 1}
                  strokeLinecap="round"
                  opacity={major ? 0.9 : 0.45}
                />
              );
            })}

            {/* Progress Track & Luminous Ring */}
            <circle cx="160" cy="160" r={watchRadius} fill="none" stroke="#242018" strokeWidth="5.5" />
            <circle
              cx="160"
              cy="160"
              r={watchRadius}
              fill="none"
              stroke={accentHex}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={watchCirc}
              strokeDashoffset={watchOffset}
              transform="rotate(-90 160 160)"
              className={allowMotion ? 'transition-[stroke-dashoffset] duration-200' : ''}
            />

            {/* Single Golden Progress Marker */}
            <circle
              cx={markerX}
              cy={markerY}
              r={effectivePulse ? 7.5 : 6}
              fill="#FBE4A2"
              stroke="#6B4D10"
              strokeWidth="1.8"
            />
          </svg>

          <button
            type="button"
            onClick={onTap}
            style={{ ...counterClipStyle, boxShadow: glow.dropShadow, touchAction: 'manipulation' }}
            aria-label={`عداد الساعة الملكية — إضافة تسبيحة: ${phraseTextAr}`}
            className={`absolute inset-[14%] flex flex-col items-center justify-center border border-[#D4AF37]/40 bg-[#0D0C08]/65 px-4 text-[#FBF2DA] cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#D4AF37]/60 ${
              allowMotion ? 'transition-all duration-150' : ''
            } ${counterShapeClass} ${tapRingClass}`}
          >
            <span className="max-w-[85%] truncate text-[11px] font-medium text-[#E5C97B]">
              {phraseCategoryAr}
            </span>
            <span
              aria-live="polite"
              className={`mt-1 font-editorial font-bold leading-none tabular-nums text-white ${numberSizeClass}`}
            >
              {todayItemCount.toLocaleString('ar-EG')}
            </span>
            <span className="mt-2 text-[11px] text-[#CEC4AE] tabular-nums">
              {targetSummary}
            </span>
            <span className="mt-1 text-[10px] text-[#9E937C] tabular-nums">
              الإجمالي: {lifetimeItemCount.toLocaleString('ar-EG')}
            </span>
          </button>
        </div>
        <p className="text-[11px] text-[#7D7461] dark:text-[#AFA590]">
          اضغط على ميناء الساعة لإضافة تسبيحة
        </p>
      </div>
    );
  }

  if (visualMode === 'royal-3d-beads') {
    return (
      <div
        className="mx-auto w-full max-w-lg select-none space-y-4 text-center"
        data-tasbih-mode="royal-3d-beads"
        data-counter-shape={equipped.counter_shape}
        data-counter-frame={equipped.counter_frame}
        data-tap-effect={equipped.tap_effect}
      >
        <button
          type="button"
          onClick={onTap}
          style={{
            boxShadow: glow.dropShadow,
            perspective: '900px',
            touchAction: 'manipulation',
          }}
          aria-label={`المسبحة ثلاثية الأبعاد — إضافة تسبيحة: ${phraseTextAr}`}
          className={`relative flex min-h-[300px] w-full flex-col items-center justify-between overflow-hidden rounded-3xl border border-[#D4AF37]/50 bg-gradient-to-b from-[#17130C] via-[#0E0C08] to-[#070709] px-4 py-6 text-[#FBF2DA] cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#D4AF37]/60 sm:min-h-[330px] sm:px-6 ${
            allowMotion ? 'transition-all duration-150' : ''
          } ${frameOverlayClass} ${tapRingClass}`}
        >
          {/* Ambient golden reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.34),transparent_70%)] blur-2xl transition-opacity duration-300"
            style={{ opacity: glow.haloOpacity }}
          />

          {/* Star-crown corner gems for 3D mode */}
          {equipped.counter_frame === 'star-crown' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-3 flex items-start justify-between">
              <span className="h-2.5 w-2.5 rotate-45 bg-[#F4D98D] opacity-85" />
              <span className="h-2.5 w-2.5 rotate-45 bg-[#F4D98D] opacity-85" />
            </div>
          )}

          {/* Top counter header shaped with equipped `counter_shape` */}
          <div className="relative z-10 flex flex-col items-center space-y-1">
            <p className="text-[11px] font-medium text-[#E5C97B]">
              {phraseCategoryAr} · المسبحة ثلاثية الأبعاد
            </p>
            <div
              style={{ ...counterClipStyle, borderColor: `${accentHex}88` }}
              className={`mt-1 flex min-w-[116px] items-center justify-center border bg-black/35 px-6 py-2 ${counterShapeClass}`}
            >
              <span
                aria-live="polite"
                className={`font-editorial font-bold leading-none tabular-nums text-white ${numberSizeClass}`}
              >
                {todayItemCount.toLocaleString('ar-EG')}
              </span>
            </div>
          </div>

          {/* 3D Perspective Strand & Sculpted Beads (pure CSS/SVG simulation) */}
          <div
            aria-hidden="true"
            className="relative z-10 my-3 h-32 w-full"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Golden braided cord behind beads */}
            <svg viewBox="0 0 400 110" className="pointer-events-none absolute inset-0 h-full w-full">
              <defs>
                <linearGradient id="hifzCordGold" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6B5016" stopOpacity="0.2" />
                  <stop offset="50%" stopColor="#F0D382" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#6B5016" stopOpacity="0.2" />
                </linearGradient>
              </defs>
              <path
                d="M 10 26 Q 200 100 390 26"
                fill="none"
                stroke="url(#hifzCordGold)"
                strokeWidth="3"
              />
            </svg>

            {/* Individual 3D-shaded beads */}
            {strandBeads.map((bead) => {
              const beadSize = bead.isCurrent ? 58 : 44;
              const bgStyle = bead.isGold
                ? 'radial-gradient(circle at 30% 26%, #FFF1BE 0%, #E7C362 28%, #A97C1B 68%, #473208 100%)'
                : 'radial-gradient(circle at 30% 26%, #59554E 0%, #242220 34%, #0E0D0C 72%, #020203 100%)';
              return (
                <div
                  key={bead.slotKey}
                  className={`pointer-events-none absolute flex items-center justify-center rounded-full ${
                    allowMotion ? 'transition-all duration-200 ease-out' : ''
                  }`}
                  style={{
                    left: `${bead.xPct}%`,
                    bottom: `${20 + bead.archLift}px`,
                    width: `${beadSize}px`,
                    height: `${beadSize}px`,
                    transform: `translate(-50%, ${effectivePulse && bead.isCurrent ? '6px' : '0px'}) scale(${bead.scale})`,
                    zIndex: bead.zIndex,
                    opacity: bead.opacity,
                    background: bgStyle,
                    border: bead.isCurrent
                      ? '1.5px solid #FBE39E'
                      : bead.isGold
                        ? '1px solid rgba(244,217,141,0.5)'
                        : '1px solid rgba(212,175,55,0.28)',
                    boxShadow: bead.isCurrent
                      ? '0 10px 26px rgba(212,175,55,0.45), inset 0 -4px 10px rgba(0,0,0,0.45)'
                      : '0 8px 16px rgba(0,0,0,0.55), inset 0 -3px 8px rgba(0,0,0,0.4)',
                  }}
                >
                  <span
                    className="absolute left-[22%] top-[18%] h-[22%] w-[28%] rounded-full bg-white/50 blur-[1px]"
                  />
                  {bead.isCurrent && (
                    <span className="relative z-10 text-[10px] font-bold text-[#1A1409] tabular-nums">
                      {bead.isGold ? (todayItemCount % TOTAL_BEADS || (todayItemCount > 0 ? TOTAL_BEADS : 0)) : ''}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Target Summary */}
          <div className="relative z-10 space-y-1">
            <p className="text-xs text-[#E3DAC6] tabular-nums">{targetSummary}</p>
            <p className="text-[11px] text-[#A89C83] tabular-nums">
              الإجمالي لهذا الذكر: {lifetimeItemCount.toLocaleString('ar-EG')} · اضغط في أي مكان داخل الإطار للتسبيح
            </p>
          </div>
        </button>

        <p className="text-[11px] text-[#7D7461] dark:text-[#AFA590]">
          محاكاة ثلاثية الأبعاد خفيفة بـ CSS وSVG لتجربة سريعة دون إرهاق البطارية
        </p>
      </div>
    );
  }

  // ---- DEFAULT: ROYAL CIRCULAR TASBIH ----
  const ringRadius = 114;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - progressFraction);

  return (
    <div className="mx-auto w-full select-none space-y-3 text-center">
      <div
        className={`relative mx-auto aspect-square w-full ${stageWidthClass}`}
        data-tasbih-mode="royal-circular"
        data-counter-shape={equipped.counter_shape}
        data-counter-frame={equipped.counter_frame}
        data-tap-effect={equipped.tap_effect}
      >
        {/* Soft Golden Ambient Halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.34),transparent_68%)] blur-2xl transition-opacity duration-300"
          style={{ opacity: glow.haloOpacity }}
        />

        {equipped.counter_frame === 'royal-bezel' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-[#D4AF37]/30 shadow-[0_0_32px_rgba(212,175,55,0.2)]"
          />
        )}

        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 320 320"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="hifzBeadLit" cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFF0B8" />
              <stop offset="40%" stopColor="#E4BF5E" />
              <stop offset="100%" stopColor="#8E6716" />
            </radialGradient>
            <radialGradient id="hifzBeadIdle" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#5C5340" />
              <stop offset="100%" stopColor="#262219" />
            </radialGradient>
          </defs>

          {/* Optional Treasure Vault Frame Overlays */}
          {equipped.counter_frame === 'double-filigree' && (
            <circle
              cx="160"
              cy="160"
              r="149"
              fill="none"
              stroke={accentHex}
              strokeWidth="1.4"
              strokeDasharray="6 6"
              opacity="0.6"
            />
          )}
          {equipped.counter_frame === 'star-crown' &&
            Array.from({ length: 8 }).map((_, idx) => {
              const ang = (idx * Math.PI) / 4;
              return (
                <circle
                  key={idx}
                  cx={160 + 150 * Math.cos(ang)}
                  cy={160 + 150 * Math.sin(ang)}
                  r="3.4"
                  fill={accentHex}
                  opacity="0.9"
                />
              );
            })}

          {/* Inner Progress Ring */}
          <circle
            cx="160"
            cy="160"
            r={ringRadius}
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            className="text-[#E4D6B8] dark:text-[#242018]"
          />
          <circle
            cx="160"
            cy="160"
            r={ringRadius}
            fill="none"
            stroke={accentHex}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={ringCirc}
            strokeDashoffset={ringOffset}
            transform="rotate(-90 160 160)"
            className={allowMotion ? 'transition-[stroke-dashoffset] duration-200' : ''}
          />

          {/* Subtle golden connecting thread behind beads */}
          <circle
            cx="160"
            cy="160"
            r="136"
            fill="none"
            stroke="#C9A24B"
            strokeWidth="1.1"
            opacity="0.32"
          />

          {/* 33 Golden Royal Tasbih Beads around the perimeter */}
          {circularBeads.map(({ idx, x, y }) => {
            const isLit = idx < litBeads;
            const isCurrent = idx === activeBeadIndex;
            const beadR = isCurrent ? 7.2 : isLit ? 5.6 : 4.2;
            return (
              <g key={idx}>
                {isCurrent && (
                  <circle
                    cx={x}
                    cy={y}
                    r={effectivePulse ? 13 : 10.5}
                    fill="#F4D98D"
                    opacity={effectivePulse ? 0.42 : 0.24}
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={beadR}
                  fill={isLit ? 'url(#hifzBeadLit)' : 'url(#hifzBeadIdle)'}
                  stroke={isCurrent ? '#FFF4CD' : isLit ? '#D4AF37' : '#3E372A'}
                  strokeWidth={isCurrent ? 1.2 : 0.6}
                />
              </g>
            );
          })}
        </svg>

        {/* Central Luxury Tap Sanctuary Button */}
        <button
          type="button"
          onClick={onTap}
          style={{ ...counterClipStyle, boxShadow: glow.dropShadow, touchAction: 'manipulation' }}
          aria-label={`المسبحة الملكية الدائرية — إضافة تسبيحة: ${phraseTextAr}`}
          className={`absolute inset-[18.5%] flex flex-col items-center justify-center border-2 border-[#D4AF37]/80 bg-gradient-to-b from-[#1D180F] via-[#110F0A] to-[#08080A] px-3 text-[#FBF2DA] cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#D4AF37]/60 ${
            allowMotion ? 'transition-all duration-150' : ''
          } ${counterShapeClass} ${tapRingClass}`}
        >
          <span className="max-w-[88%] truncate text-[10px] font-medium text-[#E5C97B]">
            {phraseCategoryAr}
          </span>
          <span
            aria-live="polite"
            className={`mt-1 font-editorial font-bold leading-none tabular-nums text-white ${numberSizeClass}`}
          >
            {todayItemCount.toLocaleString('ar-EG')}
          </span>
          <span className="mt-2 max-w-[90%] truncate text-[10px] text-[#D7CEBA] tabular-nums">
            {goalsEnabled ? `${todayTotal.toLocaleString('ar-EG')} / ${dailyGoal.toLocaleString('ar-EG')}` : `الدورة ${litBeads}/${TOTAL_BEADS}`}
          </span>
          <span className="mt-0.5 text-[10px] text-[#9E937C] tabular-nums">
            الإجمالي: {lifetimeItemCount.toLocaleString('ar-EG')}
          </span>
        </button>
      </div>

      <p className="text-[11px] text-[#7D7461] dark:text-[#AFA590]">
        اضغط داخل الدائرة للتسبيح · الحبة النشطة تتقدم مع كل ضغطة ({litBeads} / {TOTAL_BEADS})
      </p>
    </div>
  );
}
