import type { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { isOfflineOrUnavailableError } from './firestore-errors';
import { getScopedStorageKey } from './local-data-isolation';
import type { PlatformRole } from './rbac';

export const STUDY_GROUP_LIMITS = {
  maxNameLen: 100,
  maxDescLen: 400,
  maxRulesLen: 300,
  maxDisplayNameLen: 60,
  maxMembers: 50,
  minMembers: 2,
  inviteCodeLen: 8,
  maxAssignmentTitleLen: 120,
  maxAssignmentBodyLen: 600,
  maxNoteLen: 400,
} as const;

export type StudyGroupVisibility = 'private_invite' | 'moderated_open';

export type StudyGroupTargetRoute =
  | 'mushaf'
  | 'memorize'
  | 'review'
  | 'recite'
  | 'courses'
  | 'dhikr'
  | 'library'
  | 'tajweed'
  | 'seerah';

export const TARGET_ROUTE_LABELS_AR: Record<StudyGroupTargetRoute, string> = {
  mushaf: 'المصحف الشريف',
  memorize: 'الحفظ',
  review: 'المراجعة المتباعدة',
  recite: 'التسميع الصوتي',
  courses: 'المسارات والمناهج',
  dhikr: 'رحلة الذكر',
  library: 'المكتبة الإسلامية',
  tajweed: 'أحكام التجويد',
  seerah: 'السيرة النبوية',
};

export interface StudyGroupRecord {
  id: string;
  nameAr: string;
  descriptionAr: string;
  rulesAr: string;
  teacherUid: string;
  teacherDisplayName: string;
  visibility: StudyGroupVisibility;
  inviteCode: string;
  maxMembers: number;
  memberCount: number;
  active: boolean;
  createdAtIso: string;
  updatedAtIso: string;
  source: 'cloud' | 'local';
}

export interface StudyGroupMemberRecord {
  groupId: string;
  memberUid: string;
  displayName: string;
  role: 'teacher' | 'member';
  joinedAtIso: string;
}

export interface StudyGroupAssignmentRecord {
  id: string;
  groupId: string;
  teacherUid: string;
  titleAr: string;
  instructionsAr: string;
  targetRoute: StudyGroupTargetRoute;
  dueDateIso: string;
  createdAtIso: string;
}

export interface StudyGroupSubmissionRecord {
  groupId: string;
  assignmentId: string;
  studentUid: string;
  studentDisplayName: string;
  status: 'in_progress' | 'submitted' | 'reviewed';
  noteAr: string;
  teacherFeedbackAr?: string;
  updatedAtIso: string;
}

export function canCreateStudyGroup(role: PlatformRole): boolean {
  return role === 'teacher' || role === 'super_admin';
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function generateInviteCode(_seed = ''): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const len = STUDY_GROUP_LIMITS.inviteCodeLen;
  const maxByte = Math.floor(256 / alphabet.length) * alphabet.length; // unbiased rejection threshold (256 % 32 === 0)
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    let out = '';
    const buf = new Uint8Array(len * 2);
    while (out.length < len) {
      cryptoApi.getRandomValues(buf);
      for (let i = 0; i < buf.length && out.length < len; i++) {
        const val = buf[i];
        if (val < maxByte) {
          out += alphabet[val % alphabet.length];
        }
      }
    }
    return out;
  }
  throw new Error('بيئة التشغيل الحالية لا تدعم التوليد العشوائي الآمن لرمز الدعوة.');
}

export function validateCreateGroupInput(input: {
  nameAr: string;
  descriptionAr: string;
  rulesAr?: string;
  maxMembers?: number;
  visibility: StudyGroupVisibility;
}): { ok: boolean; errorAr?: string; clean?: { nameAr: string; descriptionAr: string; rulesAr: string; maxMembers: number; visibility: StudyGroupVisibility } } {
  const nameAr = input.nameAr.trim();
  const descriptionAr = input.descriptionAr.trim();
  const rulesAr = (input.rulesAr ?? 'الالتزام بالهدوء واحترام خصوصية الأعضاء وعدم نشر أي روابط خارجية.').trim();
  const maxMembers = Math.floor(Number(input.maxMembers ?? 25));

  if (nameAr.length < 3 || nameAr.length > STUDY_GROUP_LIMITS.maxNameLen) {
    return { ok: false, errorAr: `اسم المجموعة يجب أن يكون بين 3 و${STUDY_GROUP_LIMITS.maxNameLen} حرفًا.` };
  }
  if (descriptionAr.length < 5 || descriptionAr.length > STUDY_GROUP_LIMITS.maxDescLen) {
    return { ok: false, errorAr: `وصف المجموعة يجب أن يكون بين 5 و${STUDY_GROUP_LIMITS.maxDescLen} حرفًا.` };
  }
  if (rulesAr.length > STUDY_GROUP_LIMITS.maxRulesLen) {
    return { ok: false, errorAr: `قواعد المجموعة تتجاوز الحد الأقصى (${STUDY_GROUP_LIMITS.maxRulesLen} حرفًا).` };
  }
  if (!Number.isInteger(maxMembers) || maxMembers < STUDY_GROUP_LIMITS.minMembers || maxMembers > STUDY_GROUP_LIMITS.maxMembers) {
    return { ok: false, errorAr: `الحد الأقصى للأعضاء بين ${STUDY_GROUP_LIMITS.minMembers} و${STUDY_GROUP_LIMITS.maxMembers}.` };
  }
  if (input.visibility !== 'private_invite' && input.visibility !== 'moderated_open') {
    return { ok: false, errorAr: 'نوع الخصوصية غير صالح.' };
  }
  return { ok: true, clean: { nameAr, descriptionAr, rulesAr, maxMembers, visibility: input.visibility } };
}

