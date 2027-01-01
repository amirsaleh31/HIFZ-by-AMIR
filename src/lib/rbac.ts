import { ADMIN_EMAIL } from './firebase';

/** Canonical platform roles. Elevated roles live ONLY in `staff_roles`, never writable by regular users. */
export type PlatformRole =
  | 'super_admin'
  | 'scholar_reviewer'
  | 'researcher'
  | 'teacher'
  | 'user'
  | 'parent';

export type StaffRole = 'super_admin' | 'scholar_reviewer' | 'researcher' | 'teacher';

export const STAFF_ROLES: readonly StaffRole[] = [
  'super_admin',
  'scholar_reviewer',
  'researcher',
  'teacher',
];

export const ROLE_LABELS_AR: Record<PlatformRole, string> = {
  super_admin: 'مالك المنصة / مدير أعلى',
  scholar_reviewer: 'مراجع شرعي',
  researcher: 'باحث علمي',
  teacher: 'معلم',
  user: 'متعلم',
  parent: 'ولي أمر',
};

export interface RolePermissionMatrix {
  canManageStaffRoles: boolean;
  canManageSystemSettings: boolean;
  canAuthorDrafts: boolean;
  canSubmitSources: boolean;
  canReviewScientifically: boolean;
  canApproveReligiousContent: boolean;
  canManageOwnStudyGroups: boolean;
  canAssignLessonsToStudents: boolean;
  canManageOwnChildren: boolean;
}

/**
 * Pure permission resolver enforcing strict separation of duties:
 * - A teacher is NOT automatically a scholar_reviewer.
 * - Content authoring (researcher / teacher) is strictly separated from final approval.
 * - Only super_admin can assign or revoke staff roles.
 */
export function getPermissionsForRole(role: PlatformRole): RolePermissionMatrix {
  switch (role) {
    case 'super_admin':
      return {
        canManageStaffRoles: true,
        canManageSystemSettings: true,
        canAuthorDrafts: true,
        canSubmitSources: true,
        canReviewScientifically: true,
        canApproveReligiousContent: true,
        canManageOwnStudyGroups: true,
        canAssignLessonsToStudents: true,
        canManageOwnChildren: true,
      };
    case 'scholar_reviewer':
      return {
        canManageStaffRoles: false,
        canManageSystemSettings: false,
        canAuthorDrafts: false,
        canSubmitSources: true,
        canReviewScientifically: true,
        canApproveReligiousContent: true,
        canManageOwnStudyGroups: false,
        canAssignLessonsToStudents: false,
        canManageOwnChildren: true,
      };
    case 'researcher':
      return {
        canManageStaffRoles: false,
        canManageSystemSettings: false,
        canAuthorDrafts: true,
        canSubmitSources: true,
        canReviewScientifically: true,
        canApproveReligiousContent: false,
        canManageOwnStudyGroups: false,
        canAssignLessonsToStudents: false,
        canManageOwnChildren: true,
      };
    case 'teacher':
      return {
        canManageStaffRoles: false,
        canManageSystemSettings: false,
        canAuthorDrafts: true,
        canSubmitSources: true,
        canReviewScientifically: false,
        canApproveReligiousContent: false,
        canManageOwnStudyGroups: true,
        canAssignLessonsToStudents: true,
        canManageOwnChildren: true,
      };
    case 'parent':
      return {
        canManageStaffRoles: false,
        canManageSystemSettings: false,
        canAuthorDrafts: false,
        canSubmitSources: false,
        canReviewScientifically: false,
        canApproveReligiousContent: false,
        canManageOwnStudyGroups: false,
        canAssignLessonsToStudents: false,
        canManageOwnChildren: true,
      };
    case 'user':
    default:
      return {
        canManageStaffRoles: false,
        canManageSystemSettings: false,
        canAuthorDrafts: false,
        canSubmitSources: false,
        canReviewScientifically: false,
        canApproveReligiousContent: false,
        canManageOwnStudyGroups: false,
        canAssignLessonsToStudents: false,
        canManageOwnChildren: false,
      };
  }
}

/**
 * Trusted owner check preferring Firebase Custom Claim (`admin: true`), with verified
 * bootstrap owner email fallback until Admin SDK claim provisioning is live.
 */
export function isTrustedOwnerIdentity(params: {
  email?: string | null;
  emailVerified?: boolean;
  hasAdminClaim?: boolean;
}): boolean {
  if (params.emailVerified !== true) return false;
  if (params.hasAdminClaim === true) return true;
  return Boolean(
    typeof params.email === 'string' &&
      params.email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );
}

/**
 * Blocks any self-elevation attempt or creation of `super_admin` from client UI.
 */
export function validateStaffRoleAssignment(params: {
  actorEmail?: string | null;
  actorEmailVerified?: boolean;
  actorHasAdminClaim?: boolean;
  targetUid: string;
  actorUid: string;
  requestedRole: string;
}): { allowed: boolean; reasonAr: string } {
  if (
    !isTrustedOwnerIdentity({
      email: params.actorEmail,
      emailVerified: params.actorEmailVerified,
      hasAdminClaim: params.actorHasAdminClaim,
    })
  ) {
    return {
      allowed: false,
      reasonAr: 'تعيين أو تعديل الأدوار الوظيفية محصور بمالك المنصة الموثق فقط.',
    };
  }
  if (params.requestedRole === 'super_admin') {
    return {
      allowed: false,
      reasonAr: 'لا يُسمح بإنشاء أو منح دور super_admin من واجهة المستخدم.',
    };
  }
  if (!['scholar_reviewer', 'researcher', 'teacher'].includes(params.requestedRole)) {
    return {
      allowed: false,
      reasonAr: 'الدور المطلوب غير صالح.',
    };
  }
  if (!params.targetUid.trim()) {
    return {
      allowed: false,
      reasonAr: 'معرّف المستخدم غير صالح.',
    };
  }
  if (params.targetUid === params.actorUid) {
    return {
      allowed: false,
      reasonAr: 'لا يحتاج المالك إلى منح نفسه دورًا ثانويًا عبر هذه الواجهة.',
    };
  }
  return { allowed: true, reasonAr: 'مسموح.' };
}

/**
 * Strict self-review guard: no user (not even a reviewer) may approve their own authored content.
 */
export function canApproveContentItem(params: {
  actorUid: string;
  actorRole: PlatformRole;
  authorUid: string;
  reviewedByAi: boolean;
}): { allowed: boolean; reasonAr: string } {
  if (params.reviewedByAi) {
    return {
      allowed: false,
      reasonAr: 'ممنوع اعتماد أي محتوى ديني بواسطة الذكاء الاصطناعي.',
    };
  }
  const perms = getPermissionsForRole(params.actorRole);
  if (!perms.canApproveReligiousContent) {
    return {
      allowed: false,
      reasonAr: 'هذا الدور لا يملك صلاحية اعتماد المحتوى الشرعي.',
    };
  }
  if (!params.actorUid || params.actorUid === params.authorUid) {
    return {
      allowed: false,
      reasonAr: 'ممنوع أن يراجع المستخدم أو يعتمد محتواه بنفسه.',
    };
  }
  return { allowed: true, reasonAr: 'مسموح.' };
}
