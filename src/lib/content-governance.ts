import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  AQIDAH_LESSONS,
  SALAH_INFO,
  SALAH_STEPS,
  WORSHIP_PRACTICAL_QUIZ,
  WUDU_COMMON_MISTAKES_META,
  WUDU_INTRO,
  WUDU_STEPS,
} from '../data/kidsAqidahAndWorship';
import { MATCH_QA_BANK, TRUE_FALSE_BANK } from '../data/kidsGamesData';
import { ADHKAR_ITEMS, MANNERS_LESSONS } from '../data/kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from '../data/kidsProphetsAndSeerah';
import type { ReviewStatus } from '../types/kids';
import { db } from './firebase';

export type GovernedCategory =
  | 'aqidah'
  | 'worship'
  | 'prophets'
  | 'seerah_kids'
  | 'manners'
  | 'adhkar'
  | 'games';

export interface ContentReviewDecision {
  itemId: string;
  category: GovernedCategory;
  status: ReviewStatus;
  sourceRef: string;
  reviewerNote?: string;
  reviewedByUid?: string;
  reviewedByAi: false;
  updatedAtIso?: string;
}

export interface GovernedCatalogEntry {
  id: string;
  title: string;
  category: GovernedCategory;
  categoryLabelAr: string;
  sourceRef: string;
  defaultStatus: ReviewStatus;
}

export const REVIEW_STATUS_LABELS_AR: Record<ReviewStatus, string> = {
  pending_review: 'قيد المراجعة',
  approved: 'معتمد',
  rejected: 'مرفوض',
};

export const GOVERNED_CATEGORY_LABELS_AR: Record<GovernedCategory, string> = {
  aqidah: 'العقيدة للأطفال',
  worship: 'الوضوء والصلاة للأطفال',
  prophets: 'قصص الأنبياء',
  seerah_kids: 'السيرة للأطفال',
  manners: 'الآداب والأخلاق',
  adhkar: 'الأذكار والأدعية',
  games: 'بنك الألعاب التعليمية',
};

/**
 * Complete catalog of religious educational items subject to the 3-state
 * human review gate before being visible to end users.
 */