export function validateAssignmentInput(input: {
  titleAr: string;
  instructionsAr: string;
  targetRoute: StudyGroupTargetRoute;
  dueDateIso: string;
}): { ok: boolean; errorAr?: string; clean?: { titleAr: string; instructionsAr: string; targetRoute: StudyGroupTargetRoute; dueDateIso: string } } {
  const titleAr = input.titleAr.trim();
  const instructionsAr = input.instructionsAr.trim();
  const dueDateIso = input.dueDateIso.trim();

  if (titleAr.length < 3 || titleAr.length > STUDY_GROUP_LIMITS.maxAssignmentTitleLen) {
    return { ok: false, errorAr: `عنوان الواجب يجب أن يكون بين 3 و${STUDY_GROUP_LIMITS.maxAssignmentTitleLen} حرفًا.` };
  }
  if (instructionsAr.length < 5 || instructionsAr.length > STUDY_GROUP_LIMITS.maxAssignmentBodyLen) {
    return { ok: false, errorAr: `تفاصيل الواجب يجب أن تكون بين 5 و${STUDY_GROUP_LIMITS.maxAssignmentBodyLen} حرفًا.` };
  }
  if (!(input.targetRoute in TARGET_ROUTE_LABELS_AR)) {
    return { ok: false, errorAr: 'القسم المرتبط بالواجب غير صالح.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDateIso)) {
    return { ok: false, errorAr: 'تاريخ الاستحقاق يجب أن يكون بصيغة YYYY-MM-DD.' };
  }
  return { ok: true, clean: { titleAr, instructionsAr, targetRoute: input.targetRoute, dueDateIso } };
}

export function matchesInviteCode(expectedCode: string, candidateCode: string): boolean {
  const a = expectedCode.trim().toUpperCase();
  const b = candidateCode.trim().toUpperCase();
  return a.length >= 6 && a === b;
}

// --- Local storage store (offline-safe & preview fallback) ---
interface LocalStudyGroupsBundle {
  groups: StudyGroupRecord[];
  membersByGroup: Record<string, StudyGroupMemberRecord[]>;
  assignmentsByGroup: Record<string, StudyGroupAssignmentRecord[]>;
  submissionsByAssignment: Record<string, StudyGroupSubmissionRecord[]>;
}

const LOCAL_GROUPS_KEY = 'hifz_study_groups_v1';

function emptyLocalBundle(): LocalStudyGroupsBundle {
  return {
    groups: [],
    membersByGroup: {},
    assignmentsByGroup: {},
    submissionsByAssignment: {},
  };
}

export function loadLocalStudyGroupsBundle(uid?: string | null): LocalStudyGroupsBundle {
  if (typeof window === 'undefined') return emptyLocalBundle();
  try {
    const raw = window.localStorage.getItem(getScopedStorageKey(LOCAL_GROUPS_KEY, uid));
    if (!raw) return emptyLocalBundle();
    const parsed = JSON.parse(raw) as Partial<LocalStudyGroupsBundle>;
    return {
      groups: Array.isArray(parsed.groups) ? parsed.groups : [],
      membersByGroup:
        parsed.membersByGroup && typeof parsed.membersByGroup === 'object' ? parsed.membersByGroup : {},
      assignmentsByGroup:
        parsed.assignmentsByGroup && typeof parsed.assignmentsByGroup === 'object'
          ? parsed.assignmentsByGroup
          : {},
      submissionsByAssignment:
        parsed.submissionsByAssignment && typeof parsed.submissionsByAssignment === 'object'
          ? parsed.submissionsByAssignment
          : {},
    };
  } catch {
    return emptyLocalBundle();
  }
}

export function saveLocalStudyGroupsBundle(bundle: LocalStudyGroupsBundle, uid?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getScopedStorageKey(LOCAL_GROUPS_KEY, uid), JSON.stringify(bundle));
  } catch {
    // ignore storage quota errors
  }
}

function submissionKey(groupId: string, assignmentId: string): string {
  return `${groupId}::${assignmentId}`;
}

function canUseCloud(user: User | null): user is User {
  return Boolean(user && user.emailVerified);
}

export async function listAccessibleStudyGroups(
  user: User | null,
  role: PlatformRole,
): Promise<{ groups: StudyGroupRecord[]; source: 'cloud' | 'local'; noticeAr?: string }> {
  const local = loadLocalStudyGroupsBundle();
  const uid = user?.uid ?? 'guest';

  if (!canUseCloud(user)) {
    const visible = local.groups.filter((g) => {
      if (g.visibility === 'moderated_open') return true;
      if (g.teacherUid === uid || role === 'super_admin') return true;
      const members = local.membersByGroup[g.id] ?? [];
      return members.some((m) => m.memberUid === uid);
    });
    return {
      groups: visible,
      source: 'local',
      noticeAr: user
        ? 'وثّق بريدك الإلكتروني لتفعيل مزامنة المجموعات السحابية.'
        : 'وضع الزائر: تُحفظ المجموعات التجريبية محليًا على جهازك فقط.',
    };
  }

  try {
    const seen = new Map<string, StudyGroupRecord>();
    const queries = [
      query(collection(db, 'study_groups'), where('visibility', '==', 'moderated_open'), limit(25)),
      query(collection(db, 'study_groups'), where('teacherUid', '==', user.uid), limit(25)),
    ];
    for (const q of queries) {
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        const x = d.data();
        const created = x.createdAt && typeof x.createdAt.toDate === 'function' ? x.createdAt.toDate().toISOString() : '';
        const updated = x.updatedAt && typeof x.updatedAt.toDate === 'function' ? x.updatedAt.toDate().toISOString() : '';
        seen.set(d.id, {
          id: d.id,
          nameAr: String(x.nameAr || ''),
          descriptionAr: String(x.descriptionAr || ''),
          rulesAr: String(x.rulesAr || ''),
          teacherUid: String(x.teacherUid || ''),
          teacherDisplayName: String(x.teacherDisplayName || 'معلم'),
          visibility: x.visibility === 'moderated_open' ? 'moderated_open' : 'private_invite',
          // Secret inviteCode lives ONLY in teacher/admin-only `private/access` (never on public doc)
          inviteCode: '',
          maxMembers: Number(x.maxMembers || 25),
          memberCount: Number(x.memberCount || 1),
          active: x.active !== false,
          createdAtIso: created,
          updatedAtIso: updated,
          source: 'cloud',
        });
      }
    }
    // Include any local-only groups owned or joined by this user so nothing is hidden offline
    for (const g of local.groups) {
      if (seen.has(g.id)) continue;
      if (g.teacherUid === user.uid || (local.membersByGroup[g.id] ?? []).some((m) => m.memberUid === user.uid)) {
        seen.set(g.id, g);
      }
    }
    return { groups: Array.from(seen.values()), source: 'cloud' };
  } catch (err) {
    const visible = local.groups.filter((g) => {
      if (g.visibility === 'moderated_open') return true;
      if (g.teacherUid === user.uid || role === 'super_admin') return true;
      return (local.membersByGroup[g.id] ?? []).some((m) => m.memberUid === user.uid);
    });
    return {
      groups: visible,
      source: 'local',
      noticeAr: isOfflineOrUnavailableError(err)
        ? 'أنت غير متصل حاليًا؛ تم عرض المجموعات المحفوظة محليًا.'
        : 'المجموعات تعمل محليًا حاليًا إلى أن تُفعَّل قواعد study_groups على السحابة.',
    };
  }
}

