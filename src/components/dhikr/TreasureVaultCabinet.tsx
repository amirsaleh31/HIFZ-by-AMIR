import {
  Award,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileText,
  Headphones,
  History,
  Image as ImageIcon,
  Lock,
  Palette,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  equipVaultCollectible,
  GIFT_TYPE_LABELS_AR,
  isClaimedGiftCurrentlyEquipped,
  isSafeGiftUrl,
  markCabinetGiftUsed,
  resetVaultVisualsToDefault,
  RIGHTS_STATUS_LABELS_AR,
  saveGiftCustomization,
  searchCabinetGifts,
  unequipVaultCollectible,
  type ClaimedDhikrGift,
  type DhikrGiftCatalogItem,
  type DhikrGiftType,
  type DhikrTasbihState,
} from '../../lib/dhikr-tasbih-engine';
import {
  CUSTOM_PALETTE_PRESETS,
  EQUIP_SLOT_LABELS_AR,
  generateCuratedPathwayCardSvg,
  generateCustomVaultCertificateSvg,
  generateLibraryReferenceCardSvg,
  generateSeerahStudyCardSvg,
  generateVaultArtworkSvg,
  generateVerifiedDhikrCardSvg,
  getPaletteIdForCardStyle,
  isCardPaletteUnlocked,
  resolveCuratedPathwayGuide,
  resolveLibraryBookPayload,
  resolveSeerahLessonPayload,
  resolveVerifiedDhikrPayload,
  TREASURE_TIERS,
  WALLPAPER_STYLE_LABELS_AR,
  type TreasureTier,
  type VaultWallpaperStyle,
} from '../../lib/treasure-vault-assets';
import {
  exportSvgAndDownload,
  exportWallpaperPackZip,
  type VaultExportFormat,
} from '../../lib/treasure-vault-exports';
import { CollectibleMiniPreview } from './RoyalTasbihViews';

export type PreviewableTreasure = DhikrGiftCatalogItem | ClaimedDhikrGift;

export function svgToSafeUri(svgMarkup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
}

export function buildPreviewSvgForTreasure(
  item: PreviewableTreasure,
  options: {
    orientation?: 'mobile' | 'desktop' | 'square';
    recipientName: string;
    includeName: boolean;
    paletteId: string;
    milestoneCount: number;
    activeTitleAr: string;
    issuedDateIso?: string;
  },
): string | null {
  const titleAr = 'giftTitleAr' in item ? item.giftTitleAr : item.titleAr;
  const itemKeyId = 'giftId' in item ? item.giftId : item.id;
  const kind = item.downloadKind;

  if (kind === 'verified_dhikr_card' && item.verifiedRefId) {
    const dhikr = resolveVerifiedDhikrPayload(item.verifiedRefId);
    if (!dhikr) return null;
    return generateVerifiedDhikrCardSvg({
      titleAr: dhikr.title,
      dhikrTextAr: dhikr.text,
      sourceRefAr: dhikr.sourceRef,
      gradeAr: dhikr.gradeLabel,
      meaningAr: dhikr.simpleMeaning,
      paletteId: options.paletteId,
    });
  }

  if (kind === 'seerah_card' && item.verifiedRefId) {
    const lesson = resolveSeerahLessonPayload(item.verifiedRefId);
    if (!lesson) return null;
    return generateSeerahStudyCardSvg({
      titleAr: lesson.title,
      periodLabelAr: lesson.periodLabel,
      summaryAr: lesson.summary,
      keyLessonAr: lesson.lessons[0] ?? lesson.summary,
      sourcesAr: lesson.sources.join(' · '),
      paletteId: options.paletteId,
    });
  }

  if (kind === 'library_reference' && item.verifiedRefId) {
    const book = resolveLibraryBookPayload(item.verifiedRefId);
    if (!book) return null;
    return generateLibraryReferenceCardSvg({
      titleAr: book.titleAr,
      authorAr: book.authorAr,
      editionNoteAr: book.editionNoteAr,
      sourceNameAr: book.sourceNameAr,
      licenseNoteAr: book.licenseNoteAr,
      officialUrl: book.officialUrl,
      paletteId: options.paletteId,
    });
  }

  if (kind === 'media_link') {
    const guide = resolveCuratedPathwayGuide(itemKeyId);
    if (!guide) return null;
    return generateCuratedPathwayCardSvg({
      guide,
      paletteId: options.paletteId,
    });
  }

  if (kind === 'certificate') {
    return generateCustomVaultCertificateSvg({
      recipientName: options.includeName ? options.recipientName : 'مستخدم HIFZ by AMIR',
      titleAr: options.activeTitleAr || 'المثابر',
      milestoneCount: options.milestoneCount,
      issuedDateIso: options.issuedDateIso ?? new Date().toISOString(),
      paletteId: options.paletteId,
      headingAr: titleAr,
    });
  }

  if (
    item.type === 'visual' ||
    kind === 'wallpaper_mobile' ||
    kind === 'wallpaper_desktop' ||
    kind === 'art_panel' ||
    kind === 'geometry_design' ||
    kind === 'wallpaper_pack'
  ) {
    return generateVaultArtworkSvg({
      titleAr,
      wallpaperStyle: item.wallpaperStyle ?? 'royal-arch',
      paletteId: options.paletteId,
      accentHex: item.accentHex,
      orientation:
        options.orientation ??
        (kind === 'wallpaper_desktop'
          ? 'desktop'
          : kind === 'art_panel' || kind === 'geometry_design'
            ? 'square'
            : 'mobile'),
      includeName: options.includeName,
      customName: options.recipientName,
    });
  }

  return null;
}