export function buildGovernedCatalog(): GovernedCatalogEntry[] {
  return [
    ...AQIDAH_LESSONS.map((x) => ({
      id: x.id,
      title: x.title,
      category: 'aqidah' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.aqidah,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
    {
      id: WUDU_INTRO.id,
      title: WUDU_INTRO.title,
      category: 'worship' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.worship,
      sourceRef: WUDU_INTRO.sourceRef,
      defaultStatus: WUDU_INTRO.reviewStatus,
    },
    {
      id: WUDU_COMMON_MISTAKES_META.id,
      title: WUDU_COMMON_MISTAKES_META.title,
      category: 'worship' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.worship,
      sourceRef: WUDU_COMMON_MISTAKES_META.sourceRef,
      defaultStatus: WUDU_COMMON_MISTAKES_META.reviewStatus,
    },
    ...WUDU_STEPS.map((x) => ({
      id: x.id,
      title: `الوضوء (${x.order}): ${x.title}`,
      category: 'worship' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.worship,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
    {
      id: SALAH_INFO.id,
      title: SALAH_INFO.title,
      category: 'worship' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.worship,
      sourceRef: SALAH_INFO.sourceRef,
      defaultStatus: SALAH_INFO.reviewStatus,
    },
    ...SALAH_STEPS.map((x) => ({
      id: x.id,
      title: `الصلاة (${x.order}): ${x.title}`,
      category: 'worship' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.worship,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
    ...WORSHIP_PRACTICAL_QUIZ.map((x) => ({
      id: x.id,
      title: `سؤال عملي: ${x.question}`,
      category: 'worship' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.worship,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
    ...PROPHETS_STORIES.map((x) => ({
      id: x.id,
      title: `${x.nameAr} — ${x.titleAr}`,
      category: 'prophets' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.prophets,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
    ...KIDS_SEERAH_STAGES.map((x) => ({
      id: x.id,
      title: x.titleAr,
      category: 'seerah_kids' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.seerah_kids,
      sourceRef: x.sources.join(' · '),
      defaultStatus: x.reviewStatus,
    })),
    ...MANNERS_LESSONS.map((x) => ({
      id: x.id,
      title: x.title,
      category: 'manners' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.manners,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
    ...ADHKAR_ITEMS.map((x) => ({
      id: x.id,
      title: x.title,
      category: 'adhkar' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.adhkar,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
    ...TRUE_FALSE_BANK.map((x) => ({
      id: x.id,
      title: `صح أم خطأ: ${x.statement}`,
      category: 'games' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.games,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
    ...MATCH_QA_BANK.map((x) => ({
      id: x.id,
      title: `مطابقة: ${x.question}`,
      category: 'games' as const,
      categoryLabelAr: GOVERNED_CATEGORY_LABELS_AR.games,
      sourceRef: x.sourceRef,
      defaultStatus: x.reviewStatus,
    })),
  ];
}

/**
 * Resolves the effective review status for an item.
 * AI is strictly forbidden from altering this status.
 * Defaults to 'pending_review' (fail-closed) if no verified human decision exists.
 */
export function getEffectiveContentStatus(
  itemId: string,
  defaultStatus: ReviewStatus,
  decisions: Record<string, ContentReviewDecision>,
): ReviewStatus {
  const decision = decisions[itemId];
  if (
    decision &&
    decision.reviewedByAi === false &&
    (decision.status === 'approved' || decision.status === 'pending_review' || decision.status === 'rejected')
  ) {
    return decision.status;
  }
  return defaultStatus;
}

/**
 * Strict visibility policy: ONLY human-approved content is visible to end users.
 */
export function isVisibleToUsers(status: ReviewStatus): boolean {
  return status === 'approved';
}

export function filterApprovedContent<T extends { id: string; reviewStatus: ReviewStatus }>(
  items: T[],
  decisions: Record<string, ContentReviewDecision>,
): T[] {
  return items.filter((item) => isVisibleToUsers(getEffectiveContentStatus(item.id, item.reviewStatus, decisions)));
}

const CONTENT_REVIEW_CACHE_TTL_MS = 60_000;
let cachedDecisions: Record<string, ContentReviewDecision> | null = null;
let cachedDecisionsAtMs = 0;
let inFlightDecisionsPromise: Promise<Record<string, ContentReviewDecision>> | null = null;
let cacheEpoch = 0;

/** Clears cached review decisions (called automatically after saving a human review decision). */
export function invalidateContentReviewCache(): void {
  cacheEpoch += 1;
  cachedDecisions = null;
  cachedDecisionsAtMs = 0;
  inFlightDecisionsPromise = null;
}

export async function fetchContentReviewDecisions(
  options?: { forceRefresh?: boolean },
): Promise<Record<string, ContentReviewDecision>> {
  const now = Date.now();
  if (
    !options?.forceRefresh &&
    cachedDecisions !== null &&
    now - cachedDecisionsAtMs < CONTENT_REVIEW_CACHE_TTL_MS
  ) {
    return { ...cachedDecisions };
  }

  if (!options?.forceRefresh && inFlightDecisionsPromise) {
    return inFlightDecisionsPromise.then((res) => ({ ...res }));
  }

  const reqEpoch = ++cacheEpoch;
  const request = (async (): Promise<Record<string, ContentReviewDecision>> => {
    const map: Record<string, ContentReviewDecision> = {};
    try {
      const q = query(collection(db, 'content_reviews'), limit(500));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        const data = d.data();
        const status = data.status;
        if (status !== 'approved' && status !== 'pending_review' && status !== 'rejected') continue;
        if (data.reviewedByAi !== false) continue;
        const ts = data.updatedAt as { toDate?: () => Date } | undefined;
        map[String(data.itemId || d.id)] = {
          itemId: String(data.itemId || d.id),
          category: data.category as GovernedCategory,
          status,
          sourceRef: String(data.sourceRef || ''),
          // Reviewer UID and internal notes live ONLY in staff-only `content_reviews_audit`.
          reviewedByAi: false,
          updatedAtIso: typeof ts?.toDate === 'function' ? ts.toDate().toISOString() : undefined,
        };
      }
      if (reqEpoch === cacheEpoch) {
        cachedDecisions = map;
        cachedDecisionsAtMs = Date.now();
      }
      return { ...map };
    } catch {
      // Fail-closed: do NOT cache failed reads; return empty map so unapproved items remain hidden
      return {};
    } finally {
      if (reqEpoch === cacheEpoch) {
        inFlightDecisionsPromise = null;
      }
    }
  })();

  inFlightDecisionsPromise = request;
  return request;
}

export interface ReviewHistoryAuditDoc {
  id: string;
  itemId: string;
  fromStage: string;
  toStage: string;
  actorUid: string;
  authorUid: string;
  sourceRef: string;
  noteAr?: string;
  reviewedByAi: false;
  createdAtIso?: string;
}

export async function fetchContentReviewHistory(maxItems = 40): Promise<ReviewHistoryAuditDoc[]> {
  try {
    const q = query(collection(db, 'content_review_history'), limit(Math.min(100, Math.max(1, maxItems))));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as { toDate?: () => Date } | undefined;
        return {
          id: d.id,
          itemId: String(data.itemId || ''),
          fromStage: String(data.fromStage || ''),
          toStage: String(data.toStage || ''),
          actorUid: String(data.actorUid || ''),
          authorUid: String(data.authorUid || ''),
          sourceRef: String(data.sourceRef || ''),
          noteAr: typeof data.noteAr === 'string' ? data.noteAr : undefined,
          reviewedByAi: false as const,
          createdAtIso: typeof ts?.toDate === 'function' ? ts.toDate().toISOString() : undefined,
        };
      })
      .sort((a, b) => (b.createdAtIso ?? '').localeCompare(a.createdAtIso ?? ''));
  } catch {
    return [];
  }
}

export function validateContentReviewDecision(params: {
  reviewerUid: string;
  authorUid: string;
  status: ReviewStatus;
  reviewedByAi: boolean;
}): { ok: true } | { ok: false; reasonAr: string } {
  if (params.reviewedByAi) {
    return { ok: false, reasonAr: 'ممنوع اعتماد أي محتوى ديني بواسطة الذكاء الاصطناعي.' };
  }
  const cleanReviewer = params.reviewerUid.trim();
  const cleanAuthor = params.authorUid.trim();
  if (!cleanReviewer) {
    return { ok: false, reasonAr: 'معرّف المراجع غير صالح.' };
  }
  if (!cleanAuthor) {
    return { ok: false, reasonAr: 'معرّف مؤلف المحتوى مفقود؛ لا يمكن التحقق من فصل الصلاحيات.' };
  }
  if (params.status === 'approved' && cleanAuthor === cleanReviewer) {
    return {
      ok: false,
      reasonAr: 'ممنوع اعتماد المحتوى ذاتيًا: لا يمكن للمؤلف اعتماد عنصره بنفسه.',
    };
  }
  return { ok: true };
}

export async function saveContentReviewDecision(params: {
  item: GovernedCatalogEntry;
  status: ReviewStatus;
  previousStatus?: ReviewStatus;
  reviewerNote?: string;
  reviewerUid: string;
  authorUid?: string;
}): Promise<void> {
  // Never rewrite a matching reviewer's UID into a synthetic author placeholder.
  // Static catalog items legitimately originate from 'editorial_catalog_source'.
  const resolvedAuthorUid = (params.authorUid ?? 'editorial_catalog_source').trim().slice(0, 128);
  const check = validateContentReviewDecision({
    reviewerUid: params.reviewerUid,
    authorUid: resolvedAuthorUid,
    status: params.status,
    reviewedByAi: false,
  });
  if (!check.ok) {
    throw new Error(check.reasonAr);
  }

  const cleanNote = params.reviewerNote?.trim();
  const historyId = `hist_${params.item.id}_${Date.now()}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const toStage =
    params.status === 'approved'
      ? 'approved'
      : params.status === 'rejected'
        ? 'rejected'
        : 'sharia_review';
  const fromStage =
    params.previousStatus === 'approved'
      ? 'approved'
      : params.previousStatus === 'rejected'
        ? 'rejected'
        : 'sharia_review';

  // Single atomic batch: if public status, staff audit, OR immutable history fails,
  // the ENTIRE decision rolls back so no un-audited review state can ever persist.
  const batch = writeBatch(db);

  // Public publish status doc — intentionally excludes reviewer UID & internal Sharia notes
  batch.set(doc(db, 'content_reviews', params.item.id), {
    itemId: params.item.id,
    category: params.item.category,
    status: params.status,
    sourceRef: params.item.sourceRef.slice(0, 600),
    authorUid: resolvedAuthorUid,
    reviewedByAi: false,
    updatedAt: serverTimestamp(),
  });

  // Staff-only audit record holding reviewer UID and internal note
  const privateAuditPayload: Record<string, unknown> = {
    itemId: params.item.id,
    category: params.item.category,
    status: params.status,
    sourceRef: params.item.sourceRef.slice(0, 600),
    reviewedByUid: params.reviewerUid,
    reviewedByAi: false,
    updatedAt: serverTimestamp(),
  };
  if (cleanNote) {
    privateAuditPayload.reviewerNote = cleanNote.slice(0, 500);
  }
  batch.set(doc(db, 'content_reviews_audit', params.item.id), privateAuditPayload);

  // Append-only immutable audit history
  const auditPayload: Record<string, unknown> = {
    itemId: params.item.id.slice(0, 128),
    fromStage,
    toStage,
    actorUid: params.reviewerUid,
    authorUid: resolvedAuthorUid,
    sourceRef: params.item.sourceRef.slice(0, 600),
    reviewedByAi: false,
    createdAt: serverTimestamp(),
  };
  if (cleanNote) auditPayload.noteAr = cleanNote.slice(0, 500);
  batch.set(doc(db, 'content_review_history', historyId), auditPayload);

  await batch.commit();
  invalidateContentReviewCache();
}