export async function createStudyGroup(params: {
  user: User | null;
  role: PlatformRole;
  displayName: string;
  nameAr: string;
  descriptionAr: string;
  rulesAr?: string;
  visibility: StudyGroupVisibility;
  maxMembers: number;
}): Promise<{ ok: boolean; group?: StudyGroupRecord; errorAr?: string; source?: 'cloud' | 'local' }> {
  if (!canCreateStudyGroup(params.role)) {
    return {
      ok: false,
      errorAr: 'إنشاء مجموعات الدراسة محصور بالمعلمين المعتمدين (teacher) أو مالك المنصة فقط.',
    };
  }
  const validated = validateCreateGroupInput({
    nameAr: params.nameAr,
    descriptionAr: params.descriptionAr,
    rulesAr: params.rulesAr,
    maxMembers: params.maxMembers,
    visibility: params.visibility,
  });
  if (!validated.ok || !validated.clean) {
    return { ok: false, errorAr: validated.errorAr ?? 'بيانات المجموعة غير صالحة.' };
  }

  const uid = params.user?.uid ?? 'guest';
  const groupId = sanitizeId(`grp_${Date.now()}_${uid.slice(0, 6)}`);
  const inviteCode = generateInviteCode(validated.clean.nameAr);
  const nowIso = new Date().toISOString();
  const safeTeacherName = (params.displayName || 'معلم').trim().slice(0, STUDY_GROUP_LIMITS.maxDisplayNameLen);

  const record: StudyGroupRecord = {
    id: groupId,
    nameAr: validated.clean.nameAr,
    descriptionAr: validated.clean.descriptionAr,
    rulesAr: validated.clean.rulesAr,
    teacherUid: uid,
    teacherDisplayName: safeTeacherName,
    visibility: validated.clean.visibility,
    inviteCode,
    maxMembers: validated.clean.maxMembers,
    memberCount: 1,
    active: true,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    source: 'local',
  };

  const teacherMember: StudyGroupMemberRecord = {
    groupId,
    memberUid: uid,
    displayName: safeTeacherName,
    role: 'teacher',
    joinedAtIso: nowIso,
  };

  const persistLocal = () => {
    const bundle = loadLocalStudyGroupsBundle();
    bundle.groups = [record, ...bundle.groups];
    bundle.membersByGroup[groupId] = [teacherMember];
    saveLocalStudyGroupsBundle(bundle);
  };

  if (canUseCloud(params.user)) {
    try {
      const batch = writeBatch(db);
      // Public/listable group doc intentionally omits `inviteCode`
      batch.set(doc(db, 'study_groups', groupId), {
        nameAr: record.nameAr,
        descriptionAr: record.descriptionAr,
        rulesAr: record.rulesAr,
        teacherUid: params.user.uid,
        teacherDisplayName: safeTeacherName,
        visibility: record.visibility,
        maxMembers: record.maxMembers,
        memberCount: 1,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Secret invite code stored strictly in teacher/admin-only `private/access`
      batch.set(doc(db, 'study_groups', groupId, 'private', 'access'), {
        teacherUid: params.user.uid,
        inviteCode: record.inviteCode,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'study_groups', groupId, 'members', params.user.uid), {
        groupId,
        memberUid: params.user.uid,
        displayName: safeTeacherName,
        role: 'teacher',
        joinedAt: serverTimestamp(),
      });
      await batch.commit();
      const cloudRecord: StudyGroupRecord = { ...record, source: 'cloud' };
      const bundle = loadLocalStudyGroupsBundle();
      bundle.groups = [cloudRecord, ...bundle.groups.filter((g) => g.id !== groupId)];
      bundle.membersByGroup[groupId] = [teacherMember];
      saveLocalStudyGroupsBundle(bundle);
      return { ok: true, group: cloudRecord, source: 'cloud' };
    } catch (err) {
      // Never mask cloud permission/rule failures as a successful save
      return {
        ok: false,
        source: 'cloud',
        errorAr: isOfflineOrUnavailableError(err)
          ? 'تعذر الوصول إلى السحابة حاليًا لإنشاء المجموعة. حاول مجددًا عند توفر الاتصال.'
          : 'تعذر إنشاء المجموعة على السحابة. تحقق من صلاحية المعلم وتوثيق البريد وقواعد الأمان.',
      };
    }
  }

  persistLocal();
  return { ok: true, group: record, source: 'local' };
}

export async function joinStudyGroup(params: {
  user: User | null;
  displayName: string;
  group: StudyGroupRecord;
  inviteCode?: string;
}): Promise<{ ok: boolean; errorAr?: string; source?: 'cloud' | 'local' }> {
  const uid = params.user?.uid;
  if (!uid) {
    return { ok: false, errorAr: 'يجب تسجيل الدخول للانضمام إلى مجموعة دراسة.' };
  }
  if (!params.group.active) {
    return { ok: false, errorAr: 'هذه المجموعة متوقفة حاليًا.' };
  }
  if (params.group.memberCount >= params.group.maxMembers) {
    return { ok: false, errorAr: 'اكتمل العدد الأقصى للأعضاء في هذه المجموعة.' };
  }
  if (
    params.group.visibility === 'private_invite' &&
    !matchesInviteCode(params.group.inviteCode, params.inviteCode ?? '')
  ) {
    return { ok: false, errorAr: 'رمز الدعوة غير صحيح لهذه المجموعة الخاصة.' };
  }

  const safeName = (params.displayName || 'متعلم').trim().slice(0, STUDY_GROUP_LIMITS.maxDisplayNameLen);
  const member: StudyGroupMemberRecord = {
    groupId: params.group.id,
    memberUid: uid,
    displayName: safeName,
    role: 'member',
    joinedAtIso: new Date().toISOString(),
  };

  const persistLocal = () => {
    const bundle = loadLocalStudyGroupsBundle();
    const list = bundle.membersByGroup[params.group.id] ?? [];
    if (!list.some((m) => m.memberUid === uid)) {
      bundle.membersByGroup[params.group.id] = [...list, member];
      bundle.groups = bundle.groups.map((g) =>
        g.id === params.group.id ? { ...g, memberCount: Math.min(g.maxMembers, g.memberCount + 1) } : g,
      );
    }
    saveLocalStudyGroupsBundle(bundle);
  };

  if (canUseCloud(params.user) && params.group.source === 'cloud') {
    try {
      const batch = writeBatch(db);
      const cleanCode = (params.inviteCode ?? '').trim().toUpperCase();
      if (params.group.visibility === 'private_invite' && cleanCode.length >= 6) {
        batch.set(doc(db, 'study_groups', params.group.id, 'join_proofs', uid), {
          groupId: params.group.id,
          memberUid: uid,
          inviteCode: cleanCode,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'study_groups', params.group.id, 'members', uid), {
        groupId: params.group.id,
        memberUid: uid,
        displayName: safeName,
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'study_groups', params.group.id), {
        memberCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      persistLocal();
      return { ok: true, source: 'cloud' };
    } catch {
      return { ok: false, errorAr: 'تعذر الانضمام السحابي الآن. تحقق من السعة أو صلاحيات المجموعة أو الاتصال.' };
    }
  }

  persistLocal();
  return { ok: true, source: 'local' };
}

export async function leaveOrRemoveMember(params: {
  user: User | null;
  group: StudyGroupRecord;
  targetMemberUid: string;
}): Promise<{ ok: boolean; errorAr?: string }> {
  const uid = params.user?.uid ?? 'guest';
  const isSelf = uid === params.targetMemberUid;
  const isTeacherOwner = uid === params.group.teacherUid;
  if (!isSelf && !isTeacherOwner) {
    return { ok: false, errorAr: 'لا تملك صلاحية إزالة هذا العضو.' };
  }
  if (params.targetMemberUid === params.group.teacherUid) {
    return { ok: false, errorAr: 'لا يمكن للمعلم مغادرة مجموعته دون إغلاقها أو نقلها.' };
  }

  const removeLocal = () => {
    const bundle = loadLocalStudyGroupsBundle();
    const list = bundle.membersByGroup[params.group.id] ?? [];
    const next = list.filter((m) => m.memberUid !== params.targetMemberUid);
    bundle.membersByGroup[params.group.id] = next;
    bundle.groups = bundle.groups.map((g) =>
      g.id === params.group.id ? { ...g, memberCount: Math.max(1, next.length) } : g,
    );
    saveLocalStudyGroupsBundle(bundle);
  };

  if (canUseCloud(params.user) && params.group.source === 'cloud') {
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'study_groups', params.group.id, 'members', params.targetMemberUid));
      batch.delete(doc(db, 'study_groups', params.group.id, 'join_proofs', params.targetMemberUid));
      if (isSelf) {
        batch.update(doc(db, 'study_groups', params.group.id), {
          memberCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'study_groups', params.group.id), {
          memberCount: increment(-1),
          lastRemovedUid: params.targetMemberUid,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      removeLocal();
      return { ok: true };
    } catch {
      return { ok: false, errorAr: 'تعذر تحديث العضوية على السحابة حاليًا.' };
    }
  }

  removeLocal();
  return { ok: true };
}

/**
 * Allows the group's owning teacher (or super_admin) to rotate the secret invite code
 * in teacher-only `private/access`, immediately invalidating previous codes and proofs.
 */
export async function rotateGroupInviteCode(params: {
  user: User | null;
  role: PlatformRole;
  group: StudyGroupRecord;
}): Promise<{ ok: boolean; inviteCode?: string; errorAr?: string }> {
  const uid = params.user?.uid ?? 'guest';
  if (uid !== params.group.teacherUid && params.role !== 'super_admin') {
    return { ok: false, errorAr: 'تدوير رمز الدعوة محصور بمعلم المجموعة أو مالك المنصة فقط.' };
  }
  const newCode = generateInviteCode(params.group.nameAr);
  if (canUseCloud(params.user) && params.group.source === 'cloud') {
    try {
      await updateDoc(doc(db, 'study_groups', params.group.id, 'private', 'access'), {
        teacherUid: params.group.teacherUid,
        inviteCode: newCode,
        updatedAt: serverTimestamp(),
      });
    } catch {
      return { ok: false, errorAr: 'تعذر تدوير رمز الدعوة على السحابة حاليًا.' };
    }
  }
  const bundle = loadLocalStudyGroupsBundle();
  bundle.groups = bundle.groups.map((g) =>
    g.id === params.group.id ? { ...g, inviteCode: newCode, updatedAtIso: new Date().toISOString() } : g,
  );
  saveLocalStudyGroupsBundle(bundle);
  return { ok: true, inviteCode: newCode };
}

export async function fetchGroupDetails(params: {
  user: User | null;
  group: StudyGroupRecord;
}): Promise<{
  members: StudyGroupMemberRecord[];
  assignments: StudyGroupAssignmentRecord[];
  submissions: Record<string, StudyGroupSubmissionRecord[]>;
}> {
  const bundle = loadLocalStudyGroupsBundle();
  const localMembers = bundle.membersByGroup[params.group.id] ?? [];
  const localAssignments = bundle.assignmentsByGroup[params.group.id] ?? [];
  const localSubs: Record<string, StudyGroupSubmissionRecord[]> = {};
  for (const a of localAssignments) {
    localSubs[a.id] = bundle.submissionsByAssignment[submissionKey(params.group.id, a.id)] ?? [];
  }

  if (!canUseCloud(params.user) || params.group.source !== 'cloud') {
    return { members: localMembers, assignments: localAssignments, submissions: localSubs };
  }

  try {
    const [mSnap, aSnap] = await Promise.all([
      getDocs(query(collection(db, 'study_groups', params.group.id, 'members'), limit(50))),
      getDocs(query(collection(db, 'study_groups', params.group.id, 'assignments'), limit(40))),
    ]);
    const members: StudyGroupMemberRecord[] = mSnap.docs.map((d) => {
      const x = d.data();
      return {
        groupId: params.group.id,
        memberUid: String(x.memberUid || d.id),
        displayName: String(x.displayName || 'عضو'),
        role: x.role === 'teacher' ? 'teacher' : 'member',
        joinedAtIso: x.joinedAt && typeof x.joinedAt.toDate === 'function' ? x.joinedAt.toDate().toISOString() : '',
      };
    });
    const assignments: StudyGroupAssignmentRecord[] = aSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        groupId: params.group.id,
        teacherUid: String(x.teacherUid || ''),
        titleAr: String(x.titleAr || ''),
        instructionsAr: String(x.instructionsAr || ''),
        targetRoute: (x.targetRoute in TARGET_ROUTE_LABELS_AR ? x.targetRoute : 'memorize') as StudyGroupTargetRoute,
        dueDateIso: String(x.dueDateIso || ''),
        createdAtIso: x.createdAt && typeof x.createdAt.toDate === 'function' ? x.createdAt.toDate().toISOString() : '',
      };
    });
    const submissions: Record<string, StudyGroupSubmissionRecord[]> = { ...localSubs };
    const isTeacher = params.user.uid === params.group.teacherUid;
    await Promise.all(
      assignments.map(async (a) => {
        try {
          if (isTeacher) {
            const sSnap = await getDocs(
              query(
                collection(db, 'study_groups', params.group.id, 'assignments', a.id, 'submissions'),
                limit(50),
              ),
            );
            submissions[a.id] = sSnap.docs.map((sd) => {
              const sx = sd.data();
              return {
                groupId: params.group.id,
                assignmentId: a.id,
                studentUid: String(sx.studentUid || sd.id),
                studentDisplayName: String(sx.studentDisplayName || 'متعلم'),
                status:
                  sx.status === 'reviewed'
                    ? 'reviewed'
                    : sx.status === 'submitted'
                      ? 'submitted'
                      : 'in_progress',
                noteAr: String(sx.noteAr || ''),
                teacherFeedbackAr:
                  typeof sx.teacherFeedbackAr === 'string' ? sx.teacherFeedbackAr : undefined,
                updatedAtIso:
                  sx.updatedAt && typeof sx.updatedAt.toDate === 'function'
                    ? sx.updatedAt.toDate().toISOString()
                    : '',
              };
            });
          } else {
            const ownRef = doc(
              db,
              'study_groups',
              params.group.id,
              'assignments',
              a.id,
              'submissions',
              params.user!.uid,
            );
            const ownSnap = await getDoc(ownRef);
            if (ownSnap.exists()) {
              const sx = ownSnap.data();
              const mine: StudyGroupSubmissionRecord = {
                groupId: params.group.id,
                assignmentId: a.id,
                studentUid: String(sx.studentUid || ownSnap.id),
                studentDisplayName: String(sx.studentDisplayName || 'متعلم'),
                status:
                  sx.status === 'reviewed'
                    ? 'reviewed'
                    : sx.status === 'submitted'
                      ? 'submitted'
                      : 'in_progress',
                noteAr: String(sx.noteAr || ''),
                teacherFeedbackAr:
                  typeof sx.teacherFeedbackAr === 'string' ? sx.teacherFeedbackAr : undefined,
                updatedAtIso:
                  sx.updatedAt && typeof sx.updatedAt.toDate === 'function'
                    ? sx.updatedAt.toDate().toISOString()
                    : '',
              };
              const rest = (submissions[a.id] ?? []).filter((s) => s.studentUid !== mine.studentUid);
              submissions[a.id] = [mine, ...rest];
            }
          }
        } catch {
          // keep local submissions fallback for this assignment
        }
      }),
    );
    return { members, assignments, submissions };
  } catch {
    return { members: localMembers, assignments: localAssignments, submissions: localSubs };
  }
}

export async function createGroupAssignment(params: {
  user: User | null;
  group: StudyGroupRecord;
  titleAr: string;
  instructionsAr: string;
  targetRoute: StudyGroupTargetRoute;
  dueDateIso: string;
}): Promise<{ ok: boolean; assignment?: StudyGroupAssignmentRecord; errorAr?: string }> {
  const uid = params.user?.uid ?? 'guest';
  if (uid !== params.group.teacherUid) {
    return { ok: false, errorAr: 'إضافة الواجبات محصورة بمعلم المجموعة فقط.' };
  }
  const validated = validateAssignmentInput({
    titleAr: params.titleAr,
    instructionsAr: params.instructionsAr,
    targetRoute: params.targetRoute,
    dueDateIso: params.dueDateIso,
  });
  if (!validated.ok || !validated.clean) {
    return { ok: false, errorAr: validated.errorAr ?? 'بيانات الواجب غير صالحة.' };
  }

  const assignmentId = sanitizeId(`asg_${Date.now()}`);
  const assignment: StudyGroupAssignmentRecord = {
    id: assignmentId,
    groupId: params.group.id,
    teacherUid: uid,
    titleAr: validated.clean.titleAr,
    instructionsAr: validated.clean.instructionsAr,
    targetRoute: validated.clean.targetRoute,
    dueDateIso: validated.clean.dueDateIso,
    createdAtIso: new Date().toISOString(),
  };

  const persistLocal = () => {
    const bundle = loadLocalStudyGroupsBundle();
    const list = bundle.assignmentsByGroup[params.group.id] ?? [];
    bundle.assignmentsByGroup[params.group.id] = [assignment, ...list];
    saveLocalStudyGroupsBundle(bundle);
  };

  if (canUseCloud(params.user) && params.group.source === 'cloud') {
    try {
      await setDoc(doc(db, 'study_groups', params.group.id, 'assignments', assignmentId), {
        groupId: params.group.id,
        teacherUid: params.user.uid,
        titleAr: assignment.titleAr,
        instructionsAr: assignment.instructionsAr,
        targetRoute: assignment.targetRoute,
        dueDateIso: assignment.dueDateIso,
        createdAt: serverTimestamp(),
      });
      persistLocal();
      return { ok: true, assignment };
    } catch (err) {
      return {
        ok: false,
        errorAr: isOfflineOrUnavailableError(err)
          ? 'تعذر حفظ الواجب لعدم توفر الاتصال بالسحابة حاليًا.'
          : 'رفضت السحابة إنشاء الواجب. تحقق من صلاحية معلم المجموعة.',
      };
    }
  }

  persistLocal();
  return { ok: true, assignment };
}

export async function submitAssignmentUpdate(params: {
  user: User | null;
  displayName: string;
  group: StudyGroupRecord;
  assignmentId: string;
  noteAr: string;
  status: 'in_progress' | 'submitted';
}): Promise<{ ok: boolean; submission?: StudyGroupSubmissionRecord; errorAr?: string }> {
  const uid = params.user?.uid;
  if (!uid) {
    return { ok: false, errorAr: 'يجب تسجيل الدخول لتسليم الواجب.' };
  }
  const cleanNote = params.noteAr.trim().slice(0, STUDY_GROUP_LIMITS.maxNoteLen);
  const safeName = (params.displayName || 'متعلم').trim().slice(0, STUDY_GROUP_LIMITS.maxDisplayNameLen);
  const sub: StudyGroupSubmissionRecord = {
    groupId: params.group.id,
    assignmentId: params.assignmentId,
    studentUid: uid,
    studentDisplayName: safeName,
    status: params.status,
    noteAr: cleanNote,
    updatedAtIso: new Date().toISOString(),
  };

  const persistLocal = () => {
    const bundle = loadLocalStudyGroupsBundle();
    const key = submissionKey(params.group.id, params.assignmentId);
    const list = bundle.submissionsByAssignment[key] ?? [];
    bundle.submissionsByAssignment[key] = [sub, ...list.filter((s) => s.studentUid !== uid)];
    saveLocalStudyGroupsBundle(bundle);
  };

  if (canUseCloud(params.user) && params.group.source === 'cloud') {
    try {
      const ref = doc(db, 'study_groups', params.group.id, 'assignments', params.assignmentId, 'submissions', uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          status: sub.status,
          noteAr: sub.noteAr,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          groupId: params.group.id,
          assignmentId: params.assignmentId,
          studentUid: uid,
          studentDisplayName: safeName,
          status: sub.status,
          noteAr: sub.noteAr,
          updatedAt: serverTimestamp(),
        });
      }
      persistLocal();
      return { ok: true, submission: sub };
    } catch (err) {
      return {
        ok: false,
        errorAr: isOfflineOrUnavailableError(err)
          ? 'تعذر تسليم الواجب لعدم توفر الاتصال بالسحابة حاليًا.'
          : 'تعذر حفظ تسليم الواجب على السحابة. تحقق من عضويتك وصلاحياتك.',
      };
    }
  }

  persistLocal();
  return { ok: true, submission: sub };
}

