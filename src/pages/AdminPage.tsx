import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, Clock, History, Lock, ShieldAlert, UserPlus, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdhkarAutoPublishPanel } from '../components/admin/AdhkarAutoPublishPanel';
import { DhikrGiftsAdminPanel } from '../components/admin/DhikrGiftsAdminPanel';
import { useAuth } from '../context/AuthContext';
import {
  buildGovernedCatalog,
  fetchContentReviewDecisions,
  fetchContentReviewHistory,
  getEffectiveContentStatus,
  GOVERNED_CATEGORY_LABELS_AR,
  REVIEW_STATUS_LABELS_AR,
  saveContentReviewDecision,
  type ContentReviewDecision,
  type GovernedCatalogEntry,
  type GovernedCategory,
  type ReviewHistoryAuditDoc,
} from '../lib/content-governance';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';
import { ROLE_LABELS_AR, validateStaffRoleAssignment } from '../lib/rbac';
import type { ReviewStatus } from '../types/kids';

interface StaffRoleRow {
  uid: string;
  role: 'scholar_reviewer' | 'researcher' | 'teacher';
  active: boolean;
  note?: string;
}

interface HealthStatus {
  verified: boolean;
  sourceName?: string;
  version?: string;
  surahCount?: number;
  totalAyahs?: number;
  rawFileSha256?: string;
  bundleSha256?: string;
  humanSpecialistReviewStatus?: string;
  services?: { geminiConfigured: boolean };
}

export interface AdminPortalAccess {
  allowed: boolean;
  canManagePlatform: boolean;
  canReviewContent: boolean;
  canViewHistory: boolean;
  portalTitleAr: string;
  roleLabelAr: string;
}

/** Pure RBAC view resolver for AdminPage / Review Portal. */
export function getAdminPortalAccess(params: {
  isAdmin: boolean;
  staffRole?: string | null;
}): AdminPortalAccess {
  if (params.isAdmin) {
    return {
      allowed: true,
      canManagePlatform: true,
      canReviewContent: true,
      canViewHistory: true,
      portalTitleAr: 'إدارة المنصة واعتماد المحتوى الديني',
      roleLabelAr: ROLE_LABELS_AR.super_admin,
    };
  }
  if (params.staffRole === 'scholar_reviewer') {
    return {
      allowed: true,
      canManagePlatform: false,
      canReviewContent: true,
      canViewHistory: true,
      portalTitleAr: 'بوابة المراجع الشرعي واعتماد المحتوى',
      roleLabelAr: ROLE_LABELS_AR.scholar_reviewer,
    };
  }
  if (params.staffRole === 'researcher') {
    return {
      allowed: true,
      canManagePlatform: false,
      canReviewContent: false,
      canViewHistory: true,
      portalTitleAr: 'سجل المراجعة الشرعية (اطلاع فقط للباحث)',
      roleLabelAr: ROLE_LABELS_AR.researcher,
    };
  }
  return {
    allowed: false,
    canManagePlatform: false,
    canReviewContent: false,
    canViewHistory: false,
    portalTitleAr: 'لوحة الإدارة مقيدة بالصلاحية',
    roleLabelAr: ROLE_LABELS_AR.user,
  };
}

