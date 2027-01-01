import { Eye, EyeOff, Gift, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_DHIKR_GIFTS_CATALOG,
  deleteDhikrGiftAdmin,
  fetchDhikrGiftsCatalog,
  GIFT_TYPE_LABELS_AR,
  isSafeGiftUrl,
  RIGHTS_STATUS_LABELS_AR,
  saveDhikrGiftAdmin,
  type DhikrGiftCatalogItem,
  type DhikrGiftRightsStatus,
  type DhikrGiftType,
} from '../../lib/dhikr-tasbih-engine';
import {
  EQUIP_SLOT_LABELS_AR,
  TREASURE_TIERS,
  VAULT_STATUS_LABELS_AR,
  type TreasureTier,
  type VaultContentStatus,
  type VaultDownloadKind,
  type VaultEquipSlot,
} from '../../lib/treasure-vault-assets';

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

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchDhikrGiftsCatalog();
      setItems(res.items);
      setCatalogSource(res.source);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const filteredItems = useMemo(() => {
    return items.filter((g) => {
      if (typeFilter !== 'all' && g.type !== typeFilter) return false;
      if (tierFilter !== 'all' && (g.tier ?? 'daily') !== tierFilter) return false;
      const itemStatus: VaultContentStatus = g.status ?? (g.active ? 'published' : 'hidden');
      if (statusFilter !== 'all' && itemStatus !== statusFilter) return false;
      return true;
    });
  }, [items, typeFilter, tierFilter, statusFilter]);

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

    const idToUse =
      editingId ||
      form.id.trim() ||
      `gift_${form.type.slice(0, 3)}_${Date.now().toString(36)}`;

    setSaving(true);
    try {
      const statusToSave: VaultContentStatus = form.status ?? (form.active ? 'published' : 'hidden');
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
    </section>
  );
}