/**
 * Allows only the group's owning teacher (or super_admin) to review a student submission
 * and record brief constructive Arabic feedback.
 */
export async function reviewAssignmentSubmission(params: {
  user: User | null;
  role: PlatformRole;
  group: StudyGroupRecord;
  assignmentId: string;
  studentUid: string;
  feedbackAr: string;
}): Promise<{ ok: boolean; submission?: StudyGroupSubmissionRecord; errorAr?: string; source?: 'cloud' | 'local' }> {
  const uid = params.user?.uid ?? 'guest';
  const isAuthorized = uid === params.group.teacherUid || params.role === 'super_admin';
  if (!isAuthorized) {
    return { ok: false, errorAr: 'إضافة ملاحظة المراجعة محصورة بمعلم المجموعة أو مالك المنصة فقط.' };
  }
  const cleanFeedback = params.feedbackAr.trim().slice(0, STUDY_GROUP_LIMITS.maxNoteLen);
  if (cleanFeedback.length < 2) {
    return { ok: false, errorAr: 'اكتب ملاحظة مراجعة واضحة (حرفان على الأقل).' };
  }

  const bundle = loadLocalStudyGroupsBundle();
  const key = submissionKey(params.group.id, params.assignmentId);
  const list = bundle.submissionsByAssignment[key] ?? [];
  const existing = list.find((s) => s.studentUid === params.studentUid);
  const updated: StudyGroupSubmissionRecord = {
    groupId: params.group.id,
    assignmentId: params.assignmentId,
    studentUid: params.studentUid,
    studentDisplayName: existing?.studentDisplayName ?? 'متعلم',
    status: 'reviewed',
    noteAr: existing?.noteAr ?? '',
    teacherFeedbackAr: cleanFeedback,
    updatedAtIso: new Date().toISOString(),
  };

  const persistLocal = () => {
    bundle.submissionsByAssignment[key] = [
      updated,
      ...list.filter((s) => s.studentUid !== params.studentUid),
    ];
    saveLocalStudyGroupsBundle(bundle);
  };

  if (canUseCloud(params.user) && params.group.source === 'cloud') {
    try {
      const ref = doc(
        db,
        'study_groups',
        params.group.id,
        'assignments',
        params.assignmentId,
        'submissions',
        params.studentUid,
      );
      await updateDoc(ref, {
        status: 'reviewed',
        teacherFeedbackAr: cleanFeedback,
        updatedAt: serverTimestamp(),
      });
      persistLocal();
      return { ok: true, submission: updated, source: 'cloud' };
    } catch (err) {
      return {
        ok: false,
        source: 'cloud',
        errorAr: isOfflineOrUnavailableError(err)
          ? 'تعذر حفظ الملاحظة لعدم توفر الاتصال بالسحابة حاليًا.'
          : 'تعذر تحديث حالة المراجعة على السحابة. تحقق من صلاحية المعلم.',
      };
    }
  }

  persistLocal();
  return { ok: true, submission: updated, source: 'local' };
}