export function AdminPage() {
  const { user, isAdmin, staffRole, authReady } = useAuth();
  const access = useMemo(
    () => getAdminPortalAccess({ isAdmin, staffRole }),
    [isAdmin, staffRole],
  );
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [usersCount, setUsersCount] = useState<number>(0);
  const [logsCount, setLogsCount] = useState<number>(0);

  // 3-state Religious Content Review Queue
  const catalog = useMemo(() => buildGovernedCatalog(), []);
  const [decisions, setDecisions] = useState<Record<string, ContentReviewDecision>>({});
  const [categoryFilter, setCategoryFilter] = useState<'all' | GovernedCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  // Staff roles & immutable review history
  const [staffRows, setStaffRows] = useState<StaffRoleRow[]>([]);
  const [historyRows, setHistoryRows] = useState<ReviewHistoryAuditDoc[]>([]);
  const [targetStaffUid, setTargetStaffUid] = useState('');
  const [targetStaffRole, setTargetStaffRole] = useState<'scholar_reviewer' | 'researcher' | 'teacher'>('teacher');
  const [targetStaffNote, setTargetStaffNote] = useState('');
  const [staffMsg, setStaffMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/quran/status')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ verified: false }));
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!authReady || !access.allowed) return;
    try {
      const [reviewMap, auditList] = await Promise.all([
        access.canReviewContent ? fetchContentReviewDecisions() : Promise.resolve({}),
        access.canViewHistory ? fetchContentReviewHistory(30) : Promise.resolve([]),
      ]);
      setDecisions(reviewMap);
      setHistoryRows(auditList);

      if (access.canManagePlatform) {
        const [uSnap, lSnap] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(100))),
          getDocs(query(collection(db, 'system_logs'), limit(50))),
        ]);
        setUsersCount(uSnap.size);
        setLogsCount(lSnap.size);
        try {
          const sSnap = await getDocs(query(collection(db, 'staff_roles'), limit(50)));
          setStaffRows(
            sSnap.docs.map((d) => {
              const x = d.data();
              const r = x.role;
              return {
                uid: d.id,
                role:
                  r === 'scholar_reviewer' || r === 'researcher' || r === 'teacher' ? r : 'teacher',
                active: x.active === true,
                note: typeof x.note === 'string' ? x.note : undefined,
              };
            }),
          );
        } catch {
          setStaffRows([]);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin_overview');
    }
  }, [authReady, access.allowed, access.canManagePlatform, access.canReviewContent, access.canViewHistory]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const counts = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let rejected = 0;
    for (const item of catalog) {
      const st = getEffectiveContentStatus(item.id, item.defaultStatus, decisions);
      if (st === 'approved') approved += 1;
      else if (st === 'rejected') rejected += 1;
      else pending += 1;
    }
    return { approved, pending, rejected };
  }, [catalog, decisions]);

  const filteredCatalog = useMemo(() => {
    return catalog.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      const st = getEffectiveContentStatus(item.id, item.defaultStatus, decisions);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      return true;
    });
  }, [catalog, categoryFilter, statusFilter, decisions]);

  const handleSetStatus = async (item: GovernedCatalogEntry, status: ReviewStatus) => {
    if (!user || !access.canReviewContent) return;
    setSavingId(item.id);
    setReviewMsg(null);
    const previousStatus = getEffectiveContentStatus(item.id, item.defaultStatus, decisions);
    const note = noteDrafts[item.id] ?? decisions[item.id]?.reviewerNote ?? '';
    try {
      await saveContentReviewDecision({
        item,
        status,
        previousStatus,
        reviewerNote: note,
        reviewerUid: user.uid,
      });
      setDecisions((prev) => ({
        ...prev,
        [item.id]: {
          itemId: item.id,
          category: item.category,
          status,
          sourceRef: item.sourceRef,
          reviewerNote: note.trim() || undefined,
          reviewedByUid: user.uid,
          reviewedByAi: false,
          updatedAtIso: new Date().toISOString(),
        },
      }));
      setReviewMsg(`تم تحديث حالة «${item.title}» إلى «${REVIEW_STATUS_LABELS_AR[status]}» وحفظ القرار البشري.`);
      void fetchContentReviewHistory(30).then(setHistoryRows);
    } catch (error) {
      const errText = error instanceof Error && error.message.trim() ? error.message.trim() : '';
      setReviewMsg(
        errText.includes('ممنوع') || errText.includes('مفقود')
          ? errText
          : 'تعذر حفظ قرار المراجعة وسجل التدقيق معًا. لم يُعتمد أي تغيير جزئي.',
      );
      console.error('Review decision save failed:', {
        itemId: item.id,
        status,
        reason: errText.slice(0, 180) || 'unknown',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleAssignStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setStaffMsg(null);
    const uid = targetStaffUid.trim();
    const check = validateStaffRoleAssignment({
      actorEmail: user.email,
      actorEmailVerified: user.emailVerified,
      actorUid: user.uid,
      targetUid: uid,
      requestedRole: targetStaffRole,
    });
    if (!check.allowed) {
      setStaffMsg(check.reasonAr);
      return;
    }
    try {
      const payload: Record<string, unknown> = {
        uid,
        role: targetStaffRole,
        assignedByUid: user.uid,
        active: true,
        updatedAt: serverTimestamp(),
      };
      const cleanNote = targetStaffNote.trim().slice(0, 300);
      if (cleanNote) payload.note = cleanNote;
      await setDoc(doc(db, 'staff_roles', uid), payload);
      setTargetStaffUid('');
      setTargetStaffNote('');
      setStaffMsg(`تم تعيين دور «${ROLE_LABELS_AR[targetStaffRole]}» للمستخدم بنجاح.`);
      await loadAdminData();
    } catch {
      setStaffMsg('تعذر حفظ الدور على السحابة. تأكد من نشر قواعد staff_roles بعد موافقتك.');
    }
  };

  const handleRevokeStaff = async (uid: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'staff_roles', uid));
      setStaffMsg('تم إلغاء الدور الوظيفي بنجاح.');
      await loadAdminData();
    } catch {
      setStaffMsg('تعذر حذف الدور الوظيفي حاليًا.');
    }
  };

  if (!authReady) return null;

  if (!user || !access.allowed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-editorial text-3xl font-bold">لوحة الإدارة مقيدة بالصلاحية</h1>
        <p className="mt-3 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
          هذه البوابة متاحة فقط لحساب المالك الموثّق، أو المراجع الشرعي المعيّن، أو الباحث العلمي (للاطلاع على سجل
          المراجعة فقط). تُحرس الصلاحيات عبر قواعد firestore.rules على الخادم وليس عبر الواجهة فقط.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
        {access.canManagePlatform ? 'لوحة الإدارة المنفصلة' : 'بوابة الحوكمة حسب الدور'} · الدور الحالي:{' '}
        <strong className="text-[#12694D] dark:text-[#7FD6B8]">{access.roleLabelAr}</strong>
      </p>
      <h1 className="mt-1 font-editorial text-3xl font-bold sm:text-4xl">{access.portalTitleAr}</h1>

      <div className="mt-6 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-sm text-[#3E5168] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
        <span className="inline-flex items-center gap-2 font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
          <Lock className="h-4 w-4 text-[#9A6E1B]" aria-hidden="true" />
          النص القرآني للقراءة فقط ومقفول تمامًا
        </span>
        <p className="mt-1 text-xs leading-6">
          لا تسمح هذه البوابة ولا قواعد firestore.rules بتعديل نص القرآن الكريم أو بيانات `content_sources`. أي تحديث
          للمصدر يتم عبر إصدار مراجَع من متخصص مؤهل مع بصمة SHA-256 جديدة. كما يُمنع الذكاء الاصطناعي من تغيير حالة أي
          محتوى ديني تلقائيًا.
        </p>
        {access.canManagePlatform && (
          <p className="mt-2 rounded-lg border border-amber-300/60 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
            ملاحظة تشغيلية: توجد تعديلات محلية في ملف <span className="font-mono">firestore.rules</span> (مثل فئات
            المراجعة <span className="font-mono">worship</span> و <span className="font-mono">games</span>) بانتظار
            موافقة المالك الصريحة قبل نشرها على Firebase.
          </p>
        )}
      </div>

      {access.canManagePlatform && (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <p className="text-xs text-[#52667D]">حالة تحقق SHA-256</p>
              <p className="mt-2 text-lg font-bold text-[#12694D] dark:text-[#5CC4A0]">
                {health?.verified ? 'سليم ومتطابق' : 'يحتاج فحص'}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <p className="text-xs text-[#52667D]">حالة Gemini على الخادم</p>
              <p className="mt-2 text-lg font-bold">{health?.services?.geminiConfigured ? 'مهيأ' : 'غير مهيأ'}</p>
            </div>
            <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <p className="text-xs text-[#52667D]">الحسابات المسجلة (حتى 100)</p>
              <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{usersCount}</p>
            </div>
            <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <p className="text-xs text-[#52667D]">سجلات الأخطاء التقنية</p>
              <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{logsCount}</p>
            </div>
          </div>

          {health && (
            <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 text-xs leading-7 dark:border-[#1F3350] dark:bg-[#0E1C31]">
              <h2 className="text-base font-semibold">بيان المصدر القرآني النشط (قراءة فقط)</h2>
              <p className="mt-3">المصدر: {health.sourceName} · الإصدار: {health.version}</p>
              <p>عدد السور: {health.surahCount} · إجمالي الآيات: {health.totalAyahs}</p>
              <p className="font-mono break-all">rawFileSha256: {health.rawFileSha256}</p>
              <p className="font-mono break-all">bundleSha256: {health.bundleSha256}</p>
              <p className="mt-2 text-[#854D0E] dark:text-[#FCD34D]">
                حالة المراجعة البشرية المتخصصة: {health.humanSpecialistReviewStatus === 'pending' ? 'مطلوبة قبل الإطلاق العام (pending)' : health.humanSpecialistReviewStatus}
              </p>
            </section>
          )}
        </>
      )}

      {/* Dedicated Adhkar Verification & Auto-Publish Dashboard */}
      {(access.canReviewContent || access.canViewHistory) && (
        <AdhkarAutoPublishPanel decisions={decisions} />
      )}

      {/* 3-State Religious Content Review System (isAdmin + scholar_reviewer) */}
      {access.canReviewContent && (
      <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
          <div>
            <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              نظام اعتماد المحتوى الديني (٣ حالات)
            </h2>
            <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
              لا يظهر للمستخدمين في قسم «براعم الإيمان» إلا المحتوى بحالة <strong>معتمد</strong> بقرار بشري موثّق
              (`reviewedByAi: false` مفروض على الخادم).
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#EAF4EF] px-3 py-1.5 text-[#0D523C] dark:bg-[#172B24] dark:text-[#A7DEC9]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>معتمد: {counts.approved}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FAF3E6] px-3 py-1.5 text-[#705320] dark:bg-[#282013] dark:text-[#E7CE98]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>قيد المراجعة: {counts.pending}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FBEAE9] px-3 py-1.5 text-[#8A2C27] dark:bg-[#2D1817] dark:text-[#F4A7A3]">
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>مرفوض: {counts.rejected}</span>
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#D9CFC0] bg-[#FAF7F2] px-4 py-3 text-xs text-[#5A4B32] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[#9A6E1B]" aria-hidden="true" />
          <span>
            تذكير الأمانة العلمية: لا تعتمد أي عنصر قبل التحقق البشري من مصدره الشرعي وخلوّه من الروايات غير الثابتة أو
            الإسرائيليات.
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">تصفية حسب القسم</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | GovernedCategory)}
              className="mt-1 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
            >
              <option value="all">جميع الأقسام ({catalog.length})</option>
              {(Object.entries(GOVERNED_CATEGORY_LABELS_AR) as Array<[GovernedCategory, string]>).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">تصفية حسب الحالة</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ReviewStatus)}
              className="mt-1 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
            >
              <option value="all">جميع الحالات</option>
              <option value="pending_review">قيد المراجعة</option>
              <option value="approved">معتمد</option>
              <option value="rejected">مرفوض</option>
            </select>
          </div>
        </div>

        {reviewMsg && (
          <p className="mt-4 rounded-lg border border-[#12694D]/30 bg-[#EAF1F8] px-4 py-2.5 text-xs text-[#0D523C] dark:border-[#5CC4A0]/30 dark:bg-[#172822] dark:text-[#B4E4D1]">
            {reviewMsg}
          </p>
        )}

        <div className="mt-5 max-h-[600px] space-y-3 overflow-y-auto pl-1">
          {filteredCatalog.map((item) => {
            const st = getEffectiveContentStatus(item.id, item.defaultStatus, decisions);
            const busy = savingId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-[#E4EAF3] bg-[#FCFBFA] p-4 dark:border-[#182942] dark:bg-[#0B1728]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-[#9A6E1B] dark:text-[#E9CD8C]">
                      {item.categoryLabelAr} · <span className="font-mono">{item.id}</span>
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{item.title}</h3>
                    <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
                      المصدر: {item.sourceRef}
                    </p>
                    {decisions[item.id]?.reviewedByUid && (
                      <p className="mt-0.5 text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                        آخر مراجعة بشرية: <span className="font-mono">{decisions[item.id].reviewedByUid}</span>
                        {(() => {
                          const ts = decisions[item.id]?.updatedAtIso;
                          return ts ? ` · ${new Date(ts).toLocaleString('ar-EG')}` : '';
                        })()}
                      </p>
                    )}
                    {decisions[item.id]?.reviewerNote && (
                      <p className="mt-1 rounded bg-[#F5F3EE] px-2.5 py-1 text-[11px] text-[#2B3F56] dark:bg-[#1C2421] dark:text-[#D2DCE9]">
                        {st === 'rejected' ? 'سبب الرفض: ' : 'ملاحظة المراجع: '}
                        {decisions[item.id].reviewerNote}
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      st === 'approved'
                        ? 'bg-[#EAF4EF] text-[#0D523C] dark:bg-[#172B24] dark:text-[#A7DEC9]'
                        : st === 'rejected'
                          ? 'bg-[#FBEAE9] text-[#8A2C27] dark:bg-[#2D1817] dark:text-[#F4A7A3]'
                          : 'bg-[#FAF3E6] text-[#705320] dark:bg-[#282013] dark:text-[#E7CE98]'
                    }`}
                  >
                    {REVIEW_STATUS_LABELS_AR[st]}
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    maxLength={400}
                    placeholder="ملاحظة المراجع البشري (اختياري)..."
                    value={noteDrafts[item.id] ?? decisions[item.id]?.reviewerNote ?? ''}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    className="h-9 flex-1 rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busy || st === 'approved'}
                      onClick={() => void handleSetStatus(item, 'approved')}
                      className="min-h-[34px] rounded-lg bg-[#12694D] px-3 text-xs font-medium text-white cursor-pointer disabled:opacity-40 dark:bg-[#1B7D5D]"
                    >
                      اعتماد
                    </button>
                    <button
                      type="button"
                      disabled={busy || st === 'pending_review'}
                      onClick={() => void handleSetStatus(item, 'pending_review')}
                      className="min-h-[34px] rounded-lg border border-[#9A6E1B]/50 px-3 text-xs font-medium text-[#705320] cursor-pointer disabled:opacity-40 dark:text-[#E7CE98]"
                    >
                      قيد المراجعة
                    </button>
                    <button
                      type="button"
                      disabled={busy || st === 'rejected'}
                      onClick={() => void handleSetStatus(item, 'rejected')}
                      className="min-h-[34px] rounded-lg border border-[#C2410C]/40 px-3 text-xs font-medium text-[#8A2C27] cursor-pointer disabled:opacity-40 dark:text-[#F4A7A3]"
                    >
                      رفض
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* Owner-Only Staff Roles Management */}
      {access.canManagePlatform && (
      <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            <UserPlus className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
            <span>إدارة الأدوار الوظيفية (للمالك فقط)</span>
          </h2>
          <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
            تُحرس التعيينات عبر قواعد <span className="font-mono">staff_roles</span> على الخادم؛ لا يمكن لأي مستخدم منح
            نفسه صلاحية أو إنشاء <span className="font-mono">super_admin</span> من الواجهة.
          </p>
        </div>

        <form onSubmit={(e) => void handleAssignStaff(e)} className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
              معرّف المستخدم (Firebase UID)
            </label>
            <input
              type="text"
              required
              maxLength={128}
              value={targetStaffUid}
              onChange={(e) => setTargetStaffUid(e.target.value)}
              placeholder="مثال: abc123XYZ..."
              className="mt-1 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 font-mono text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">الدور الوظيفي</label>
            <select
              value={targetStaffRole}
              onChange={(e) =>
                setTargetStaffRole(e.target.value as 'scholar_reviewer' | 'researcher' | 'teacher')
              }
              className="mt-1 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
            >
              <option value="teacher">{ROLE_LABELS_AR.teacher}</option>
              <option value="researcher">{ROLE_LABELS_AR.researcher}</option>
              <option value="scholar_reviewer">{ROLE_LABELS_AR.scholar_reviewer}</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="h-10 w-full rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
            >
              حفظ التعيين
            </button>
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">
              ملاحظة إدارية (اختياري)
            </label>
            <input
              type="text"
              maxLength={300}
              value={targetStaffNote}
              onChange={(e) => setTargetStaffNote(e.target.value)}
              placeholder="مثال: معلم حلقة حفظ أو مراجع شرعي متطوع..."
              className="mt-1 h-9 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
            />
          </div>
        </form>

        {staffMsg && (
          <p className="mt-4 rounded-lg border border-[#12694D]/30 bg-[#EAF1F8] px-4 py-2.5 text-xs text-[#0D523C] dark:border-[#5CC4A0]/30 dark:bg-[#172822] dark:text-[#B4E4D1]">
            {staffMsg}
          </p>
        )}

        <div className="mt-5">
          {staffRows.length === 0 ? (
            <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">
              لا توجد أدوار إضافية معيّنة حاليًا (أو بانتظار نشر قواعد <span className="font-mono">staff_roles</span>).
            </p>
          ) : (
            <div className="divide-y divide-[#E4EAF3] dark:divide-[#182942]">
              {staffRows.map((row) => (
                <div key={row.uid} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <p className="font-mono text-[#0D1B2E] dark:text-[#F1F5FA]">{row.uid}</p>
                    <p className="mt-0.5 text-[#52667D] dark:text-[#94A9C4]">
                      الدور: <strong>{ROLE_LABELS_AR[row.role]}</strong> · الحالة:{' '}
                      {row.active ? 'نشط' : 'موقوف'}
                      {row.note ? ` · ${row.note}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRevokeStaff(row.uid)}
                    className="min-h-[34px] rounded-lg border border-[#C2410C]/40 px-3 text-xs font-medium text-[#8A2C27] cursor-pointer hover:bg-[#FBEAE9] dark:text-[#F4A7A3]"
                  >
                    إلغاء الدور
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      )}

      {/* Smart Dhikr Journey Gift Catalog Manager (Admin only) */}
      {access.canManagePlatform && user?.uid && (
        <DhikrGiftsAdminPanel adminUid={user.uid} />
      )}

      {/* Immutable Review History Audit Viewer */}
      {access.canViewHistory && (
      <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            <History className="h-5 w-5 text-[#9A6E1B]" aria-hidden="true" />
            <span>سجل المراجعة الشرعية غير القابل للتعديل</span>
          </h2>
          <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
            سجل إضافي فقط (<span className="font-mono">content_review_history</span>) — لا يسمح بالتعديل أو الحذف
            من أي عميل. يوثّق كل قرار بشري ومصدره مع فرض <span className="font-mono">reviewedByAi: false</span>.
          </p>
        </div>

        <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pl-1">
          {historyRows.length === 0 ? (
            <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">
              لا توجد قيود مسجلة في السجل بعد. سيظهر كل قرار مراجعة بشري جديد هنا تلقائيًا.
            </p>
          ) : (
            historyRows.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-[#E4EAF3] bg-[#FCFBFA] p-3.5 text-xs dark:border-[#182942] dark:bg-[#0B1728]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    {entry.itemId}
                  </span>
                  <span className="rounded bg-[#EAF4EF] px-2 py-0.5 text-[11px] font-medium text-[#0D523C] dark:bg-[#172B24] dark:text-[#A7DEC9]">
                    بشري فقط · {entry.fromStage} ← {entry.toStage}
                  </span>
                </div>
                <p className="mt-1 text-[#52667D] dark:text-[#94A9C4]">
                  المنفّذ: <span className="font-mono">{entry.actorUid}</span>
                  {entry.createdAtIso ? ` · ${new Date(entry.createdAtIso).toLocaleString('ar-EG')}` : ''}
                </p>
                {entry.sourceRef && (
                  <p className="mt-0.5 text-[#52667D] dark:text-[#94A9C4]">المصدر: {entry.sourceRef}</p>
                )}
                {entry.noteAr && (
                  <p className="mt-1 text-[#0D1B2E] dark:text-[#F1F5FA]">ملاحظة: {entry.noteAr}</p>
                )}
              </div>
            ))
          )}
        </div>
      </section>
      )}
    </div>
  );
}
