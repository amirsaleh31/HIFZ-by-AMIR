import { Eye, EyeOff, Gift, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_DHIKR_GIFTS_CATALOG,
  deleteDhikrGiftAdmin,
  DHIKR_THEMES,
  fetchDhikrGiftsCatalog,
  GIFT_TYPE_LABELS_AR,
  isSafeGiftUrl,
  loadLocalTasbihState,
  RIGHTS_STATUS_LABELS_AR,
  saveDhikrGiftAdmin,
  type DhikrGiftCatalogItem,
  type DhikrGiftRightsStatus,
  type DhikrGiftType,
  type DhikrThemeId,
} from '../../lib/dhikr-tasbih-engine';
import {
  ALL_WALLPAPER_STYLES,
  EQUIP_SLOT_LABELS_AR,
  TREASURE_TIERS,
  VAULT_STATUS_LABELS_AR,
  WALLPAPER_STYLE_LABELS_AR,
  type TreasureTier,
  type VaultContentStatus,
  type VaultDownloadKind,
  type VaultEquipSlot,
  type VaultWallpaperStyle,
} from '../../lib/treasure-vault-assets';
import {
  createDefaultMysteryBoxConfig,
  DEFAULT_MYSTERY_BOX_DESIGNS,
  fetchMysteryBoxConfig,
  getResolvedMysteryBoxes,
  saveMysteryBoxConfigAdmin,
  type MysteryBoxAdminConfig,
  type MysteryBoxNonRepeatPolicy,
} from '../../lib/mystery-boxes';
import { MysteryBoxArtwork } from '../dhikr/MysteryTreasureBoxes';
import { buildPreviewSvgForTreasure, svgToSafeUri } from '../dhikr/TreasureVaultCabinet';
import { CollectibleMiniPreview } from '../dhikr/RoyalTasbihViews';

const DOWNLOAD_KIND_LABELS_AR: Record<VaultDownloadKind, string> = {
  wallpaper_mobile: 'خلفية هاتف',
  wallpaper_desktop: 'خلفية حاسوب',
  art_panel: 'لوحة فنية',
  geometry_design: 'تصميم هندسي',
  verified_dhikr_card: 'بطاقة ذكر موثق',
  certificate: 'شهادة قابلة للتخصيص',
  wallpaper_pack: 'باقة خلفيات (3 مقاسات)',
  seerah_card: 'بطاقة سيرة',
  library_reference: 'مرجع مكتبة',
  media_link: 'وسائط / صوت مرخص',
  collectible: 'مقتنى داخل التطبيق',
};

interface DhikrGiftsAdminPanelProps {
  adminUid: string;
}

const EMPTY_FORM: DhikrGiftCatalogItem = {
  id: '',
  titleAr: '',
  descriptionAr: '',
  type: 'knowledge',
  tier: 'daily',
  collectionNameAr: 'المجموعة اليومية',
  status: 'published',
  categoryAr: 'المكتبة والمعرفة',
  sourceLabelAr: 'قسم داخلي — HIFZ by AMIR',
  rightsStatus: 'internal_platform',
  actionUrl: '#/library',
  actionLabelAr: 'افتح الهدية',
  accentHex: '#D4AF37',
  downloadKind: 'library_reference',
  verifiedRefId: '',
  isCustomizable: false,
  active: true,
};