/**
 * Looks up a local-only study group by ID and invite code.
 * Cloud `private_invite` groups never expose `inviteCode` on public documents;
 * use `joinPrivateCloudGroupByIdAndCode` so Firestore verifies the invite code server-side.
 */
export async function lookupPrivateGroupByIdAndCode(params: {
  user: User | null;
  groupId: string;
  inviteCode: string;
}): Promise<{ ok: boolean; group?: StudyGroupRecord; requiresDirectCloudJoin?: boolean; errorAr?: string }> {
  const cleanId = sanitizeId(params.groupId.trim());
  const cleanCode = params.inviteCode.trim().toUpperCase();
  if (!cleanId || cleanCode.length < 6) {
    return { ok: false, errorAr: 'أدخل معرّف المجموعة ورمز الدعوة الصحيحين.' };
  }
  const bundle = loadLocalStudyGroupsBundle();
  const localHit = bundle.groups.find((g) => g.id === cleanId);
  if (localHit && localHit.source !== 'cloud') {
    if (!matchesInviteCode(localHit.inviteCode, cleanCode)) {
      return { ok: false, errorAr: 'رمز الدعوة لا يطابق هذه المجموعة.' };
    }
    return { ok: true, group: localHit };
  }
  if (!canUseCloud(params.user)) {
    return { ok: false, errorAr: 'لم يُعثر على المجموعة محليًا. سجّل دخولك للبحث السحابي.' };
  }
  // Cloud private_invite groups keep inviteCode strictly inside teacher-only `private/access`.
  // Never attempt to read `inviteCode` from public `study_groups/{groupId}`.
  return {
    ok: false,
    requiresDirectCloudJoin: true,
    errorAr: 'يتم التحقق من رمز الدعوة عبر الخادم مباشرة عند الانضمام دون كشف بيانات المجموعة.',
  };
}

