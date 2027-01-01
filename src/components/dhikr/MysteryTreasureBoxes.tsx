import {
  Check,
  ExternalLink,
  FastForward,
  Lock,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  ArrowRight,
  Award,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GIFT_TYPE_LABELS_AR,
  isSafeGiftUrl,
  playSoftTasbihChime,
  type DhikrGiftCatalogItem,
  type DhikrTasbihState,
  type PendingGiftBox,
} from '../../lib/dhikr-tasbih-engine';
import {
  getMysteryBoxMeta,
  getResolvedMysteryBoxes,
  type MysteryBoxAdminConfig,
  type MysteryBoxDesignId,
  type MysteryBoxDesignMeta,
} from '../../lib/mystery-boxes';
import {
  resolveLibraryBookPayload,
  resolveSeerahLessonPayload,
  resolveVerifiedDhikrPayload,
  TREASURE_TIERS,
} from '../../lib/treasure-vault-assets';
import {
  buildPreviewSvgForTreasure,
  getTreasureTypeIcon,
  svgToSafeUri,
} from './TreasureVaultCabinet';
import { CollectibleMiniPreview } from './RoyalTasbihViews';

/**
 * Pure SVG emblem renderer for each of the 5 equal-odds luxury boxes.
 * Exported so the Admin Panel can reuse the exact same visual artwork for live previews.
 */
