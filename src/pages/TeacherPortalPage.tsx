import { GraduationCap, Lock, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  ROLE_LABELS_AR,
  getPermissionsForRole,
  isTrustedOwnerIdentity,
  type PlatformRole,
} from '../lib/rbac';
import {
  WORKFLOW_STAGE_LABELS_AR,
  isPublishedToEndUsers,
  transitionWorkflowItem,
  type GovernanceWorkflowStage,
  type GovernedWorkflowItem,
} from '../lib/review-workflow';
import type { AppRoute } from '../types/navigation';

interface TeacherPortalPageProps {
  onNavigate?: (route: AppRoute) => void;
}

const ALL_ROLES: PlatformRole[] = [
  'super_admin',
  'scholar_reviewer',
  'researcher',
  'teacher',
  'parent',
  'user',
];

const WORKFLOW_ORDER: GovernanceWorkflowStage[] = [
  'draft',
  'sourced',
  'scientific_review',
  'sharia_review',
  'reviewer_decision',
  'approved',
  'published',
];

export function TeacherPortalPage({ onNavigate }: TeacherPortalPageProps) {
  const { user, profile, isAdmin, staffRole } = useAuth();
  const isOwner = isTrustedOwnerIdentity({
    email: user?.email,
    emailVerified: user?.emailVerified,
  });

  const currentRole: PlatformRole = isOwner || isAdmin
    ? 'super_admin'
    : staffRole ?? (profile?.role === 'parent' ? 'parent' : 'user');
  const currentPerms = getPermissionsForRole(currentRole);

  // Interactive draft workflow simulator strictly enforcing RBAC, source citations, and no self/AI approval
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSource, setDraftSource] = useState('');
  const [workflowNote, setWorkflowNote] = useState('');
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [sandboxItem, setSandboxItem] = useState<GovernedWorkflowItem | null>(null);

  const handleStartDraft = (e: React.FormEvent) => {
    e.preventDefault();
    setWorkflowError(null);
    if (!currentPerms.canAuthorDrafts) {
      setWorkflowError('دورك الحالي لا يملك صلاحية إنشاء مسودات تعليمية.');
      return;
    }
    if (draftTitle.trim().length < 3) {
      setWorkflowError('أدخل عنوانًا واضحًا للمسودة (3 أحرف على الأقل).');
      return;
    }
    setSandboxItem({
      itemId: `draft_${Date.now()}`,
      titleAr: draftTitle.trim(),
      authorUid: user?.uid ?? 'guest_author',
      sourceRef: draftSource.trim(),
      stage: 'draft',
      requiresShariaReview: true,
      history: [],
    });
    setDraftTitle('');
  };

  const handleTransition = (toStage: GovernanceWorkflowStage) => {
    if (!sandboxItem) return;
    setWorkflowError(null);
    const res = transitionWorkflowItem({
      item: sandboxItem,
      toStage,
      actorUid: user?.uid ?? 'guest_actor',
      actorRole: currentRole,
      sourceRef: draftSource.trim() || sandboxItem.sourceRef,
      noteAr: workflowNote,
      reviewedByAi: false,
    });
    if (!res.ok) {
      setWorkflowError(res.errorAr ?? 'الانتقال غير مسموح.');
      return;
    }
    setSandboxItem(res.item);
    setWorkflowNote('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>نظام المعلمين والباحثين والمراجعين الشرعيين</span>
          </p>
          <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            الصلاحيات ودورة حوكمة المحتوى
          </h1>
          <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
            دورك الحالي الفعلي: <strong>{ROLE_LABELS_AR[currentRole]}</strong>. لا يستطيع أي مستخدم منح نفسه دورًا وظيفيًا أو ترقية حسابه ذاتيًا، ولا يُجمع بين كتابة المحتوى الشرعي واعتماده النهائي.
          </p>
        </div>
        {onNavigate && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>مجموعات الدراسة والواجبات</span>
            </button>
            {(isAdmin || staffRole === 'scholar_reviewer' || staffRole === 'researcher') && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="min-h-[38px] rounded-lg border border-[#C5D0E0] px-4 text-xs font-medium cursor-pointer dark:border-[#2B4469]"
              >
                {isAdmin
                  ? 'إدارة الأدوار والمراجعات'
                  : staffRole === 'scholar_reviewer'
                    ? 'فتح قائمة المراجعة الشرعية'
                    : 'سجل المراجعة الشرعية'}
              </button>
            )}
          </div>
        )}
      </header>

      {/* Role protection banner */}
      <section className="mt-6 flex items-start gap-2.5 rounded-xl border border-[#12694D]/30 bg-[#EAF1F8] p-4 text-xs leading-6 text-[#12694D] dark:border-[#5CC4A0]/30 dark:bg-[#132540] dark:text-[#7FD6B8]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          حماية RBAC: تُدار الأدوار العليا (`scholar_reviewer`, `researcher`, `teacher`) عبر `staff_roles` من طرف المالك الموثّق فقط. المعلم لا يُعدّ مراجعًا شرعيًا تلقائيًا، ولا يُنشأ دور `super_admin` من واجهة المستخدم.
        </p>
      </section>

      {/* Permissions matrix */}
      <section className="mt-8 overflow-x-auto rounded-xl border border-[#DCE3EE] bg-white dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <table className="w-full min-w-[680px] text-right text-xs">
          <thead className="border-b border-[#DCE3EE] bg-[#F0F4FA] text-[#3E5168] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#B8C7DB]">
            <tr>
              <th className="p-3.5 font-semibold">الدور</th>
              <th className="p-3.5 font-semibold">إدارة الأدوار</th>
              <th className="p-3.5 font-semibold">إعداد مسودة</th>
              <th className="p-3.5 font-semibold">مراجعة علمية</th>
              <th className="p-3.5 font-semibold">اعتماد شرعي</th>
              <th className="p-3.5 font-semibold">إدارة حلقة دراسة</th>
              <th className="p-3.5 font-semibold">إدارة الأبناء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE3EE] dark:divide-[#1F3350]">
            {ALL_ROLES.map((role) => {
              const perms = getPermissionsForRole(role);
              const mark = (v: boolean) => (v ? 'نعم' : 'لا');
              return (
                <tr key={role} className={role === currentRole ? 'bg-[#EAF1F8]/60 dark:bg-[#1F2E28]/50' : ''}>
                  <td className="p-3.5 font-semibold">{ROLE_LABELS_AR[role]}</td>
                  <td className="p-3.5">{mark(perms.canManageStaffRoles)}</td>
                  <td className="p-3.5">{mark(perms.canAuthorDrafts)}</td>
                  <td className="p-3.5">{mark(perms.canReviewScientifically)}</td>
                  <td className="p-3.5">{mark(perms.canApproveReligiousContent)}</td>
                  <td className="p-3.5">{mark(perms.canManageOwnStudyGroups)}</td>
                  <td className="p-3.5">{mark(perms.canManageOwnChildren)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* 8-step governance lifecycle + Interactive RBAC check */}
      <section className="mt-8 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold">
          <ShieldCheck className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <span>دورة المراجعة والاعتماد البشري الإلزامية</span>
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_ORDER.map((stage) => (
            <div
              key={stage}
              className="rounded-lg border border-[#DCE3EE] bg-[#F0F4FA] p-3.5 text-xs dark:border-[#1F3350] dark:bg-[#0B1728]"
            >
              <p className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                {WORKFLOW_STAGE_LABELS_AR[stage]}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
          يُمنع على أي مستخدم مراجعة أو اعتماد محتواه بنفسه، ويُمنع الذكاء الاصطناعي من اعتماد أي محتوى شرعي. أي محتوى بدون مراجع بشري مؤهل يبقى في حالة «قيد المراجعة» ولا يُعرض للجمهور.
        </p>

        {/* Staff Draft Workflow Panel */}
        <div className="mt-6 border-t border-[#DCE3EE] pt-5 dark:border-[#1F3350]">
          <h3 className="text-sm font-semibold">مساحة تجهيز مسودة وفحص صلاحيات الانتقال</h3>
          {currentPerms.canAuthorDrafts ? (
            <form onSubmit={handleStartDraft} className="mt-3 grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                placeholder="عنوان الدرس أو المسودة"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="h-9 rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-xs dark:border-[#2B4469]"
              />
              <input
                type="text"
                placeholder="المصدر الموثق (5 أحرف على الأقل)"
                value={draftSource}
                onChange={(e) => setDraftSource(e.target.value)}
                className="h-9 rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-xs dark:border-[#2B4469]"
              />
              <button
                type="submit"
                className="min-h-[36px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
              >
                بدء مسودة جديدة
              </button>
            </form>
          ) : (
            <p className="mt-2 text-xs text-[#52667D] dark:text-[#94A9C4]">
              يتطلب إنشاء المسودات دور معلم (`teacher`) أو باحث (`researcher`) أو مالك المنصة.
            </p>
          )}

          {workflowError && (
            <p role="alert" className="mt-3 text-xs font-medium text-red-700 dark:text-red-300">
              {workflowError}
            </p>
          )}

          {sandboxItem && (
            <div className="mt-4 rounded-lg border border-[#DCE3EE] bg-[#F0F4FA] p-4 text-xs dark:border-[#1F3350] dark:bg-[#0B1728]">
              <p className="font-semibold">
                المسودة: {sandboxItem.titleAr} — المرحلة: {WORKFLOW_STAGE_LABELS_AR[sandboxItem.stage]}
              </p>
              <p className="mt-1 text-[#52667D] dark:text-[#94A9C4]">
                مرئي للجمهور؟ {isPublishedToEndUsers(sandboxItem.stage) ? 'نعم' : 'لا (مخفي حتى الاعتماد البشري)'} · عدد السجلات: {sandboxItem.history.length}
              </p>
              <input
                type="text"
                placeholder="ملاحظة المراجع/الباحث (اختياري)"
                value={workflowNote}
                onChange={(e) => setWorkflowNote(e.target.value)}
                className="mt-2 h-8 w-full rounded border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {(['sourced', 'scientific_review', 'sharia_review', 'reviewer_decision', 'approved', 'rejected'] as GovernanceWorkflowStage[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleTransition(st)}
                      className="min-h-[32px] rounded border border-[#C5D0E0] bg-white px-2.5 text-[11px] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      نقل إلى: {WORKFLOW_STAGE_LABELS_AR[st]}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