/**
 * Joins a cloud `private_invite` study group directly by writing `members/{uid}`
 * with `inviteCode` so Firestore rules verify the invite code server-side without
 * exposing private group details to non-members beforehand.
 */
export async function joinPrivateCloudGroupByIdAndCode(params: {
  user: User | null;
  displayName: string;
  groupId: string;
  inviteCode: string;
}): Promise<{ ok: boolean; group?: StudyGroupRecord; errorAr?: string }> {
  const cleanId = sanitizeId(params.groupId.trim());
  const cleanCode = params.inviteCode.trim().toUpperCase();
  if (!cleanId || cleanCode.length < 6) {
    return { ok: false, errorAr: 'أدخل معرّف المجموعة ورمز الدعوة الصحيحين.' };
  }
  if (!canUseCloud(params.user) || !params.user) {
    return { ok: false, errorAr: 'يتطلب الانضمام لمجموعة خاصة حسابًا مسجّلًا وموثق البريد الإلكتروني.' };
  }

  const safeName = (params.displayName || 'متعلم').trim().slice(0, STUDY_GROUP_LIMITS.maxDisplayNameLen);
  try {
    const batch = writeBatch(db);
    // Proof doc is self/teacher/admin-only and validated against `private/access`
    batch.set(doc(db, 'study_groups', cleanId, 'join_proofs', params.user.uid), {
      groupId: cleanId,
      memberUid: params.user.uid,
      inviteCode: cleanCode,
      createdAt: serverTimestamp(),
    });
    // Public member doc stores zero inviteCode secret
    batch.set(doc(db, 'study_groups', cleanId, 'members', params.user.uid), {
      groupId: cleanId,
      memberUid: params.user.uid,
      displayName: safeName,
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'study_groups', cleanId), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    const snap = await getDoc(doc(db, 'study_groups', cleanId));
    if (!snap.exists()) {
      return { ok: false, errorAr: 'تم التحقق لكن تعذر قراءة بيانات المجموعة حاليًا.' };
    }
    const x = snap.data();
    const record: StudyGroupRecord = {
      id: snap.id,
      nameAr: String(x.nameAr || ''),
      descriptionAr: String(x.descriptionAr || ''),
      rulesAr: String(x.rulesAr || ''),
      teacherUid: String(x.teacherUid || ''),
      teacherDisplayName: String(x.teacherDisplayName || 'معلم'),
      visibility: x.visibility === 'moderated_open' ? 'moderated_open' : 'private_invite',
      inviteCode: '',
      maxMembers: Number(x.maxMembers || 25),
      memberCount: Number(x.memberCount || 1),
      active: x.active !== false,
      createdAtIso: '',
      updatedAtIso: '',
      source: 'cloud',
    };
    const bundle = loadLocalStudyGroupsBundle();
    if (!bundle.groups.some((g) => g.id === record.id)) {
      bundle.groups = [record, ...bundle.groups];
    }
    const members = bundle.membersByGroup[record.id] ?? [];
    if (!members.some((m) => m.memberUid === params.user!.uid)) {
      bundle.membersByGroup[record.id] = [
        ...members,
        {
          groupId: record.id,
          memberUid: params.user.uid,
          displayName: safeName,
          role: 'member',
          joinedAtIso: new Date().toISOString(),
        },
      ];
    }
    saveLocalStudyGroupsBundle(bundle);
    return { ok: true, group: record };
  } catch {
    return {
      ok: false,
      errorAr: 'تعذر الانضمام إلى المجموعة الخاصة. تحقق من صحة المعرّف ورمز الدعوة وسعة المجموعة وتوثيق بريدك.',
    };
  }
}

/**
 * Deletes a teacher-owned study group together with ALL paginated child collections
 * (`submissions` -> `assignments` -> `join_proofs` -> `private/access` -> `members` + group doc in atomic batch).
 * Surfaces errors rather than silently hiding incomplete deletions.
 */
export async function deleteStudyGroupWithChildren(groupId: string): Promise<void> {
  const cleanId = sanitizeId(groupId);
  if (!cleanId) return;

  // 1. Delete all assignments and their submissions (paginated beyond 100)
  for (let page = 0; page < 20; page++) {
    const assignmentsSnap = await getDocs(
      query(collection(db, 'study_groups', cleanId, 'assignments'), limit(100)),
    );
    if (assignmentsSnap.empty) break;
    for (const assignDoc of assignmentsSnap.docs) {
      for (let subPage = 0; subPage < 20; subPage++) {
        const subsSnap = await getDocs(
          query(collection(db, 'study_groups', cleanId, 'assignments', assignDoc.id, 'submissions'), limit(100)),
        );
        if (subsSnap.empty) break;
        const subBatch = writeBatch(db);
        for (const subDoc of subsSnap.docs) {
          subBatch.delete(doc(db, 'study_groups', cleanId, 'assignments', assignDoc.id, 'submissions', subDoc.id));
        }
        await subBatch.commit();
        if (subsSnap.size < 100) break;
      }
      await deleteDoc(doc(db, 'study_groups', cleanId, 'assignments', assignDoc.id));
    }
    if (assignmentsSnap.size < 100) break;
  }

  // 2. Delete private access doc if present (ignore only missing doc)
  try {
    await deleteDoc(doc(db, 'study_groups', cleanId, 'private', 'access'));
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code).toLowerCase()
        : '';
    if (code !== 'not-found') {
      throw err;
    }
  }

  // 3. Delete members, join_proofs, and parent group doc atomically (max 50 members per group rule)
  const membersSnap = await getDocs(query(collection(db, 'study_groups', cleanId, 'members'), limit(100)));
  const finalBatch = writeBatch(db);
  for (const memberDoc of membersSnap.docs) {
    finalBatch.delete(doc(db, 'study_groups', cleanId, 'join_proofs', memberDoc.id));
    finalBatch.delete(doc(db, 'study_groups', cleanId, 'members', memberDoc.id));
  }
  finalBatch.delete(doc(db, 'study_groups', cleanId));
  await finalBatch.commit();
}

