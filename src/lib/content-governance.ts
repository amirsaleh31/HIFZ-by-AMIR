import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { AQIDAH_LESSONS } from '../data/kidsAqidahAndWorship';
import { ADHKAR_ITEMS, MANNERS_LESSONS } from '../data/kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from '../data/kidsProphetsAndSeerah';
import type { ReviewStatus } from '../types/kids';
import { db } from './firebase';

export type GovernedCategory =
  | 'aqidah'
  | 'prophets'
  | 'seerah_kids'
  | 'manners'
  | 'adhkar';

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
  prophets: 'قصص الأنبياء',
  seerah_kids: 'السيرة للأطفال',
  manners: 'الآداب والأخلاق',
  adhkar: 'الأذكار والأدعية',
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

export async function fetchContentReviewDecisions(): Promise<Record<string, ContentReviewDecision>> {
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
        reviewerNote: typeof data.reviewerNote === 'string' ? data.reviewerNote : undefined,
        reviewedByUid: typeof data.reviewedByUid === 'string' ? data.reviewedByUid : undefined,
        reviewedByAi: false,
        updatedAtIso: typeof ts?.toDate === 'function' ? ts.toDate().toISOString() : undefined,
      };
    }
  } catch {
    // Fail-closed: return empty map so unapproved items remain hidden if offline or unreachable
    return {};
  }
  return map;
}

export async function saveContentReviewDecision(params: {
  item: GovernedCatalogEntry;
  status: ReviewStatus;
  reviewerNote?: string;
  reviewerUid: string;
}): Promise<void> {
  const ref = doc(db, 'content_reviews', params.item.id);
  const payload: Record<string, unknown> = {
    itemId: params.item.id,
    category: params.item.category,
    status: params.status,
    sourceRef: params.item.sourceRef.slice(0, 600),
    reviewedByUid: params.reviewerUid,
    reviewedByAi: false,
    updatedAt: serverTimestamp(),
  };
  const cleanNote = params.reviewerNote?.trim();
  if (cleanNote) {
    payload.reviewerNote = cleanNote.slice(0, 500);
  }
  await setDoc(ref, payload);
}