export function DhikrGiftsAdminPanel({ adminUid }: DhikrGiftsAdminPanelProps) {
  const [items, setItems] = useState<DhikrGiftCatalogItem[]>([...DEFAULT_DHIKR_GIFTS_CATALOG]);
  const [catalogSource, setCatalogSource] = useState<'cloud_merged' | 'local_fallback'>('local_fallback');
  const [typeFilter, setTypeFilter] = useState<'all' | DhikrGiftType>('all');
  const [tierFilter, setTierFilter] = useState<'all' | TreasureTier>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VaultContentStatus>('all');
  const [form, setForm] = useState<DhikrGiftCatalogItem>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [mysteryConfig, setMysteryConfig] = useState<MysteryBoxAdminConfig>(() => createDefaultMysteryBoxConfig());
  const [mysterySource, setMysterySource] = useState<'cloud' | 'local_fallback'>('local_fallback');
  const [mysterySaving, setMysterySaving] = useState(false);
  const [mysteryFeedback, setMysteryFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [milestoneTargetInput, setMilestoneTargetInput] = useState('20');
  const [adminTab, setAdminTab] = useState<'catalog' | 'mystery_boxes'>('catalog');

  const localAdminAudit = useMemo(() => {
    const st = loadLocalTasbihState(adminUid);
    return {
      history: st.mysteryBoxHistory ?? [],
      duplicates: st.mysteryBoxDuplicateAttempts ?? [],
    };
  }, [adminUid]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [res, mRes] = await Promise.all([fetchDhikrGiftsCatalog(), fetchMysteryBoxConfig()]);
      setItems(res.items);
      setCatalogSource(res.source);
      setMysteryConfig(mRes.config);
      setMysterySource(mRes.source);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const handleSaveMysteryConfig = async () => {
    setMysteryFeedback(null);
    setMysterySaving(true);
    try {
      const res = await saveMysteryBoxConfigAdmin(adminUid, mysteryConfig);
      if (!res.ok) {
        setMysteryFeedback({ ok: false, text: res.errorAr ?? 'تعذر حفظ إعدادات الصناديق.' });
        return;
      }
      setMysterySource('cloud');
      setMysteryFeedback({ ok: true, text: 'تم حفظ إعدادات الصناديق الغامضة في السحابة بنجاح.' });
    } finally {
      setMysterySaving(false);
    }
  };

  const toggleMilestoneGift = (milestoneKey: string, giftId: string) => {
    setMysteryConfig((prev) => {
      const current = new Set(prev.eligibleGiftIdsByMilestone[milestoneKey] ?? []);
      if (current.has(giftId)) current.delete(giftId);
      else current.add(giftId);
      const nextMap = { ...prev.eligibleGiftIdsByMilestone };
      if (current.size === 0) delete nextMap[milestoneKey];
      else nextMap[milestoneKey] = Array.from(current);
      return { ...prev, eligibleGiftIdsByMilestone: nextMap };
    });
  };

  const toggleExcludedGift = (giftId: string) => {
    setMysteryConfig((prev) => {
      const set = new Set(prev.excludedGiftIds);
      if (set.has(giftId)) set.delete(giftId);
      else set.add(giftId);
      return { ...prev, excludedGiftIds: Array.from(set) };
    });
  };

  const filteredItems = useMemo(() => {
    return items.filter((g) => {
      if (typeFilter !== 'all' && g.type !== typeFilter) return false;
      if (tierFilter !== 'all' && (g.tier ?? 'daily') !== tierFilter) return false;
      const itemStatus: VaultContentStatus = g.status ?? (g.active ? 'published' : 'hidden');
      if (statusFilter !== 'all' && itemStatus !== statusFilter) return false;
      return true;
    });
  }, [items, typeFilter, tierFilter, statusFilter]);

  const adminLivePreviewSvg = useMemo(() => {
    if (!form.titleAr.trim() && !form.wallpaperStyle && !form.verifiedRefId) return null;
    return buildPreviewSvgForTreasure(
      { ...form, id: editingId || form.id || 'preview_draft', titleAr: form.titleAr.trim() || 'معاينة التصميم' },
      {
        orientation:
          form.downloadKind === 'wallpaper_desktop'
            ? 'desktop'
            : form.downloadKind === 'art_panel' || form.downloadKind === 'geometry_design'
              ? 'square'
              : 'mobile',
        recipientName: 'معاينة المشرف',
        includeName: false,
        paletteId: 'royal-gold',
        milestoneCount: 100,
        activeTitleAr: form.unlockTitleAr || 'المثابر',
      },
    );
  }, [form, editingId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (form.titleAr.trim().length < 2) {
      setFeedback({ ok: false, text: 'يرجى إدخال عنوان واضح للهدية (حرفان على الأقل).' });
      return;
    }
    if (!isSafeGiftUrl(form.actionUrl)) {
      setFeedback({
        ok: false,
        text: 'الرابط غير آمن أو غير مسموح به. يُسمح فقط بمسار داخلي يبدأ بـ #/ أو رابط https:// موثق أو ترك الحقل فارغًا للخلفيات المولّدة.',
      });
      return;
    }

    const statusToSave: VaultContentStatus = form.status ?? (form.active ? 'published' : 'hidden');
    if (form.rightsStatus === 'needs_review' && statusToSave === 'published') {
      setFeedback({
        ok: false,
        text: 'لا يمكن نشر هدية بحالة حقوق «قيد المراجعة». اختر «قيد المراجعة» أو «مخفي» إلى أن تُعتمد بشريًا.',
      });
      return;
    }

    const idToUse =
      editingId ||
      form.id.trim() ||
      `gift_${form.type.slice(0, 3)}_${Date.now().toString(36)}`;

    setSaving(true);
    try {
      const res = await saveDhikrGiftAdmin(adminUid, {
        ...form,
        id: idToUse,
        status: statusToSave,
        active: statusToSave === 'published',
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.errorAr ?? 'تعذر حفظ الكنز في Firestore.' });
        return;
      }
      setFeedback({ ok: true, text: `تم حفظ «${form.titleAr}» في السحابة بنجاح.` });
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadCatalog();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: DhikrGiftCatalogItem) => {
    setFeedback(null);
    const nextActive = !item.active;
    if (nextActive && item.rightsStatus === 'needs_review') {
      setFeedback({
        ok: false,
        text: 'لا يمكن تفعيل نشر هدية حالتها «قيد المراجعة». حدّث حالة الحقوق بعد المراجعة البشرية أولًا.',
      });
      return;
    }
    const res = await saveDhikrGiftAdmin(adminUid, {
      ...item,
      active: nextActive,
      status: nextActive ? 'published' : 'hidden',
    });
    if (!res.ok) {
      setFeedback({ ok: false, text: res.errorAr ?? 'تعذر تحديث حالة الكنز.' });
      return;
    }
    setFeedback({
      ok: true,
      text: nextActive ? `أُعيد نشر «${item.titleAr}».` : `تم إخفاء «${item.titleAr}» عن المستخدمين.`,
    });
    await loadCatalog();
  };

  const handleDelete = async (item: DhikrGiftCatalogItem) => {
    setFeedback(null);
    const res = await deleteDhikrGiftAdmin(item.id);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.errorAr ?? 'تعذر حذف الهدية من Firestore.' });
      return;
    }
    setFeedback({
      ok: true,
      text: item.isBuiltIn
        ? `تم حذف التخصيص السحابي لـ «${item.titleAr}» (يعود للأصل المدمج — استخدم «إخفاء» لإخفائه نهائيًا).`
        : `تم حذف «${item.titleAr}» بنجاح.`,
    });
    await loadCatalog();
  };

  return (
    <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
        <div>
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            <Gift className="h-5 w-5 text-[#9A6E1B]" aria-hidden="true" />
            <span>إدارة كتالوج خزانة الكنوز (HIFZ TREASURE VAULT)</span>
          </h2>
          <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
            إضافة، تعديل، إخفاء/إظهار، وحذف الهدايا داخل المجموعة السحابية{' '}
            <span className="font-mono">dhikr_gifts_catalog</span>. الكتابة مقيدة بالمشرف المعتمد فقط في قواعد Firestore.
            {catalogSource === 'local_fallback'
              ? ' (تعرض القائمة الآن الكتالوج المدمج بانتظار نشر القواعد الجديدة).'
              : ' (متزامن مع Firestore).'}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadCatalog()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3 text-xs font-semibold cursor-pointer hover:bg-[#F1F5FA] dark:border-[#2B4469] dark:hover:bg-[#142640]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>تحديث القائمة</span>
        </button>
      </div>

      {/* Tab switcher: Treasure Catalog vs Mystery Boxes */}
      <div className="mt-4 flex flex-wrap gap-2 border-b border-[#E4EAF3] pb-3 dark:border-[#182942]">
        <button
          type="button"
          onClick={() => setAdminTab('catalog')}
          className={`min-h-[38px] rounded-lg px-4 text-xs font-bold cursor-pointer ${
            adminTab === 'catalog'
              ? 'bg-[#102A43] text-white dark:bg-[#D4AF37] dark:text-[#14110A]'
              : 'border border-[#C5D0E0] text-[#52667D] dark:border-[#2B4469] dark:text-[#94A9C4]'
          }`}
        >
          كتالوج الكنوز ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('mystery_boxes')}
          className={`min-h-[38px] rounded-lg px-4 text-xs font-bold cursor-pointer ${
            adminTab === 'mystery_boxes'
              ? 'bg-[#102A43] text-white dark:bg-[#D4AF37] dark:text-[#14110A]'
              : 'border border-[#C5D0E0] text-[#52667D] dark:border-[#2B4469] dark:text-[#94A9C4]'
          }`}
        >
          إدارة الصناديق الغامضة (5 صناديق)
        </button>
      </div>

      {adminTab === 'mystery_boxes' && (
        <div className="mt-5 space-y-6">
          <div className="grid gap-4 rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 sm:grid-cols-2 dark:border-[#182942] dark:bg-[#0B1728]">
            <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={mysteryConfig.enabled}
                onChange={(e) => setMysteryConfig({ ...mysteryConfig, enabled: e.target.checked })}
                className="h-4 w-4 accent-[#9A6E1B]"
              />
              <span>تفعيل نظام الصناديق الخمسة الغامضة (عند الإيقاف يعود النظام للصندوق الكلاسيكي)</span>
            </label>

            <label className="block text-xs font-medium">
              <span>سياسة عدم التكرار</span>
              <select
                value={mysteryConfig.nonRepeatPolicy}
                onChange={(e) =>
                  setMysteryConfig({
                    ...mysteryConfig,
                    nonRepeatPolicy: e.target.value as MysteryBoxNonRepeatPolicy,
                  })
                }
                className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
              >
                <option value="strict_cycle">منع التكرار تمامًا ضمن الدورة الواحدة (موصى به)</option>
                <option value="allow_repeat_marked">السماح بتكرار معلن بوضوح بعد نفاد الهدايا الجديدة</option>
              </select>
            </label>
          </div>

          {/* 5 Mystery Boxes Live Preview & Label Editor */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              معاينة وتحرير الصناديق الخمسة (متساوية الفرص دائمًا)
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {getResolvedMysteryBoxes(mysteryConfig).map((box) => {
                const base = DEFAULT_MYSTERY_BOX_DESIGNS.find((d) => d.id === box.id)!;
                return (
                  <div
                    key={box.id}
                    className="rounded-xl border border-[#D4AF37]/35 bg-[#0F0D09] p-3 text-[#F7EFD8] space-y-2"
                  >
                    <MysteryBoxArtwork box={box} state="sealed" compact effectsEnabled={false} />
                    <p className="text-[10px] font-mono text-[#BFB59F] text-center">{base.englishName}</p>
                    <input
                      type="text"
                      maxLength={60}
                      value={mysteryConfig.boxNamesAr[box.id] ?? box.arabicName}
                      onChange={(e) =>
                        setMysteryConfig({
                          ...mysteryConfig,
                          boxNamesAr: { ...mysteryConfig.boxNamesAr, [box.id]: e.target.value },
                        })
                      }
                      aria-label={`الاسم العربي لـ ${base.englishName}`}
                      className="h-8 w-full rounded-lg border border-white/15 bg-black/40 px-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      maxLength={100}
                      value={mysteryConfig.boxSubtitlesAr[box.id] ?? box.subtitleAr}
                      onChange={(e) =>
                        setMysteryConfig({
                          ...mysteryConfig,
                          boxSubtitlesAr: { ...mysteryConfig.boxSubtitlesAr, [box.id]: e.target.value },
                        })
                      }
                      aria-label={`وصف ${base.englishName}`}
                      className="h-8 w-full rounded-lg border border-white/15 bg-black/40 px-2 text-[11px] text-[#E5DFCF]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Per-milestone eligibility & global exclusions */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E4EAF3] p-4 space-y-3 dark:border-[#182942]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold">الهدايا المؤهلة لمحطة محددة</h4>
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <span>رقم المحطة:</span>
                  <input
                    type="number"
                    min={1}
                    max={1000000}
                    value={milestoneTargetInput}
                    onChange={(e) => setMilestoneTargetInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 7))}
                    className="h-8 w-24 rounded-lg border border-[#C5D0E0] bg-white px-2 text-xs tabular-nums dark:border-[#2B4469] dark:bg-[#0E1C31]"
                  />
                </label>
              </div>
              <p className="text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                ترك القائمة فارغة يعني أن جميع الهدايا النشطة والمنشورة مؤهلة بالتساوي. المحدد حاليًا للمحطة{' '}
                {milestoneTargetInput || '—'}:{' '}
                {(mysteryConfig.eligibleGiftIdsByMilestone[milestoneTargetInput] ?? []).length}
              </p>
              <div className="max-h-48 divide-y divide-[#E4EAF3] overflow-y-auto rounded-lg border border-[#E4EAF3] dark:divide-[#182942] dark:border-[#182942]">
                {items.map((g) => {
                  const checked = (mysteryConfig.eligibleGiftIdsByMilestone[milestoneTargetInput] ?? []).includes(g.id);
                  return (
                    <label
                      key={g.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] cursor-pointer hover:bg-[#F8FAFC] dark:hover:bg-[#102037]"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!milestoneTargetInput}
                          onChange={() => milestoneTargetInput && toggleMilestoneGift(milestoneTargetInput, g.id)}
                        />
                        <span className="truncate font-medium">{g.titleAr}</span>
                      </span>
                      <span className="text-[#52667D] shrink-0 dark:text-[#94A9C4]">
                        {TREASURE_TIERS[g.tier ?? 'daily']?.labelAr}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#E4EAF3] p-4 space-y-3 dark:border-[#182942]">
              <h4 className="text-xs font-bold">
                استبعاد هدايا من السحب العشوائي ({mysteryConfig.excludedGiftIds.length})
              </h4>
              <p className="text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                الاستبعاد يمنع ظهور الهدية في السحوبات القادمة فقط، ولا يحذفها من خزائن المستخدمين الذين حصلوا عليها سابقًا.
              </p>
              <div className="max-h-48 divide-y divide-[#E4EAF3] overflow-y-auto rounded-lg border border-[#E4EAF3] dark:divide-[#182942] dark:border-[#182942]">
                {items.map((g) => {
                  const excluded = mysteryConfig.excludedGiftIds.includes(g.id);
                  return (
                    <label
                      key={g.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] cursor-pointer hover:bg-[#F8FAFC] dark:hover:bg-[#102037]"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={excluded}
                          onChange={() => toggleExcludedGift(g.id)}
                        />
                        <span className="truncate font-medium">{g.titleAr}</span>
                      </span>
                      <span className="text-[#52667D] shrink-0 dark:text-[#94A9C4]">
                        {excluded ? 'مستبعدة' : 'مؤهلة'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#182942] dark:bg-[#0B1728]">
            <p className="text-[11px] text-[#52667D] dark:text-[#94A9C4]">
              المصدر الحالي: {mysterySource === 'cloud' ? 'Firestore (متزامن)' : 'الإعداد الافتراضي / المحلي (بانتظار نشر قواعد dhikr_mystery_boxes_config)'}.
            </p>
            <button
              type="button"
              disabled={mysterySaving}
              onClick={() => void handleSaveMysteryConfig()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#12694D] px-5 text-xs font-bold text-white cursor-pointer hover:bg-[#0D523C] disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{mysterySaving ? 'جارٍ الحفظ...' : 'حفظ إعدادات الصناديق'}</span>
            </button>
          </div>

          {mysteryFeedback && (
            <p
              className={`rounded-lg border px-4 py-2.5 text-xs ${
                mysteryFeedback.ok
                  ? 'border-[#12694D]/30 bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0]/30 dark:bg-[#172822] dark:text-[#A7DEC9]'
                  : 'border-red-300/70 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200'
              }`}
            >
              {mysteryFeedback.text}
            </p>
          )}

          {/* Privacy-safe Local Distribution & Duplicate-Claim Audit Preview */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E4EAF3] p-4 space-y-2 text-xs dark:border-[#182942]">
              <h4 className="font-bold">سجل التوزيع المحلي على هذا الجهاز فقط — حساب المشرف ({localAdminAudit.history.length})</h4>
              <p className="text-[10px] text-[#52667D] dark:text-[#94A9C4]">
                ملاحظة خصوصية: هذا العرض محلي فقط ولا يمثّل إحصاءات عامة لجميع مستخدمي المنصة.
              </p>
              {localAdminAudit.history.length === 0 ? (
                <p className="text-[#52667D] dark:text-[#94A9C4]">لا توجد عمليات فتح صناديق مسجلة على هذا الجهاز بعد.</p>
              ) : (
                <div className="max-h-40 divide-y divide-[#E4EAF3] overflow-y-auto dark:divide-[#182942]">
                  {localAdminAudit.history.slice(0, 15).map((h) => (
                    <div key={h.historyId} className="py-2 text-[11px]">
                      <strong>{h.giftTitleAr}</strong> · {h.boxNameAr} · محطة {h.milestoneCount}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-xl border border-[#E4EAF3] p-4 space-y-2 text-xs dark:border-[#182942]">
              <h4 className="font-bold">محاولات الصرف المكرر الممنوعة ({localAdminAudit.duplicates.length})</h4>
              {localAdminAudit.duplicates.length === 0 ? (
                <p className="text-[#52667D] dark:text-[#94A9C4]">لم تُرصد أي محاولات صرف مكرر على هذا الجهاز.</p>
              ) : (
                <div className="max-h-40 divide-y divide-[#E4EAF3] overflow-y-auto dark:divide-[#182942]">
                  {localAdminAudit.duplicates.slice(0, 15).map((d) => (
                    <div key={d.id} className="py-2 text-[11px]">
                      <span className="font-mono">{d.boxId}</span> — {d.reasonAr}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {adminTab === 'catalog' && (
        <>
      {/* Add / Edit Form */}
      <form onSubmit={handleSave} className="mt-5 grid gap-3 rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-[#182942] dark:bg-[#0B1728]">
        <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            <Plus className="h-4 w-4 text-[#9A6E1B]" aria-hidden="true" />
            <span>{editingId ? `تعديل الهدية: ${editingId}` : 'إضافة هدية جديدة'}</span>
          </p>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs font-semibold text-[#52667D] cursor-pointer hover:underline dark:text-[#94A9C4]"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <label className="block text-xs font-medium">
          <span>عنوان الهدية *</span>
          <input
            type="text"
            maxLength={120}
            required
            value={form.titleAr}
            onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </label>

        <label className="block text-xs font-medium">
          <span>النوع</span>
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as DhikrGiftType })}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            {Object.entries(GIFT_TYPE_LABELS_AR).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium">
          <span>حالة الحقوق</span>
          <select
            value={form.rightsStatus}
            onChange={(e) => setForm({ ...form, rightsStatus: e.target.value as DhikrGiftRightsStatus })}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            {Object.entries(RIGHTS_STATUS_LABELS_AR).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium">
          <span>التصنيف</span>
          <input
            type="text"
            maxLength={60}
            value={form.categoryAr}
            onChange={(e) => setForm({ ...form, categoryAr: e.target.value })}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </label>

        <label className="block text-xs font-medium">
          <span>المصدر / المرجع</span>
          <input
            type="text"
            maxLength={120}
            value={form.sourceLabelAr}
            onChange={(e) => setForm({ ...form, sourceLabelAr: e.target.value })}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </label>

        <label className="block text-xs font-medium">
          <span>الرابط الآمن (#/ مسار داخلي أو https:// أو فارغ)</span>
          <input
            type="text"
            maxLength={400}
            value={form.actionUrl}
            onChange={(e) => setForm({ ...form, actionUrl: e.target.value })}
            placeholder="#/library أو https://..."
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs font-mono dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </label>

        <label className="block text-xs font-medium">
          <span>المستوى (الفئة الجمالية)</span>
          <select
            value={form.tier ?? 'daily'}
            onChange={(e) => setForm({ ...form, tier: e.target.value as TreasureTier })}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            {Object.values(TREASURE_TIERS).map((t) => (
              <option key={t.id} value={t.id}>{t.labelAr}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium">
          <span>حالة النشر</span>
          <select
            value={form.status ?? (form.active ? 'published' : 'hidden')}
            onChange={(e) => {
              const st = e.target.value as VaultContentStatus;
              setForm({ ...form, status: st, active: st === 'published' });
            }}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            {Object.entries(VAULT_STATUS_LABELS_AR).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium">
          <span>اسم المجموعة</span>
          <input
            type="text"
            maxLength={80}
            value={form.collectionNameAr ?? ''}
            onChange={(e) => setForm({ ...form, collectionNameAr: e.target.value })}
            placeholder="مثال: المجموعة الملكية"
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </label>

        <label className="block text-xs font-medium">
          <span>نوع الملف / المحتوى</span>
          <select
            value={form.downloadKind ?? 'library_reference'}
            onChange={(e) => setForm({ ...form, downloadKind: e.target.value as VaultDownloadKind })}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            {Object.entries(DOWNLOAD_KIND_LABELS_AR).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium">
          <span>موضع التفعيل (للمقتنيات فقط)</span>
          <select
            value={form.equipSlot ?? ''}
            onChange={(e) =>
              setForm({
                ...form,
                equipSlot: (e.target.value || undefined) as VaultEquipSlot | undefined,
              })
            }
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            <option value="">بدون (هدية قابلة للتنزيل أو الفتح)</option>
            {Object.entries(EQUIP_SLOT_LABELS_AR).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium">
          <span>قيمة المقتنى أو معرف المرجع الموثق</span>
          <input
            type="text"
            maxLength={80}
            value={form.equipSlot ? (form.equipValue ?? '') : (form.verifiedRefId ?? '')}
            onChange={(e) =>
              setForm(
                form.equipSlot
                  ? { ...form, equipValue: e.target.value }
                  : { ...form, verifiedRefId: e.target.value },
              )
            }
            placeholder={form.equipSlot ? 'مثال: octagonal-medallion' : 'مثال: dh-v-sayyid-istighfar'}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs font-mono dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </label>

        <label className="block text-xs font-medium">
          <span>نمط الزخرفة / الخلفية (wallpaperStyle)</span>
          <select
            value={form.wallpaperStyle ?? ''}
            onChange={(e) =>
              setForm({
                ...form,
                wallpaperStyle: (e.target.value || undefined) as VaultWallpaperStyle | undefined,
              })
            }
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            <option value="">بدون / افتراضي</option>
            {ALL_WALLPAPER_STYLES.map((st) => (
              <option key={st} value={st}>
                {WALLPAPER_STYLE_LABELS_AR[st]} ({st})
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium">
          <span>الثيم المفتح (unlockThemeId)</span>
          <select
            value={form.unlockThemeId ?? ''}
            onChange={(e) =>
              setForm({
                ...form,
                unlockThemeId: (e.target.value || undefined) as DhikrThemeId | undefined,
              })
            }
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          >
            <option value="">لا يفتح ثيمًا</option>
            {Object.values(DHIKR_THEMES).map((t) => (
              <option key={t.id} value={t.id}>{t.nameAr}</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium">
          <span>اللقب التحفيزي (unlockTitleAr)</span>
          <input
            type="text"
            maxLength={40}
            value={form.unlockTitleAr ?? ''}
            onChange={(e) => setForm({ ...form, unlockTitleAr: e.target.value || undefined })}
            placeholder="مثال: رفيق السكينة"
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </label>

        {form.downloadKind === 'wallpaper_pack' && (
          <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-[#DCE3EE] bg-white p-3 space-y-2 text-xs dark:border-[#243B5A] dark:bg-[#0E1C31]">
            <p className="font-semibold">أنماط الباقة (اختر حتى 3 تصاميم — packStyles):</p>
            <div className="flex flex-wrap gap-2">
              {ALL_WALLPAPER_STYLES.map((st) => {
                const selected = (form.packStyles ?? []).includes(st);
                return (
                  <label key={st} className="inline-flex items-center gap-1.5 cursor-pointer rounded border border-[#C5D0E0] px-2 py-1 text-[11px] dark:border-[#2B4469]">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => {
                        const cur = new Set(form.packStyles ?? []);
                        if (cur.has(st)) cur.delete(st);
                        else if (cur.size < 3) cur.add(st);
                        setForm({ ...form, packStyles: Array.from(cur) });
                      }}
                    />
                    <span>{WALLPAPER_STYLE_LABELS_AR[st]}</span>
                  </label>
                );
              })}
            </div>
            <p className="text-[10px] text-[#52667D] dark:text-[#94A9C4]">
              المحدد: {(form.packStyles ?? []).length} / 3 — يتطلب نشر القواعد المحدثة لحفظ packStyles سحابيًا.
            </p>
          </div>
        )}

        <label className="block text-xs font-medium sm:col-span-2">
          <span>وصف مختصر</span>
          <input
            type="text"
            maxLength={400}
            value={form.descriptionAr}
            onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
            className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
          />
        </label>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex items-center gap-2 text-xs font-medium h-9">
            <input
              type="checkbox"
              checked={Boolean(form.isCustomizable)}
              onChange={(e) => setForm({ ...form, isCustomizable: e.target.checked })}
              className="h-4 w-4"
            />
            <span>قابل للتخصيص</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#12694D] px-4 text-xs font-bold text-white cursor-pointer hover:bg-[#0D523C] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'جارٍ الحفظ...' : 'حفظ الكنز'}</span>
          </button>
        </div>

        {(adminLivePreviewSvg || (form.equipSlot && form.equipValue)) && (
          <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-[#D4AF37]/35 bg-[#0F0D09] p-4 text-center space-y-2">
            <p className="text-[11px] font-semibold text-[#F4D98D]">معاينة حية قبل الحفظ / النشر</p>
            {form.equipSlot && form.equipValue && (
              <CollectibleMiniPreview
                slot={form.equipSlot}
                value={form.equipValue}
                accentHex={form.accentHex ?? '#D4AF37'}
              />
            )}
            {adminLivePreviewSvg && (
              <img
                src={svgToSafeUri(adminLivePreviewSvg)}
                alt="معاينة التصميم قبل الحفظ"
                className="mx-auto max-h-[220px] w-auto rounded-lg border border-[#D4AF37]/25"
              />
            )}
          </div>
        )}
      </form>

      {feedback && (
        <p
          className={`mt-3 rounded-lg border px-4 py-2.5 text-xs ${
            feedback.ok
              ? 'border-[#12694D]/30 bg-[#EAF4EF] text-[#0D523C] dark:border-[#5CC4A0]/30 dark:bg-[#172822] dark:text-[#A7DEC9]'
              : 'border-red-300/70 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* Filter Bar */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(['all', 'visual', 'knowledge', 'motivational', 'media'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setTypeFilter(f)}
            className={`min-h-[34px] rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
              typeFilter === f
                ? 'border-[#102A43] bg-[#102A43] text-white dark:border-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#14110A]'
                : 'border-[#DCE3EE] text-[#52667D] dark:border-[#243B5A] dark:text-[#94A9C4]'
            }`}
          >
            {f === 'all' ? `الكل (${items.length})` : GIFT_TYPE_LABELS_AR[f]}
          </button>
        ))}

        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value as 'all' | TreasureTier)}
          className="h-[34px] rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
        >
          <option value="all">كل المستويات</option>
          {Object.values(TREASURE_TIERS).map((t) => (
            <option key={t.id} value={t.id}>{t.labelAr}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | VaultContentStatus)}
          className="h-[34px] rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
        >
          <option value="all">كل الحالات</option>
          {Object.entries(VAULT_STATUS_LABELS_AR).map(([val, label]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>
      </div>

      {/* Catalog List */}
      <div className="mt-4 max-h-[420px] divide-y divide-[#E4EAF3] overflow-y-auto rounded-xl border border-[#E4EAF3] dark:divide-[#182942] dark:border-[#182942]">
        {filteredItems.map((item) => {
          const itemStatus: VaultContentStatus = item.status ?? (item.active ? 'published' : 'hidden');
          const tierMeta = TREASURE_TIERS[item.tier ?? 'daily'] ?? TREASURE_TIERS.daily;
          return (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">{item.titleAr}</span>
                <span className={`text-[11px] font-semibold ${tierMeta.textClass}`}>{tierMeta.labelAr}</span>
                <span className="text-[11px] text-[#52667D] dark:text-[#94A9C4]">{GIFT_TYPE_LABELS_AR[item.type]}</span>
                {itemStatus !== 'published' && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                    {VAULT_STATUS_LABELS_AR[itemStatus]}
                  </span>
                )}
              </div>
              <p className="text-[#52667D] dark:text-[#94A9C4]">
                {item.collectionNameAr ? `${item.collectionNameAr} · ` : ''}
                المصدر: {item.sourceLabelAr} · {RIGHTS_STATUS_LABELS_AR[item.rightsStatus]}
                {item.actionUrl ? ` · ${item.actionUrl}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingId(item.id);
                  setForm({ ...item });
                }}
                className="min-h-[34px] rounded-lg border border-[#C5D0E0] px-2.5 text-xs cursor-pointer dark:border-[#2B4469]"
              >
                تعديل
              </button>
              <button
                type="button"
                onClick={() => void handleToggleActive(item)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#C5D0E0] px-2.5 text-xs cursor-pointer dark:border-[#2B4469]"
              >
                {item.active ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{item.active ? 'إخفاء' : 'إظهار'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(item)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-300/70 px-2.5 text-xs text-red-700 cursor-pointer dark:border-red-900/60 dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>حذف</span>
              </button>
            </div>
          </div>
          );
        })}
      </div>
        </>
      )}
    </section>
  );
}