/**
 * Removes a student's own cloud memberships, join proofs, and local-known submissions
 * across ALL devices using a `collectionGroup('members')` query (falling back to local list).
 * Each cloud membership delete atomically decrements `memberCount` by 1.
 */
export async function cleanupStudentGroupRecords(studentUid: string): Promise<void> {
  if (!studentUid) return;
  const processedGroups = new Set<string>();
  const bundle = loadLocalStudyGroupsBundle(studentUid);

  // 1. Cross-device cloud discovery via collectionGroup
  try {
    const memberGroupsSnap = await getDocs(
      query(collectionGroup(db, 'members'), where('memberUid', '==', studentUid), limit(50)),
    );
    for (const mDoc of memberGroupsSnap.docs) {
      const data = mDoc.data();
      if (data.role !== 'member') continue;
      const groupId = sanitizeId(String(data.groupId || mDoc.ref.parent.parent?.id || ''));
      if (!groupId || processedGroups.has(groupId)) continue;
      processedGroups.add(groupId);

      // Delete own submission in any local-known assignments for this group
      const assignments = bundle.assignmentsByGroup[groupId] ?? [];
      for (const a of assignments) {
        await deleteDoc(doc(db, 'study_groups', groupId, 'assignments', a.id, 'submissions', studentUid)).catch(() => {});
      }

      const batch = writeBatch(db);
      batch.delete(doc(db, 'study_groups', groupId, 'members', studentUid));
      batch.delete(doc(db, 'study_groups', groupId, 'join_proofs', studentUid));
      batch.update(doc(db, 'study_groups', groupId), {
        memberCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit().catch(() => {});
    }
  } catch {
    // Fallback to local-known memberships if offline or rules not yet deployed
  }

  // 2. Fallback for any local-known cloud groups not returned by collectionGroup
  for (const group of bundle.groups) {
    if (group.source !== 'cloud' || group.teacherUid === studentUid || processedGroups.has(group.id)) continue;
    const isMember = (bundle.membersByGroup[group.id] ?? []).some((m) => m.memberUid === studentUid);
    if (!isMember) continue;
    const assignments = bundle.assignmentsByGroup[group.id] ?? [];
    for (const a of assignments) {
      await deleteDoc(doc(db, 'study_groups', group.id, 'assignments', a.id, 'submissions', studentUid)).catch(() => {});
    }
    const batch = writeBatch(db);
    batch.delete(doc(db, 'study_groups', group.id, 'members', studentUid));
    batch.delete(doc(db, 'study_groups', group.id, 'join_proofs', studentUid));
    batch.update(doc(db, 'study_groups', group.id), {
      memberCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit().catch(() => {});
  }
}