export function MysteryBoxArtwork({
  box,
  state,
  compact = false,
  effectsEnabled = true,
}: {
  box: MysteryBoxDesignMeta;
  state: 'sealed' | 'selected' | 'opening' | 'open' | 'dimmed';
  compact?: boolean;
  effectsEnabled?: boolean;
}) {
  const gradId = `mb-grad-${box.id}`;
  const lidGradId = `mb-lid-${box.id}`;
  const rimGradId = `mb-rim-${box.id}`;
  const isOpen = state === 'open' || state === 'opening';
  const isSelected = state === 'selected';

  return (
    <div
      className={`relative mx-auto flex items-center justify-center ${
        compact ? 'h-24 w-28' : 'h-32 w-40 sm:h-36 sm:w-44'
      }`}
      style={{ perspective: '760px' }}
    >
      {/* Ambient gold floor shadow */}
      <div
        aria-hidden="true"
        className={`absolute bottom-1.5 h-3.5 w-4/5 rounded-full bg-black/65 blur-sm transition-opacity duration-300 ${
          state === 'dimmed' ? 'opacity-25' : 'opacity-80'
        }`}
      />

      {/* Soft gold light halo behind box when selected or opening */}
      {effectsEnabled && (isSelected || isOpen || box.emblemKind === 'radiance') && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-2 top-2 bottom-4 rounded-full blur-xl transition-opacity duration-500 ${
            isOpen
              ? 'opacity-90'
              : isSelected
                ? 'opacity-70'
                : 'opacity-30'
          }`}
          style={{
            background: `radial-gradient(circle, ${box.secondaryHex}55 0%, ${box.accentHex}20 55%, transparent 78%)`,
          }}
        />
      )}

      {/* Rising light beam when box opens */}
      {effectsEnabled && isOpen && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-12 left-1/2 h-24 w-28 -translate-x-1/2 rounded-t-full blur-md transition-all duration-500"
          style={{
            background: `linear-gradient(to top, ${box.secondaryHex}99, ${box.accentHex}33 55%, transparent)`,
          }}
        />
      )}

      <svg
        viewBox="0 0 180 144"
        className={`relative z-10 h-full w-full overflow-visible transition-transform duration-500 motion-reduce:transition-none ${
          isOpen
            ? 'scale-105'
            : isSelected
              ? '-translate-y-1.5 scale-[1.03]'
              : state === 'dimmed'
                ? 'opacity-45 scale-95'
                : ''
        }`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={box.baseFromHex} />
            <stop offset="100%" stopColor={box.baseToHex} />
          </linearGradient>
          <linearGradient id={lidGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={box.baseFromHex} />
            <stop offset="55%" stopColor={box.baseToHex} />
            <stop offset="100%" stopColor={box.baseFromHex} />
          </linearGradient>
          <linearGradient id={rimGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={box.accentHex} />
            <stop offset="50%" stopColor={box.secondaryHex} />
            <stop offset="100%" stopColor={box.accentHex} />
          </linearGradient>
        </defs>

        {/* Inner golden glow visible when lid opens */}
        {isOpen && (
          <ellipse
            cx="90"
            cy="68"
            rx="54"
            ry="14"
            fill={box.secondaryHex}
            opacity="0.72"
          />
        )}

        {/* Chest Base */}
        <g>
          <rect
            x="24"
            y="64"
            width="132"
            height="60"
            rx="10"
            fill={`url(#${gradId})`}
            stroke={`url(#${rimGradId})`}
            strokeWidth={box.emblemKind === 'frame' ? '3.5' : '2.4'}
          />
          {/* Subtle inner architectural frame */}
          <rect
            x="33"
            y="72"
            width="114"
            height="44"
            rx="6"
            fill="none"
            stroke={box.accentHex}
            strokeOpacity={box.emblemKind === 'frame' ? '0.78' : '0.35'}
            strokeWidth={box.emblemKind === 'frame' ? '1.6' : '1'}
          />

          {/* Vertical decorative gold straps */}
          <rect x="46" y="65" width="7" height="58" fill={`url(#${rimGradId})`} opacity="0.88" />
          <rect x="127" y="65" width="7" height="58" fill={`url(#${rimGradId})`} opacity="0.88" />

          {/* Unique body filigree per box design */}
          {box.emblemKind === 'filigree' && (
            <g stroke={box.secondaryHex} strokeOpacity="0.65" strokeWidth="1" fill="none">
              <path d="M58 84 L90 76 L122 84 L122 104 L90 112 L58 104 Z" />
              <circle cx="90" cy="94" r="10" />
            </g>
          )}
          {box.emblemKind === 'crescent' && (
            <g opacity="0.7">
              <circle cx="64" cy="96" r="1.4" fill={box.secondaryHex} />
              <circle cx="116" cy="96" r="1.4" fill={box.secondaryHex} />
              <path d="M58 112 Q90 100 122 112" stroke={box.accentHex} strokeOpacity="0.5" fill="none" strokeWidth="1" />
            </g>
          )}
          {box.emblemKind === 'frame' && (
            <g fill={box.secondaryHex} opacity="0.85">
              <rect x="31" y="70" width="5" height="5" rx="1" />
              <rect x="144" y="70" width="5" height="5" rx="1" />
              <rect x="31" y="113" width="5" height="5" rx="1" />
              <rect x="144" y="113" width="5" height="5" rx="1" />
            </g>
          )}
          {box.emblemKind === 'radiance' && (
            <g stroke={box.secondaryHex} strokeOpacity="0.5" strokeWidth="1">
              <line x1="60" y1="94" x2="72" y2="94" />
              <line x1="108" y1="94" x2="120" y2="94" />
              <polygon points="90,77 95,84 90,91 85,84" fill={box.secondaryHex} fillOpacity="0.35" stroke={box.secondaryHex} />
            </g>
          )}
          {box.emblemKind === 'crown' && (
            <g stroke={box.accentHex} strokeOpacity="0.45" strokeWidth="1" fill="none">
              <path d="M62 106 L90 92 L118 106" />
              <circle cx="90" cy="108" r="2" fill={box.secondaryHex} />
            </g>
          )}
        </g>

        {/* Chest Lid (smooth compositor transform when opening) */}
        <g
          style={{
            transformOrigin: '90px 64px',
            transform:
              state === 'open'
                ? 'translateY(-16px) rotate(-14deg)'
                : state === 'opening'
                  ? 'translateY(-6px)'
                  : 'translateY(0)',
            transition: 'transform 460ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <path
            d="M22 64 Q22 34 52 34 L128 34 Q158 34 158 64 Z"
            fill={`url(#${lidGradId})`}
            stroke={`url(#${rimGradId})`}
            strokeWidth="2.4"
          />
          <rect x="46" y="36" width="7" height="28" fill={`url(#${rimGradId})`} opacity="0.88" />
          <rect x="127" y="36" width="7" height="28" fill={`url(#${rimGradId})`} opacity="0.88" />
          <line x1="25" y1="54" x2="155" y2="54" stroke={box.lidAccentHex} strokeOpacity="0.55" strokeWidth="1.5" />

          {/* Small Crown emblem strictly for Royal Gold Box */}
          {box.emblemKind === 'crown' && (
            <path
              d="M74 34 L77 20 L85 27 L90 16 L95 27 L103 20 L106 34 Z"
              fill={`url(#${rimGradId})`}
              stroke={box.baseToHex}
              strokeWidth="1"
            />
          )}

          {/* Small geometric medallion for other boxes */}
          {box.emblemKind === 'filigree' && (
            <polygon
              points="90,19 98,27 90,35 82,27"
              fill={`url(#${rimGradId})`}
              stroke={box.baseToHex}
              strokeWidth="1"
            />
          )}
          {box.emblemKind === 'crescent' && (
            <path
              d="M92 17 A10 10 0 1 0 92 35 A7.5 7.5 0 1 1 92 17 Z"
              fill={box.secondaryHex}
              opacity="0.92"
            />
          )}
          {box.emblemKind === 'frame' && (
            <rect
              x="81"
              y="20"
              width="18"
              height="14"
              rx="3"
              fill={box.baseToHex}
              stroke={`url(#${rimGradId})`}
              strokeWidth="2.2"
            />
          )}
          {box.emblemKind === 'radiance' && (
            <g>
              <circle cx="90" cy="26" r="8" fill={box.secondaryHex} opacity="0.28" />
              <polygon
                points="90,15 93,23 101,26 93,29 90,37 87,29 79,26 87,23"
                fill={box.secondaryHex}
              />
            </g>
          )}
        </g>

        {/* Center Lock Clasp (sealed vs unlocked) */}
        <g transform="translate(90 66)">
          <rect
            x="-12"
            y="-10"
            width="24"
            height="22"
            rx="6"
            fill={`url(#${rimGradId})`}
            stroke={box.baseToHex}
            strokeWidth="1.4"
          />
          {isOpen ? (
            <circle cx="0" cy="1" r="4" fill={box.secondaryHex} />
          ) : (
            <>
              <circle cx="0" cy="-1" r="3.2" fill={box.baseToHex} />
              <path d="M-1.5 1 L1.5 1 L2.2 7 L-2.2 7 Z" fill={box.baseToHex} />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

interface MysteryTreasureBoxesProps {
  state: DhikrTasbihState;
  activeBox: PendingGiftBox | null;
  catalog: DhikrGiftCatalogItem[];
  config: MysteryBoxAdminConfig;
  defaultRecipientName: string;
  soundEnabled: boolean;
  skipAnimationDefault: boolean;
  reduceMotion: boolean;
  nextMilestoneRemaining: number;
  nextMilestoneTarget: number;
  onToggleSound: (enabled: boolean) => void;
  onToggleSkipAnimation: (skip: boolean) => void;
  onToggleReduceMotion: (reduce: boolean) => void;
  onLockAndDraw: (
    boxId: string,
    designId: MysteryBoxDesignId,
  ) => {
    ok: boolean;
    drawnGift: DhikrGiftCatalogItem | null;
    alreadyLocked: boolean;
    cycleCompleted: boolean;
    isRepeat: boolean;
    errorAr?: string;
  };
  onMarkRevealed: (boxId: string) => void;
  onAddGiftToCabinet: (boxId: string) => { ok: boolean; errorAr?: string; giftTitleAr?: string };
  onStartNewCycle: () => void;
  onGoCabinet: () => void;
  onGoCounter: () => void;
  onOpenClassicPicker?: () => void;
}

type Stage = 'choosing' | 'opening' | 'revealed' | 'cycle_complete';

/**
 * HIFZ MYSTERY TREASURE BOXES — صناديق الكنوز الغامضة
 * 6-stage royal experience integrated with the existing Treasure Vault catalog & milestones.
 */
export function MysteryTreasureBoxes({
  state,
  activeBox,
  catalog,
  config,
  defaultRecipientName,
  soundEnabled,
  skipAnimationDefault,
  reduceMotion,
  nextMilestoneRemaining,
  nextMilestoneTarget,
  onToggleSound,
  onToggleSkipAnimation,
  onToggleReduceMotion,
  onLockAndDraw,
  onMarkRevealed,
  onAddGiftToCabinet,
  onStartNewCycle,
  onGoCabinet,
  onGoCounter,
}: MysteryTreasureBoxesProps) {
  const boxes = useMemo(() => getResolvedMysteryBoxes(config), [config]);
  const [selectedId, setSelectedId] = useState<MysteryBoxDesignId | null>(null);
  const [stage, setStage] = useState<Stage>('choosing');
  const [lockedGift, setLockedGift] = useState<DhikrGiftCatalogItem | null>(null);
  const [lockedDesignId, setLockedDesignId] = useState<MysteryBoxDesignId | null>(null);
  const [isRepeatGift, setIsRepeatGift] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [effectsEnabled, setEffectsEnabled] = useState(!reduceMotion);
  const [announcement, setAnnouncement] = useState('');
  const [claimedDone, setClaimedDone] = useState(false);
  const claimLockRef = useRef(false);
  const animTimersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of animTimersRef.current) {
      window.clearTimeout(id);
    }
    animTimersRef.current = [];
  }, []);

  useEffect(() => {
    setEffectsEnabled(!reduceMotion);
  }, [reduceMotion]);

  // Restore committed pre-drawn box seamlessly across page reloads (ZERO re-rolling!)
  useEffect(() => {
    clearTimers();
    claimLockRef.current = false;
    setClaimedDone(false);
    setStatusMessage(null);

    if (!activeBox) {
      setStage('choosing');
      setSelectedId(null);
      setLockedGift(null);
      setLockedDesignId(null);
      return;
    }

    if (activeBox.preDrawnGiftId && activeBox.preDrawnCycle === state.currentCycle) {
      const savedGift = catalog.find((g) => g.id === activeBox.preDrawnGiftId) ?? null;
      if (savedGift) {
        setLockedGift(savedGift);
        setLockedDesignId(activeBox.selectedBoxDesignId ?? boxes[0].id);
        setSelectedId(activeBox.selectedBoxDesignId ?? boxes[0].id);
        setIsRepeatGift(Boolean(activeBox.preDrawnWasRepeat));
        setStage('revealed');
        setAnnouncement(`تم استعادة كنزك المحفوظ مسبقًا: ${savedGift.titleAr}`);
        return;
      }
    }

    setStage('choosing');
    setSelectedId(activeBox.selectedBoxDesignId ?? null);
    setLockedGift(null);
    setLockedDesignId(null);
    setIsRepeatGift(false);
  }, [activeBox?.id, activeBox?.preDrawnGiftId, activeBox?.preDrawnCycle, state.currentCycle, catalog, boxes, clearTimers]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const finishReveal = useCallback(
    (boxId: string, gift: DhikrGiftCatalogItem) => {
      clearTimers();
      setStage('revealed');
      onMarkRevealed(boxId);
      setAnnouncement(`تم فتح الصندوق وكشف الهدية: ${gift.titleAr}`);
    },
    [clearTimers, onMarkRevealed],
  );

  // Escape key skips opening animation straight to result
  useEffect(() => {
    if (stage !== 'opening' || !activeBox || !lockedGift) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishReveal(activeBox.id, lockedGift);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, activeBox, lockedGift, finishReveal]);

  const handleConfirmOpen = () => {
    if (!activeBox || !selectedId || stage !== 'choosing') return;
    setStatusMessage(null);

    // Phase 3: Commit & persist the selection + random gift BEFORE any animation runs!
    const res = onLockAndDraw(activeBox.id, selectedId);
    if (!res.ok || !res.drawnGift) {
      if (res.cycleCompleted) {
        setStage('cycle_complete');
      }
      setStatusMessage(res.errorAr ?? 'تعذر فتح الصندوق حاليًا.');
      return;
    }

    setLockedGift(res.drawnGift);
    setLockedDesignId(selectedId);
    setIsRepeatGift(res.isRepeat);

    if (soundEnabled) {
      playSoftTasbihChime();
    }

    const shouldSkip = skipAnimationDefault || reduceMotion || !effectsEnabled || res.alreadyLocked;
    if (shouldSkip) {
      finishReveal(activeBox.id, res.drawnGift);
      return;
    }

    // Phase 4: Cinematic opening (compositor-only transform/opacity)
    setStage('opening');
    setAnnouncement('جارٍ فتح الصندوق المختار...');
    const t = window.setTimeout(() => {
      finishReveal(activeBox.id, res.drawnGift!);
    }, 1150);
    animTimersRef.current.push(t);
  };

  const handleClaim = () => {
    if (!activeBox || claimLockRef.current || claimedDone) return;
    claimLockRef.current = true;
    const res = onAddGiftToCabinet(activeBox.id);
    if (!res.ok) {
      claimLockRef.current = false;
      setStatusMessage(res.errorAr ?? 'تعذر إضافة الهدية إلى خزانة كنوزك.');
      return;
    }
    setClaimedDone(true);
    setAnnouncement(`أُضيفت «${res.giftTitleAr ?? lockedGift?.titleAr ?? ''}» إلى خزانة كنوزك.`);
    onGoCabinet();
  };

  // Keyboard arrow navigation across the 5 sealed boxes
  const handleRadioKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (stage !== 'choosing') return;
    let nextIdx = -1;
    if (e.key === 'ArrowLeft') nextIdx = (idx + 1) % boxes.length;
    if (e.key === 'ArrowRight') nextIdx = (idx - 1 + boxes.length) % boxes.length;
    if (e.key === 'Home') nextIdx = 0;
    if (e.key === 'End') nextIdx = boxes.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      setSelectedId(boxes[nextIdx].id);
      const nextBtn = document.getElementById(`mystery-box-radio-${boxes[nextIdx].id}`);
      nextBtn?.focus();
    }
  };

  // Live preview markup strictly AFTER reveal stage
  const revealedPreviewSvg = useMemo(() => {
    if (stage !== 'revealed' || !lockedGift || !activeBox) return null;
    return buildPreviewSvgForTreasure(lockedGift, {
      recipientName: defaultRecipientName,
      includeName: false,
      paletteId: 'royal-gold',
      milestoneCount: activeBox.milestoneCount,
      activeTitleAr: state.settings.activeTitleAr || 'المثابر',
    });
  }, [stage, lockedGift, activeBox, defaultRecipientName, state.settings.activeTitleAr]);

  // Empty locked state when no pending reward box is available
  if (!activeBox) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#E5D7B1] bg-white p-7 text-center space-y-5 dark:border-[#2A251A] dark:bg-[#121216] sm:p-9">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D4C396] bg-[#FAF4E5] text-[#8C6A1D] dark:border-[#3A3222] dark:bg-[#1A160E] dark:text-[#D4AF37]">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#8C6A1D] dark:text-[#D4AF37]">
            صناديق الكنوز الغامضة · HIFZ MYSTERY TREASURE BOXES
          </p>
          <h3 className="font-editorial text-2xl font-bold sm:text-3xl">
            الصناديق الخمسة بانتظار محطتك القادمة
          </h3>
          <p className="mx-auto max-w-md text-xs leading-6 text-[#625947] dark:text-[#B5AC98] tabular-nums">
            متبقٍ {nextMilestoneRemaining.toLocaleString('ar-EG')} تسبيحة للوصول إلى المحطة{' '}
            {nextMilestoneTarget.toLocaleString('ar-EG')} وفتح صندوق من خمسة صناديق مغلقة متساوية الفرص.
          </p>
          <p className="mx-auto max-w-md text-[11px] leading-5 text-[#7A715F] dark:text-[#9F9684]">
            المكافآت تشجيعية هادئة وليست مقابلًا للعبادة أو مقياسًا للثواب، ويمكنك الاستمتاع بالتسبيح بحرية تامة.
          </p>
        </div>

        {/* Preview of the 5 closed silhouettes in quiet muted frame */}
        <div className="grid grid-cols-5 gap-2 border-y border-[#EFE6CE] py-4 dark:border-[#242018]">
          {boxes.map((box) => (
            <div key={box.id} className="text-center">
              <div className="opacity-70">
                <MysteryBoxArtwork box={box} state="sealed" compact effectsEnabled={false} />
              </div>
              <p className="mt-1 truncate text-[10px] font-medium text-[#6B614F] dark:text-[#ACA38F]">
                {box.arabicName}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoCounter}
            className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#D4AF37] px-6 text-sm font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
          >
            العودة للعداد المركزي
          </button>
          <button
            type="button"
            onClick={onGoCabinet}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#D9CAA0] px-5 text-xs font-semibold cursor-pointer hover:bg-[#FAF4E5] dark:border-[#3A3222] dark:hover:bg-[#1A160E]"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>استعراض خزانة كنوزي</span>
          </button>
        </div>
      </div>
    );
  }

  const chosenMeta = getMysteryBoxMeta(lockedDesignId ?? selectedId ?? undefined, config);
  const revealedTier = lockedGift ? TREASURE_TIERS[lockedGift.tier ?? 'daily'] ?? TREASURE_TIERS.daily : TREASURE_TIERS.daily;
  const RevealedIcon = lockedGift ? getTreasureTypeIcon(lockedGift.type) : Award;
  const verifiedDhikr = lockedGift?.downloadKind === 'verified_dhikr_card' ? resolveVerifiedDhikrPayload(lockedGift.verifiedRefId) : null;
  const seerahLesson = lockedGift?.downloadKind === 'seerah_card' ? resolveSeerahLessonPayload(lockedGift.verifiedRefId) : null;
  const libraryBook = lockedGift?.downloadKind === 'library_reference' ? resolveLibraryBookPayload(lockedGift.verifiedRefId) : null;

  return (
    <section
      aria-label="صناديق الكنوز الغامضة"
      className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#14110B] via-[#0C0B08] to-[#080706] p-5 text-[#F7EFD8] shadow-[0_24px_70px_rgba(0,0,0,0.42)] sm:p-8"
    >
      {/* Subtle Islamic geometric background pattern (low-contrast, non-distracting) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.045]"
      >
        <defs>
          <pattern id="hifz-mystery-geom" width="56" height="56" patternUnits="userSpaceOnUse">
            <path
              d="M28 0 L56 28 L28 56 L0 28 Z M28 10 L46 28 L28 46 L10 28 Z"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="0.9"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#hifz-mystery-geom)" />
      </svg>

      {/* Screen reader live region */}
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      <div className="relative z-10 space-y-6">
        {/* Header Row + quiet accessibility controls */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D4AF37]/20 pb-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#E5C97B]">
              HIFZ MYSTERY TREASURE BOXES · محطة {activeBox.milestoneCount.toLocaleString('ar-EG')} تسبيحة
            </p>
            <h3 className="font-editorial text-2xl font-bold text-white sm:text-3xl">
              {stage === 'revealed'
                ? 'مبارك! اكتشفت كنزك'
                : stage === 'opening'
                  ? 'جارٍ فتح صندوق كنزك...'
                  : stage === 'cycle_complete'
                    ? 'اكتملت كنوز الدورة الحالية'
                    : 'اختر صندوق كنزك واكتشف مفاجأتك!'}
            </h3>
            <p className="text-xs leading-6 text-[#D2C9B4]">
              {stage === 'revealed'
                ? `اخترت «${chosenMeta.arabicName}» · النتيجة محفوظة ومقفلة لهذه المحطة.`
                : 'جميع الصناديق الخمسة مغلقة تمامًا ومتساوية في فرص الحصول على أي هدية مؤهلة. اختلاف الشكل جمالي فقط.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onToggleSound(!soundEnabled)}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 font-medium text-[#EDE4CD] cursor-pointer hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-[#E5C97B]" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
              <span className="whitespace-nowrap">{soundEnabled ? 'الصوت مفعّل' : 'الصوت مكتوم'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleReduceMotion(!reduceMotion)}
              aria-pressed={effectsEnabled}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 font-medium text-[#EDE4CD] cursor-pointer hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <span className="whitespace-nowrap">{effectsEnabled ? 'إيقاف المؤثرات' : 'تفعيل المؤثرات'}</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            role="alert"
            className="rounded-xl border border-[#E5B85B]/45 bg-[#2A200D] px-4 py-3 text-xs leading-6 text-[#FCE6AD]"
          >
            {statusMessage}
          </div>
        )}

        {/* ================= STAGES 1–3: 5 SEALED BOXES ================= */}
        {stage === 'choosing' && (
          <div className="space-y-6">
            <div
              role="radiogroup"
              aria-label="اختر صندوقًا واحدًا من الصناديق الخمسة المغلقة"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
            >
              {boxes.map((box, idx) => {
                const isSelected = selectedId === box.id;
                return (
                  <button
                    key={box.id}
                    id={`mystery-box-radio-${box.id}`}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={`${box.arabicName} — ${box.englishName}. ${box.subtitleAr}. صندوق مغلق متساوي الفرص`}
                    onClick={() => setSelectedId(box.id)}
                    onKeyDown={(e) => handleRadioKeyDown(idx, e)}
                    className={`group relative flex min-h-[235px] flex-col items-center justify-between rounded-2xl border p-4 text-center cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D98D] ${
                      isSelected
                        ? 'border-[#F3D88B] bg-gradient-to-b from-[#261E0F] to-[#120F09] shadow-[0_0_28px_rgba(212,175,55,0.28)]'
                        : 'border-[#D4AF37]/25 bg-white/[0.03] hover:border-[#D4AF37]/60 hover:bg-white/[0.06]'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-[#CBBF9F] tabular-nums">
                      صندوق {(idx + 1).toLocaleString('ar-EG')}
                    </p>

                    <MysteryBoxArtwork
                      box={box}
                      state={isSelected ? 'selected' : 'sealed'}
                      effectsEnabled={effectsEnabled}
                    />

                    <div className="space-y-1">
                      <p className="font-editorial text-lg font-bold text-white leading-tight">
                        {box.arabicName}
                      </p>
                      <p className="text-[11px] text-[#BFB59F] leading-5">
                        {box.englishName}
                      </p>
                      <p className="text-[11px] font-semibold text-[#F4D98D] min-h-[18px]">
                        {isSelected ? 'تم اختيار هذا الصندوق ✓' : 'مغلق · اضغط للاختيار'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col items-center justify-center gap-3 pt-1">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!selectedId}
                  onClick={handleConfirmOpen}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-9 text-sm font-bold text-[#14110A] cursor-pointer transition-colors hover:bg-[#EBD075] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>افتح كنزي</span>
                </button>

                {selectedId && (
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-white/20 bg-white/5 px-5 text-xs font-semibold text-[#EDE4CD] cursor-pointer hover:bg-white/10"
                  >
                    إلغاء التحديد قبل الفتح
                  </button>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-[11px] text-[#C8BEA6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipAnimationDefault}
                  onChange={(e) => onToggleSkipAnimation(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>تخطي حركة الفتح تلقائيًا في المرات القادمة</span>
              </label>

              <p className="max-w-lg text-center text-[11px] leading-5 text-[#A79D88]">
                معلومة عدالة: يتم اختيار الهدية عشوائيًا بعد تأكيد الفتح من نفس المجموعة المؤهلة للجميع دون أي ارتباط بشكل الصندوق، ولا يتغير السحب عند تحديث الصفحة.
              </p>
            </div>
          </div>
        )}

        {/* ================= STAGE 4: CINEMATIC OPENING ================= */}
        {stage === 'opening' && lockedGift && (
          <div className="space-y-6 py-4 text-center">
            <div className="mx-auto max-w-sm">
              <MysteryBoxArtwork
                box={chosenMeta}
                state="open"
                effectsEnabled={effectsEnabled}
              />
            </div>

            {effectsEnabled && (
              <div aria-hidden="true" className="mx-auto flex justify-center gap-3 opacity-80">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F7E097] motion-safe:animate-ping" />
                <span className="h-2 w-2 rounded-full bg-[#D4AF37] motion-safe:animate-pulse" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#F7E097] motion-safe:animate-ping" />
              </div>
            )}

            <div className="space-y-1.5">
              <p className="font-editorial text-2xl font-bold text-white">
                يُفتح «{chosenMeta.arabicName}» الآن...
              </p>
              <p className="text-xs text-[#C8BEA6]">
                ثبّتنا هديتك بنجاح ولا يمكن تغييرها أو فقدانها.
              </p>
            </div>

            <button
              type="button"
              onClick={() => finishReveal(activeBox.id, lockedGift)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-white/5 px-5 text-xs font-semibold text-[#F4D98D] cursor-pointer hover:bg-white/10"
            >
              <FastForward className="h-4 w-4" aria-hidden="true" />
              <span>تخطي الحركة والوصول للنتيجة</span>
            </button>
          </div>
        )}

        {/* ================= CYCLE EXHAUSTED HONEST STATE ================= */}
        {stage === 'cycle_complete' && (
          <div className="mx-auto max-w-lg rounded-2xl border border-[#D4AF37]/35 bg-[#16130C] p-6 text-center space-y-4">
            <Award className="mx-auto h-10 w-10 text-[#D4AF37]" aria-hidden="true" />
            <h4 className="font-editorial text-2xl font-bold text-white">
              اكتملت جميع الهدايا الجديدة في الدورة الحالية
            </h4>
            <p className="text-xs leading-6 text-[#D2C9B4]">
              لقد جمعت كل الكنوز المؤهلة وغير المكررة في الدورة رقم {state.currentCycle}. عند بدء دورة جديدة تبقى جميع مقتنياتك السابقة محفوظة بالكامل في خزانة «كنوزي».
            </p>
            <button
              type="button"
              onClick={onStartNewCycle}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#D4AF37] px-6 text-sm font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>بدء دورة كنوز جديدة</span>
            </button>
          </div>
        )}

        {/* ================= STAGE 5: GIFT REVEAL ================= */}
        {stage === 'revealed' && lockedGift && (
          <div className="mx-auto max-w-2xl space-y-5">
            <div className="rounded-2xl border border-[#D4AF37]/50 bg-gradient-to-b from-[#1D180E] to-[#100D08] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-white/10 pb-3">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4D98D]">
                  <RevealedIcon className="h-4 w-4" aria-hidden="true" />
                  <span>{revealedTier.labelAr} · {GIFT_TYPE_LABELS_AR[lockedGift.type]}</span>
                </span>
                <span className="text-[#CBC2AC]">
                  {isRepeatGift ? 'هدية مقتناة سابقًا (تكرار معلن)' : 'كنز جديد من خزانتك'}
                </span>
              </div>

              {lockedGift.equipSlot && lockedGift.equipValue && (
                <div className="rounded-xl border border-[#D4AF37]/25 bg-black/40 p-3">
                  <CollectibleMiniPreview
                    slot={lockedGift.equipSlot}
                    value={lockedGift.equipValue}
                    accentHex={lockedGift.accentHex ?? '#D4AF37'}
                  />
                </div>
              )}

              {revealedPreviewSvg && (
                <div className="rounded-xl border border-[#D4AF37]/25 bg-black/45 p-3 text-center">
                  <img
                    src={svgToSafeUri(revealedPreviewSvg)}
                    alt={lockedGift.titleAr}
                    referrerPolicy="no-referrer"
                    className="mx-auto max-h-[260px] w-auto rounded-lg"
                  />
                </div>
              )}

              {verifiedDhikr && (
                <div className="rounded-xl border border-[#D4AF37]/25 bg-black/30 p-4 text-right space-y-1.5">
                  <p className="font-editorial text-lg leading-8 text-white">{verifiedDhikr.text}</p>
                  <p className="text-[11px] text-[#BFB59F]">المصدر: {verifiedDhikr.sourceRef}</p>
                </div>
              )}

              {seerahLesson && (
                <div className="rounded-xl border border-[#5CC4A0]/30 bg-[#0D1F1A] p-4 text-right space-y-1">
                  <p className="text-xs leading-6 text-[#ECF7F2]">{seerahLesson.summary}</p>
                  <p className="text-[11px] text-[#9ACBB7]">المصادر: {seerahLesson.sources.join(' · ')}</p>
                </div>
              )}

              {libraryBook && (
                <div className="rounded-xl border border-[#7DA8E8]/30 bg-[#0E1B2E] p-4 text-right space-y-1.5">
                  <p className="text-sm font-bold text-white">{libraryBook.titleAr}</p>
                  <p className="text-xs text-[#C8D7EC]">{libraryBook.sourceNameAr}</p>
                  {isSafeGiftUrl(libraryBook.officialUrl) && (
                    <a
                      href={libraryBook.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9FC1F2] underline underline-offset-4 hover:text-white"
                    >
                      <span>فتح المصدر الرسمي</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              <div className="space-y-2 text-right">
                <h4 className="font-editorial text-2xl font-bold text-white sm:text-3xl">
                  {lockedGift.titleAr}
                </h4>
                <p className="text-xs leading-6 text-[#D8CFBA]">{lockedGift.descriptionAr}</p>
                <p className="text-[11px] text-[#A89E89]">
                  {lockedGift.collectionNameAr ? `${lockedGift.collectionNameAr} · ` : ''}
                  المصدر: {lockedGift.sourceLabelAr} · التصنيف الجمالي: {revealedTier.labelAr}
                </p>
                <p className="text-xs font-medium text-[#E8CF84]">
                  هنيئًا لك استمرارك في رحلة الذكر؛ هذه الهدية التشجيعية محفوظة لك وحدك.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={claimedDone}
                onClick={handleClaim}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-8 text-sm font-bold text-[#14110A] cursor-pointer hover:bg-[#EBD075] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{claimedDone ? 'تمت الإضافة إلى خزانة كنوزك' : 'أضف إلى خزانة كنوزي'}</span>
              </button>

              <button
                type="button"
                onClick={onGoCounter}
                className="inline-flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-5 text-xs font-semibold text-[#EDE4CD] cursor-pointer hover:bg-white/10"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                <span>العودة لرحلة الذكر</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