export function getTreasureTypeIcon(type: DhikrGiftType) {
  switch (type) {
    case 'visual':
      return ImageIcon;
    case 'knowledge':
      return BookOpen;
    case 'motivational':
      return Award;
    case 'media':
      return Headphones;
  }
}

interface TreasurePreviewModalProps {
  item: PreviewableTreasure;
  state: DhikrTasbihState;
  defaultRecipientName: string;
  mode: 'pre_pick' | 'cabinet';
  onClose: () => void;
  onConfirmPick?: () => void;
  onPersist?: (next: DhikrTasbihState) => void;
  onOpenUrl: (url: string) => void;
  onNotify: (msg: string) => void;
}

export function TreasurePreviewModal({
  item,
  state,
  defaultRecipientName,
  mode,
  onClose,
  onConfirmPick,
  onPersist,
  onOpenUrl,
  onNotify,
}: TreasurePreviewModalProps) {
  const claimedItem = 'claimId' in item ? item : null;
  const titleAr = 'claimId' in item ? item.giftTitleAr : item.titleAr;
  const descAr = 'claimId' in item ? item.giftDescriptionAr : item.descriptionAr;
  const itemKeyId = 'claimId' in item ? item.giftId : item.id;
  const tierMeta = TREASURE_TIERS[item.tier ?? 'daily'] ?? TREASURE_TIERS.daily;

  const unlockedCardStyles = state.settings.unlockedCollectibles?.card_style ?? [];
  const defaultPaletteRaw =
    claimedItem?.customSnapshot?.paletteId ?? getPaletteIdForCardStyle(state.settings.equipped?.card_style);
  const initialPalette = isCardPaletteUnlocked(unlockedCardStyles, defaultPaletteRaw)
    ? defaultPaletteRaw
    : 'royal-gold';

  const [includeName, setIncludeName] = useState(claimedItem?.customSnapshot?.includeName ?? false);
  const [customName, setCustomName] = useState(claimedItem?.customSnapshot?.customName || defaultRecipientName);
  const [paletteId, setPaletteId] = useState(initialPalette);
  const [orientation, setOrientation] = useState<'mobile' | 'desktop' | 'square'>(
    item.downloadKind === 'wallpaper_desktop'
      ? 'desktop'
      : item.downloadKind === 'art_panel' || item.downloadKind === 'geometry_design'
        ? 'square'
        : 'mobile',
  );
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);

  const verifiedDhikr = item.downloadKind === 'verified_dhikr_card' ? resolveVerifiedDhikrPayload(item.verifiedRefId) : null;
  const seerahLesson = item.downloadKind === 'seerah_card' ? resolveSeerahLessonPayload(item.verifiedRefId) : null;
  const libraryBook = item.downloadKind === 'library_reference' ? resolveLibraryBookPayload(item.verifiedRefId) : null;
  const pathwayGuide = item.downloadKind === 'media_link' ? resolveCuratedPathwayGuide(itemKeyId) : null;

  const activePalettePreset = CUSTOM_PALETTE_PRESETS.find((p) => p.id === paletteId) ?? CUSTOM_PALETTE_PRESETS[0];

  const previewSvg = useMemo(
    () =>
      buildPreviewSvgForTreasure(item, {
        orientation,
        recipientName: customName,
        includeName,
        paletteId,
        milestoneCount: claimedItem?.milestoneCount ?? state.totalLifetime,
        activeTitleAr: state.settings.activeTitleAr || 'المثابر',
        issuedDateIso: claimedItem?.claimedAtIso,
      }),
    [item, orientation, customName, includeName, paletteId, claimedItem, state.totalLifetime, state.settings.activeTitleAr],
  );

  const packEntries = useMemo(() => {
    if (item.downloadKind !== 'wallpaper_pack') return [];
    const styles: VaultWallpaperStyle[] = item.packStyles ?? [
      item.wallpaperStyle ?? 'royal-arch',
      'imperial-mashrabiya',
      'arabesque-medallion',
    ];
    const dims: Array<{ key: 'mobile' | 'desktop' | 'square'; labelAr: string; sizeLabel: string }> = [
      { key: 'mobile', labelAr: 'هاتف', sizeLabel: '1080×1920' },
      { key: 'desktop', labelAr: 'حاسوب', sizeLabel: '1920×1080' },
      { key: 'square', labelAr: 'لوحة مربعة', sizeLabel: '1200×1200' },
    ];
    return styles.slice(0, 3).map((st, idx) => {
      const dim = dims[idx] ?? dims[0];
      return {
        style: st,
        styleLabelAr: WALLPAPER_STYLE_LABELS_AR[st] ?? st,
        orientation: dim.key,
        labelAr: dim.labelAr,
        sizeLabel: dim.sizeLabel,
        fileNameBase: `${itemKeyId}-${dim.key}-${st}`,
        svgMarkup: generateVaultArtworkSvg({
          titleAr,
          wallpaperStyle: st,
          paletteId,
          accentHex: item.accentHex,
          orientation: dim.key,
          includeName,
          customName,
        }),
      };
    });
  }, [item, itemKeyId, titleAr, paletteId, includeName, customName]);

  const isEquipped = claimedItem ? isClaimedGiftCurrentlyEquipped(state, claimedItem) : false;

  const handleSaveCustom = () => {
    if (!claimedItem || !onPersist) return;
    if (!isCardPaletteUnlocked(unlockedCardStyles, paletteId)) {
      onNotify('لوحة الألوان المختارة مقفلة حتى تمتلك مقتنى «نمط البطاقات» الخاص بها.');
      return;
    }
    onPersist(
      saveGiftCustomization(state, claimedItem.claimId, {
        includeName,
        customName,
        paletteId,
      }),
    );
    onNotify('تم حفظ تخصيصك داخل خزانة «كنوزي».');
  };

  const handleSingleExport = async (format: VaultExportFormat, svgOverride?: string, nameOverride?: string) => {
    const svg = svgOverride ?? previewSvg;
    if (!svg) return;
    setExportError(null);
    setExportBusy(true);
    setExportStatus(`جارٍ تجهيز ملف ${format.toUpperCase()}...`);
    try {
      await exportSvgAndDownload(
        svg,
        nameOverride ?? `${itemKeyId}-${orientation}`,
        format,
        activePalettePreset.bgStart,
      );
      if (claimedItem && onPersist) {
        onPersist(markCabinetGiftUsed(state, claimedItem.claimId));
      }
      setExportStatus(`تم تنزيل الملف بصيغة ${format.toUpperCase()} بنجاح.`);
      onNotify(`تم تنزيل الملف بجودة ${format.toUpperCase()}.`);
    } catch (err) {
      setExportStatus(null);
      setExportError(err instanceof Error ? err.message : 'تعذر تصدير الملف في هذا المتصفح. جرّب صيغة SVG.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleDownloadPackZip = async (format: 'svg' | 'png') => {
    if (packEntries.length === 0) return;
    setExportError(null);
    setExportBusy(true);
    try {
      await exportWallpaperPackZip(
        packEntries.map((p) => ({ fileNameBase: p.fileNameBase, svgMarkup: p.svgMarkup })),
        itemKeyId,
        format,
        (cur, tot) => setExportStatus(`جارٍ تجهيز حزمة ZIP (${cur}/${tot}) بصيغة ${format.toUpperCase()}...`),
      );
      if (claimedItem && onPersist) {
        onPersist(markCabinetGiftUsed(state, claimedItem.claimId));
      }
      setExportStatus(`تم تنزيل باقة ZIP (${packEntries.length} ملفات ${format.toUpperCase()}) بنجاح.`);
      onNotify(`تم تنزيل ملف الباقة الكامل (${format.toUpperCase()} ZIP).`);
    } catch (err) {
      setExportStatus(null);
      setExportError(err instanceof Error ? err.message : 'تعذر إنشاء ملف ZIP على هذا الجهاز. يمكنك تنزيل كل مقاس منفردًا أدناه.');
    } finally {
      setExportBusy(false);
    }
  };

  const safeOfficialBookUrl = libraryBook && isSafeGiftUrl(libraryBook.officialUrl) ? libraryBook.officialUrl : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#D4AF37]/45 bg-[#0F0E0B] p-5 text-[#F6EED8] shadow-2xl sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="space-y-1">
            <p className="text-xs text-[#E5C97B]">
              {tierMeta.labelAr} · {item.collectionNameAr ?? item.categoryAr}
            </p>
            <h4 className="font-editorial text-2xl font-bold text-white">{titleAr}</h4>
            <p className="text-xs leading-6 text-[#CBC2AC]">{descAr}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-xl border border-white/15 px-3.5 text-xs font-semibold cursor-pointer hover:bg-white/10"
          >
            إغلاق
          </button>
        </div>

        {/* Live Collectible Preview */}
        {item.equipSlot && item.equipValue && (
          <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#17140D] p-4 space-y-3 text-center">
            <CollectibleMiniPreview
              slot={item.equipSlot}
              value={item.equipValue}
              accentHex={item.accentHex ?? '#D4AF37'}
            />
            <div className="space-y-1 text-xs text-[#E5DFCF]">
              <p className="font-bold text-[#F3D88B]">
                مقتنى تجميلي داخل التطبيق: {EQUIP_SLOT_LABELS_AR[item.equipSlot]}
              </p>
              <p className="text-[#BFB59F]">
                يغيّر المظهر البصري داخل «رحلة الذكر» فور تفعيله، ويمكنك الرجوع للشكل الافتراضي في أي وقت. لا يمنح أي صلاحية إدارية أو أفضلية على الآخرين.
              </p>
            </div>
          </div>
        )}

        {/* Wallpaper Pack 3-Item Live Grid */}
        {item.downloadKind === 'wallpaper_pack' && packEntries.length > 0 ? (
          <div className="space-y-3 rounded-2xl border border-[#D4AF37]/25 bg-black/40 p-4">
            <p className="text-xs font-semibold text-[#F3D88B]">
              محتويات الباقة (3 تصاميم ومقاسات متناسقة)
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {packEntries.map((entry) => (
                <div
                  key={entry.fileNameBase}
                  className="flex flex-col items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#14120D] p-2.5 text-center"
                >
                  <img
                    src={svgToSafeUri(entry.svgMarkup)}
                    alt={`${entry.styleLabelAr} — ${entry.labelAr}`}
                    className="h-32 w-auto max-w-full rounded-lg border border-[#D4AF37]/20 object-contain"
                  />
                  <div className="space-y-0.5 text-[11px]">
                    <p className="font-bold text-white">{entry.labelAr} · {entry.sizeLabel}</p>
                    <p className="text-[#BFB59F]">{entry.styleLabelAr}</p>
                  </div>
                  {mode === 'cabinet' && claimedItem && onPersist && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={exportBusy}
                        onClick={() => void handleSingleExport('svg', entry.svgMarkup, entry.fileNameBase)}
                        className="rounded-lg border border-[#D4AF37]/40 px-2 py-1 text-[10px] font-semibold text-[#F3D88B] cursor-pointer hover:bg-[#D4AF37]/15 disabled:opacity-50"
                      >
                        SVG
                      </button>
                      <button
                        type="button"
                        disabled={exportBusy}
                        onClick={() => void handleSingleExport('png', entry.svgMarkup, entry.fileNameBase)}
                        className="rounded-lg border border-[#D4AF37]/40 px-2 py-1 text-[10px] font-semibold text-[#F3D88B] cursor-pointer hover:bg-[#D4AF37]/15 disabled:opacity-50"
                      >
                        PNG
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          previewSvg && (
            <div className="rounded-2xl border border-[#D4AF37]/25 bg-black/40 p-3 text-center">
              <img
                src={svgToSafeUri(previewSvg)}
                alt={titleAr}
                className="mx-auto max-h-[340px] w-auto rounded-xl border border-[#D4AF37]/25"
              />
            </div>
          )
        )}

        {/* Verbatim Sourced Content Preview (never invented) */}
        {verifiedDhikr && (
          <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#17140D] p-4 space-y-2 text-right">
            <p className="text-[11px] font-semibold text-[#E5C97B]">النص الموثق الكامل</p>
            <p className="font-editorial text-lg leading-9 text-white">{verifiedDhikr.text}</p>
            <p className="text-xs text-[#D5CCB8]">{verifiedDhikr.simpleMeaning}</p>
            <p className="text-[11px] text-[#BFB59F]">
              المصدر: {verifiedDhikr.sourceRef} · الدرجة: {verifiedDhikr.gradeLabel}
            </p>
          </div>
        )}

        {seerahLesson && (
          <div className="rounded-2xl border border-[#5CC4A0]/30 bg-[#0D1F1A] p-4 space-y-2 text-right">
            <p className="text-[11px] font-semibold text-[#6AD4AE]">
              ملخص موثق — {seerahLesson.periodLabel}
            </p>
            <p className="text-sm leading-7 text-[#ECF7F2]">{seerahLesson.summary}</p>
            {seerahLesson.lessons[0] && (
              <p className="text-xs text-[#C6E5D8]">فائدة تربوية: {seerahLesson.lessons[0]}</p>
            )}
            <p className="text-[11px] text-[#9ACBB7]">المصادر: {seerahLesson.sources.join(' · ')}</p>
          </div>
        )}

        {libraryBook && (
          <div className="rounded-2xl border border-[#7DA8E8]/30 bg-[#0E1B2E] p-4 space-y-2 text-right">
            <p className="text-sm font-bold text-white">{libraryBook.titleAr}</p>
            <p className="text-xs text-[#C8D7EC]">المؤلف/الجهة: {libraryBook.authorAr}</p>
            <p className="text-xs text-[#B3C5DF]">المصدر: {libraryBook.sourceNameAr} · {libraryBook.licenseNoteAr}</p>
            {safeOfficialBookUrl && (
              <a
                href={safeOfficialBookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9FC1F2] underline underline-offset-4 hover:text-white"
              >
                <span>زيارة المصدر الرسمي المعتمد</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {pathwayGuide && (
          <div className="rounded-2xl border border-[#C9A24B]/30 bg-[#141720] p-4 space-y-2 text-right">
            <p className="text-[11px] font-semibold text-[#9FC1F2]">{pathwayGuide.badgeAr}</p>
            <p className="text-xs leading-6 text-[#DCE4F2]">{pathwayGuide.honestyNoteAr}</p>
          </div>
        )}

        {/* Customization Controls */}
        {(item.isCustomizable || item.downloadKind === 'library_reference' || item.downloadKind === 'media_link') && previewSvg && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3 text-xs">
            <p className="inline-flex items-center gap-1.5 font-bold text-[#F3D88B]">
              <Palette className="h-4 w-4" aria-hidden="true" />
              <span>تخصيص التصميم (خاص بك على جهازك)</span>
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="block text-[#CFC6B0]">لوحة الألوان</span>
                <select
                  value={paletteId}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (!isCardPaletteUnlocked(unlockedCardStyles, nextVal)) return;
                    setPaletteId(nextVal);
                  }}
                  className="h-10 w-full rounded-lg border border-white/15 bg-[#12110E] px-3 text-xs text-white"
                >
                  {CUSTOM_PALETTE_PRESETS.map((p) => {
                    const unlocked = isCardPaletteUnlocked(unlockedCardStyles, p.id);
                    return (
                      <option key={p.id} value={p.id} disabled={!unlocked}>
                        {unlocked ? p.labelAr : `🔒 ${p.labelAr} — يُفتح باقتناء النمط`}
                      </option>
                    );
                  })}
                </select>
              </label>
              {(item.type === 'visual' || item.downloadKind === 'wallpaper_pack') && item.downloadKind !== 'wallpaper_pack' && (
                <label className="space-y-1">
                  <span className="block text-[#CFC6B0]">مقاس المعاينة والتنزيل</span>
                  <select
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as 'mobile' | 'desktop' | 'square')}
                    className="h-10 w-full rounded-lg border border-white/15 bg-[#12110E] px-3 text-xs text-white"
                  >
                    <option value="mobile">هاتف (1080×1920)</option>
                    <option value="desktop">حاسوب (1920×1080)</option>
                    <option value="square">لوحة مربعة (1200×1200)</option>
                  </select>
                </label>
              )}
            </div>

            {!isCardPaletteUnlocked(unlockedCardStyles, 'sapphire-calm') ||
            !isCardPaletteUnlocked(unlockedCardStyles, 'rose-obsidian') ? (
              <p className="inline-flex items-center gap-1.5 text-[11px] text-[#B8AF9B]">
                <Lock className="h-3 w-3 text-[#D4AF37]" aria-hidden="true" />
                <span>الذهبي والزمردي متاحان للجميع مجانًا؛ والأزرق الليلي والسبج الوردي يُفتحان عند اقتناء نمطهما من صناديق الكنوز.</span>
              </p>
            ) : null}

            {item.isCustomizable && (
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeName}
                    onChange={(e) => setIncludeName(e.target.checked)}
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  <span>إضافة اسمي اختياريًا (لا يُنشر علنًا)</span>
                </label>
                {includeName && (
                  <input
                    type="text"
                    maxLength={42}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="الاسم الذي تريد ظهوره..."
                    className="h-9 flex-1 min-w-[160px] rounded-lg border border-white/15 bg-[#12110E] px-3 text-xs text-white"
                  />
                )}
              </div>
            )}

            {mode === 'cabinet' && claimedItem && onPersist && item.isCustomizable && (
              <button
                type="button"
                onClick={handleSaveCustom}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 px-3 text-xs font-semibold text-[#F3D88B] cursor-pointer hover:bg-[#D4AF37]/15"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>حفظ هذا التخصيص</span>
              </button>
            )}
          </div>
        )}

        {exportStatus && (
          <p className="rounded-xl border border-[#5CC4A0]/35 bg-[#0F241D] px-3 py-2 text-xs text-[#A7DEC9]">
            {exportStatus}
          </p>
        )}
        {exportError && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-400/40 bg-red-950/35 px-3 py-2 text-xs text-red-200">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => void handleSingleExport('svg')}
              className="rounded-lg border border-red-300/40 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
            >
              إعادة المحاولة بـ SVG
            </button>
          </div>
        )}

        <p className="text-[11px] text-[#9F9684]">
          المصدر: {item.sourceLabelAr} · {RIGHTS_STATUS_LABELS_AR[item.rightsStatus]}
          {previewSvg ? ' · ملاحظة: قد تعتمد دقة الخط العربي داخل ملف SVG المستقل على الخطوط المثبتة بجهازك؛ لذا يُنصح بـ PNG/JPG/PDF للطباعة.' : ''}
        </p>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-4">
          {mode === 'pre_pick' && onConfirmPick && (
            <button
              type="button"
              onClick={onConfirmPick}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-6 text-xs font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>اعتماد هذه الهدية وإضافتها إلى «كنوزي»</span>
            </button>
          )}

          {mode === 'cabinet' && claimedItem && onPersist && (
            <>
              {claimedItem.equipSlot && claimedItem.equipValue && (
                <button
                  type="button"
                  onClick={() => {
                    onPersist(
                      isEquipped
                        ? unequipVaultCollectible(state, claimedItem.equipSlot!)
                        : equipVaultCollectible(state, claimedItem.equipSlot!, claimedItem.equipValue!),
                    );
                    onNotify(
                      isEquipped
                        ? 'تم الرجوع إلى الشكل الافتراضي لهذا العنصر.'
                        : `تم تفعيل «${titleAr}» فورًا داخل رحلة الذكر.`,
                    );
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-bold text-[#14110A] cursor-pointer"
                >
                  <span>{isEquipped ? 'إيقاف والرجوع للافتراضي' : 'تفعيل داخل التطبيق'}</span>
                </button>
              )}

              {claimedItem.downloadKind === 'wallpaper_pack' && (
                <>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => void handleDownloadPackZip('svg')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-bold text-[#14110A] cursor-pointer disabled:opacity-55"
                  >
                    <FileArchive className="h-4 w-4" aria-hidden="true" />
                    <span>تنزيل الباقة ZIP (SVG)</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => void handleDownloadPackZip('png')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/60 px-3.5 text-xs font-bold text-[#F3D88B] cursor-pointer hover:bg-[#D4AF37]/15 disabled:opacity-55"
                  >
                    <FileArchive className="h-4 w-4" aria-hidden="true" />
                    <span>ZIP (PNG)</span>
                  </button>
                </>
              )}

              {previewSvg && claimedItem.downloadKind !== 'wallpaper_pack' && (
                <>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => void handleSingleExport('png')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-bold text-[#14110A] cursor-pointer disabled:opacity-55"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>PNG</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => void handleSingleExport('jpg')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/55 px-3.5 text-xs font-bold text-[#F3D88B] cursor-pointer hover:bg-[#D4AF37]/15 disabled:opacity-55"
                  >
                    <span>JPG</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => void handleSingleExport('pdf')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/55 px-3.5 text-xs font-bold text-[#F3D88B] cursor-pointer hover:bg-[#D4AF37]/15 disabled:opacity-55"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => void handleSingleExport('svg')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/20 px-3.5 text-xs font-semibold text-[#EFE7D2] cursor-pointer hover:bg-white/10 disabled:opacity-55"
                  >
                    <span>SVG</span>
                  </button>
                </>
              )}

              {claimedItem.actionUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onPersist(markCabinetGiftUsed(state, claimedItem.claimId));
                    onOpenUrl(claimedItem.actionUrl);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/50 px-4 text-xs font-bold text-[#F3D88B] cursor-pointer hover:bg-[#D4AF37]/15"
                >
                  <span>{claimedItem.actionLabelAr}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface TreasureVaultCabinetProps {
  state: DhikrTasbihState;
  defaultRecipientName: string;
  onPersist: (next: DhikrTasbihState) => void;
  onOpenUrl: (url: string) => void;
  onNotify: (msg: string) => void;
  onGoCounter: () => void;
}

export function TreasureVaultCabinet({
  state,
  defaultRecipientName,
  onPersist,
  onOpenUrl,
  onNotify,
  onGoCounter,
}: TreasureVaultCabinetProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | DhikrGiftType>('all');
  const [tierFilter, setTierFilter] = useState<'all' | TreasureTier>('all');
  const [usageFilter, setUsageFilter] = useState<'all' | 'unused' | 'equipped' | 'used' | 'previous_cycle'>('all');
  const [activeView, setActiveView] = useState<'vault' | 'box_history'>('vault');
  const [previewItem, setPreviewItem] = useState<ClaimedDhikrGift | null>(null);
  const boxHistory = state.mysteryBoxHistory ?? [];

  const cover = state.settings.equipped?.cabinet_cover ?? 'classic-vault';
  const coverClass =
    cover === 'velvet-night'
      ? 'from-[#1D1119] via-[#130C12] to-[#09080A] border-[#E0A48A]/40'
      : cover === 'emerald-archive'
        ? 'from-[#0B221B] via-[#081713] to-[#050C0A] border-[#5CC4A0]/40'
        : 'from-[#18140B] via-[#110E08] to-[#09090B] border-[#D4AF37]/40';

  const filtered = useMemo(
    () => searchCabinetGifts(state, { query, type: typeFilter, tier: tierFilter, usage: usageFilter }),
    [state, query, typeFilter, tierFilter, usageFilter],
  );

  const equippedCount = useMemo(
    () => state.cabinet.filter((i) => isClaimedGiftCurrentlyEquipped(state, i)).length,
    [state],
  );
  const unusedCount = useMemo(
    () => state.cabinet.filter((i) => (i.usedCount ?? 0) === 0 && !isClaimedGiftCurrentlyEquipped(state, i)).length,
    [state],
  );

  return (
    <div className="space-y-6">
      {/* Luxury Personal Vault Header Cover */}
      <div className={`rounded-3xl border bg-gradient-to-l p-6 text-[#F7EFD8] sm:p-7 ${coverClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#E5C97B]">HIFZ TREASURE VAULT</p>
            <h3 className="font-editorial text-3xl font-bold text-white">خزانة «كنوزي» الشخصية</h3>
            <p className="text-xs leading-6 text-[#D2C9B4]">
              كل هداياك الرقمية ومقتنياتك محفوظة ومعزولة لحسابك، وتبقى معك عند بدء دورات جديدة أو تحديث المكتبة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onPersist(resetVaultVisualsToDefault(state));
              onNotify('تمت استعادة المظهر الافتراضي لجميع المقتنيات.');
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3.5 text-xs font-semibold text-[#EFE7D2] cursor-pointer hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>الرجوع للشكل الافتراضي</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-5">
          <div>
            <p className="text-[#BDB49F]">إجمالي الكنوز</p>
            <p className="mt-0.5 font-editorial text-2xl font-bold tabular-nums text-white">{state.cabinet.length}</p>
          </div>
          <div>
            <p className="text-[#BDB49F]">صناديق مفتوحة</p>
            <p className="mt-0.5 font-editorial text-2xl font-bold tabular-nums text-[#F4D98D]">{boxHistory.length}</p>
          </div>
          <div>
            <p className="text-[#BDB49F]">مفعّلة حاليًا</p>
            <p className="mt-0.5 font-editorial text-2xl font-bold tabular-nums text-[#F3D88B]">{equippedCount}</p>
          </div>
          <div>
            <p className="text-[#BDB49F]">لم تُستخدم بعد</p>
            <p className="mt-0.5 font-editorial text-2xl font-bold tabular-nums text-[#7DD3B4]">{unusedCount}</p>
          </div>
          <div>
            <p className="text-[#BDB49F]">الدورة الحالية</p>
            <p className="mt-0.5 font-editorial text-2xl font-bold tabular-nums text-white">{state.currentCycle}</p>
          </div>
        </div>
      </div>

      {/* Vault vs. MY MYSTERY BOX HISTORY Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E5D7B1] bg-white p-1.5 dark:border-[#2A251A] dark:bg-[#121216]">
        <button
          type="button"
          onClick={() => setActiveView('vault')}
          className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold cursor-pointer transition-colors ${
            activeView === 'vault'
              ? 'bg-[#16130C] text-[#F3D88B] dark:bg-[#D4AF37] dark:text-[#14110A]'
              : 'text-[#574E3E] hover:bg-[#FAF4E5] dark:text-[#BFB5A0] dark:hover:bg-[#1A1710]'
          }`}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">خزانة كنوزي ({state.cabinet.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('box_history')}
          className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold cursor-pointer transition-colors ${
            activeView === 'box_history'
              ? 'bg-[#16130C] text-[#F3D88B] dark:bg-[#D4AF37] dark:text-[#14110A]'
              : 'text-[#574E3E] hover:bg-[#FAF4E5] dark:text-[#BFB5A0] dark:hover:bg-[#1A1710]'
          }`}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">سجل الصناديق ({boxHistory.length})</span>
        </button>
      </div>

      {activeView === 'box_history' && (
        <section className="rounded-2xl border border-[#E5D7B1] bg-white p-5 space-y-4 dark:border-[#2A251A] dark:bg-[#121216]">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFE6CE] pb-3 dark:border-[#242018]">
            <div>
              <h4 className="font-editorial text-xl font-bold">
                سجل الصناديق · MY MYSTERY BOX HISTORY
              </h4>
              <p className="mt-1 text-xs text-[#625947] dark:text-[#B5AC98]">
                يعرض كل صندوق تم فتحه مع معرف مكافأة فريد يمنع صرف نفس المكافأة مرتين.
              </p>
            </div>
            <p className="text-xs font-semibold text-[#8C6A1D] tabular-nums dark:text-[#D4AF37]">
              إجمالي الصناديق المفتوحة: {boxHistory.length.toLocaleString('ar-EG')}
            </p>
          </div>

          {boxHistory.length === 0 ? (
            <div className="py-8 text-center space-y-2 text-xs text-[#625947] dark:text-[#B5AC98]">
              <History className="mx-auto h-9 w-9 text-[#B8A677]" aria-hidden="true" />
              <p className="font-semibold">لم تفتح أي صندوق من صناديق الكنوز الغامضة بعد.</p>
              <p>عند وصولك لأول محطة واختيار صندوقك، سيظهر هنا تلقائيًا بالتاريخ والهدية والمحطة.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFE6CE] dark:divide-[#242018]">
              {boxHistory.map((entry) => {
                const tierMeta = TREASURE_TIERS[entry.giftTier] ?? TREASURE_TIERS.daily;
                return (
                  <div
                    key={entry.historyId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-editorial text-base font-bold">{entry.giftTitleAr}</p>
                      <p className="text-[#625947] dark:text-[#B5AC98] tabular-nums">
                        الصندوق المختار: <strong className="text-[#1A160D] dark:text-[#F3E8C8]">{entry.boxNameAr}</strong>
                        <span aria-hidden="true"> · </span>
                        محطة {entry.milestoneCount.toLocaleString('ar-EG')} تسبيحة
                        <span aria-hidden="true"> · </span>
                        دورة {entry.cycleNumber}
                        {entry.wasPreviouslyOwned ? ' · تكرار معلن' : ' · جديدة'}
                      </p>
                      <p className="text-[11px] text-[#7D7461] dark:text-[#9F9684] tabular-nums">
                        {tierMeta.labelAr} · {GIFT_TYPE_LABELS_AR[entry.giftType]} · تاريخ الفتح:{' '}
                        {new Date(entry.openedAtIso).toLocaleString('ar-EG')}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] text-[#7A715F] dark:text-[#9F9684]">
                      {entry.rewardId.slice(0, 18)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeView === 'vault' && (
        <>
          {/* Search & Classification Bar */}
          <div className="rounded-2xl border border-[#E5D7B1] bg-white p-4 space-y-3 dark:border-[#2A251A] dark:bg-[#121216]">
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="relative sm:col-span-2">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7F66]" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث داخل كنوزك (الاسم، المجموعة، المصدر)..."
                  className="h-10 w-full rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] pr-9 pl-3 text-xs outline-none focus:border-[#C89B2D] dark:border-[#3A3222] dark:bg-[#0D0D10]"
                />
              </label>
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value as 'all' | TreasureTier)}
                className="h-10 rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3 text-xs dark:border-[#3A3222] dark:bg-[#0D0D10]"
              >
                <option value="all">كل المستويات</option>
                {Object.values(TREASURE_TIERS).map((t) => (
                  <option key={t.id} value={t.id}>{t.labelAr}</option>
                ))}
              </select>
              <select
                value={usageFilter}
                onChange={(e) => setUsageFilter(e.target.value as typeof usageFilter)}
                className="h-10 rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3 text-xs dark:border-[#3A3222] dark:bg-[#0D0D10]"
              >
                <option value="all">كل الحالات</option>
                <option value="unused">لم تُستخدم بعد</option>
                <option value="equipped">مستخدمة / مفعّلة حاليًا</option>
                <option value="used">سبق استخدامها</option>
                <option value="previous_cycle">من دورات سابقة</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#8C6A1D] ml-1 dark:text-[#D4AF37]" aria-hidden="true" />
              {(['all', 'visual', 'knowledge', 'motivational', 'media'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTypeFilter(f)}
                  className={`min-h-[34px] rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                    typeFilter === f
                      ? 'border-[#C89B2D] bg-[#16130C] text-[#F3D88B] dark:border-[#D4AF37]'
                      : 'border-[#E5D7B1] text-[#574E3E] dark:border-[#2A251A] dark:text-[#BFB5A0]'
                  }`}
                >
                  {f === 'all' ? 'الكل' : GIFT_TYPE_LABELS_AR[f]}
                </button>
              ))}
            </div>
          </div>

          {/* Vault Items Grid */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E5D7B1] bg-white p-8 text-center space-y-3 dark:border-[#2A251A] dark:bg-[#121216]">
              <Award className="mx-auto h-10 w-10 text-[#B8A677]" aria-hidden="true" />
              <p className="font-editorial text-xl font-bold">
                {state.cabinet.length === 0 ? 'خزانة «كنوزي» بانتظار أول كنز' : 'لا توجد عناصر مطابقة للبحث'}
              </p>
              <p className="text-xs text-[#625947] dark:text-[#B5AC98]">
                {state.cabinet.length === 0
                  ? 'أكمل أول محطة في العداد المركزي لفتح صندوق الكنز واختيار ما يعجبك.'
                  : 'جرّب تغيير الفلتر أو عبارة البحث.'}
              </p>
              {state.cabinet.length === 0 && (
                <button
                  type="button"
                  onClick={onGoCounter}
                  className="inline-flex min-h-[42px] items-center rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#14110A] cursor-pointer"
                >
                  العودة للعداد المركزي
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filtered.map((item) => {
                const Icon = getTreasureTypeIcon(item.type);
                const tierMeta = TREASURE_TIERS[item.tier ?? 'daily'] ?? TREASURE_TIERS.daily;
                const equipped = isClaimedGiftCurrentlyEquipped(state, item);
                const isUnused = (item.usedCount ?? 0) === 0 && !equipped;
                return (
                  <div
                    key={item.claimId}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-5 dark:bg-[#121216] ${tierMeta.borderClass}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className={`inline-flex items-center gap-1.5 font-semibold ${tierMeta.textClass}`}>
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{tierMeta.labelAr}</span>
                        </span>
                        <span className="text-[#756C59] tabular-nums dark:text-[#A49B87]">
                          دورة {item.cycleNumber} · {item.wasPreviouslyOwned ? 'مقتنى سابقًا' : 'جديد'}
                          {equipped
                            ? ' · مفعّلة'
                            : isUnused
                              ? ' · متاحة'
                              : item.downloadKind && item.downloadKind !== 'collectible'
                                ? ' · تم تنزيلها/استخدامها'
                                : ' · سبق استخدامها'}
                        </span>
                      </div>
                      <h4 className="font-editorial text-xl font-bold">{item.giftTitleAr}</h4>
                      <p className="text-xs leading-6 text-[#5E5646] dark:text-[#B9B09C]">{item.giftDescriptionAr}</p>
                      <p className="text-[11px] text-[#7D7461] dark:text-[#9F9684]">
                        {item.boxNameAr ? `الصندوق: ${item.boxNameAr} · ` : ''}
                        {item.collectionNameAr ? `${item.collectionNameAr} · ` : ''}
                        تاريخ الاكتساب: {new Date(item.claimedAtIso).toLocaleDateString('ar-EG')}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D9CAA0] px-3.5 text-xs font-semibold cursor-pointer hover:bg-[#FAF4E5] dark:border-[#3A3222] dark:hover:bg-[#1B1812]"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{item.isCustomizable ? 'معاينة وتخصيص' : 'معاينة وتنزيل'}</span>
                      </button>

                      {item.equipSlot && item.equipValue && (
                        <button
                          type="button"
                          onClick={() => {
                            onPersist(
                              equipped
                                ? unequipVaultCollectible(state, item.equipSlot!)
                                : equipVaultCollectible(state, item.equipSlot!, item.equipValue!),
                            );
                            onNotify(equipped ? 'تمت العودة للوضع الافتراضي.' : `تم تفعيل «${item.giftTitleAr}».`);
                          }}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold cursor-pointer ${
                            equipped
                              ? 'bg-[#12694D] text-white'
                              : 'bg-[#D4AF37] text-[#14110A] hover:bg-[#E7C86B]'
                          }`}
                        >
                          <span>{equipped ? 'مفعّل ✓' : 'تفعيل'}</span>
                        </button>
                      )}

                      {item.actionUrl && !item.equipSlot && (
                        <button
                          type="button"
                          onClick={() => {
                            onPersist(markCabinetGiftUsed(state, item.claimId));
                            onOpenUrl(item.actionUrl);
                          }}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#18150E] px-4 text-xs font-bold text-[#F3D88B] cursor-pointer dark:bg-[#D4AF37] dark:text-[#14110A]"
                        >
                          <span>{item.actionLabelAr}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {previewItem && (
        <TreasurePreviewModal
          item={previewItem}
          state={state}
          defaultRecipientName={defaultRecipientName}
          mode="cabinet"
          onClose={() => setPreviewItem(null)}
          onPersist={onPersist}
          onOpenUrl={onOpenUrl}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
