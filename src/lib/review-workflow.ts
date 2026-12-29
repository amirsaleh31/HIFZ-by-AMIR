import { canApproveContentItem, type PlatformRole } from './rbac';

/**
 * Explicit 8-stage content governance lifecycle:
 * 1. draft -> 2. sourced -> 3. scientific_review -> 4. sharia_review ->
 * 5. reviewer_decision -> 6. approved | rejected -> 7. published (+ immutable history).
 */
export type GovernanceWorkflowStage =
  | 'draft'
  | 'sourced'
  | 'scientific_review'
  | 'sharia_review'
  | 'reviewer_decision'
  | 'approved'
  | 'rejected'
  | 'published';

export const WORKFLOW_STAGE_LABELS_AR: Record<GovernanceWorkflowStage, string> = {
  draft: '1. مسودة',
  sourced: '2. تحديد المصدر',
  scientific_review: '3. مراجعة علمية',
  sharia_review: '4. مراجعة شرعية',
  reviewer_decision: '5. قرار المراجع',
  approved: '6. معتمد بشريًا',
  rejected: '6. مرفوض',
  published: '7. منشور للجمهور',
};

export interface ReviewHistoryEntry {
  id: string;
  itemId: string;
  fromStage: GovernanceWorkflowStage;
  toStage: GovernanceWorkflowStage;
  actorUid: string;
  actorRole: PlatformRole;
  sourceRef: string;
  noteAr: string;
  reviewedByAi: false;
  atIso: string;
}

export interface GovernedWorkflowItem {
  itemId: string;
  titleAr: string;
  authorUid: string;
  sourceRef: string;
  stage: GovernanceWorkflowStage;
  requiresShariaReview: boolean;
  reviewerUid?: string;
  reviewedAtIso?: string;
  history: ReviewHistoryEntry[];
}

export function isPublishedToEndUsers(stage: GovernanceWorkflowStage): boolean {
  return stage === 'approved' || stage === 'published';
}

export function transitionWorkflowItem(params: {
  item: GovernedWorkflowItem;
  toStage: GovernanceWorkflowStage;
  actorUid: string;
  actorRole: PlatformRole;
  sourceRef?: string;
  noteAr?: string;
  reviewedByAi?: boolean;
  nowIso?: string;
}): { ok: boolean; item: GovernedWorkflowItem; errorAr?: string } {
  const { item, toStage, actorUid, actorRole } = params;
  const effectiveSource = (params.sourceRef ?? item.sourceRef).trim();
  const isAi = Boolean(params.reviewedByAi);
  const nowIso = params.nowIso ?? new Date().toISOString();

  if (isAi) {
    return {
      ok: false,
      item,
      errorAr: 'الذكاء الاصطناعي لا يملك صلاحية نقل أو اعتماد المحتوى الديني.',
    };
  }

  // Enforce source citation before leaving draft
  if (toStage !== 'draft' && toStage !== 'rejected' && effectiveSource.length < 5) {
    return {
      ok: false,
      item,
      errorAr: 'يجب توثيق مصدر موثوق (5 أحرف على الأقل) قبل تمرير المحتوى للمراجعة.',
    };
  }

  // Strict allowed transition table
  const allowedNext: Record<GovernanceWorkflowStage, GovernanceWorkflowStage[]> = {
    draft: ['sourced'],
    sourced: ['scientific_review', 'rejected'],
    scientific_review: item.requiresShariaReview
      ? ['sharia_review', 'rejected']
      : ['reviewer_decision', 'rejected'],
    sharia_review: ['reviewer_decision', 'rejected'],
    reviewer_decision: ['approved', 'rejected'],
    approved: ['published', 'rejected'],
    rejected: ['draft'],
    published: ['rejected'],
  };

  if (!allowedNext[item.stage].includes(toStage)) {
    return {
      ok: false,
      item,
      errorAr: `الانتقال من «${WORKFLOW_STAGE_LABELS_AR[item.stage]}» إلى «${WORKFLOW_STAGE_LABELS_AR[toStage]}» غير مسموح وفق دورة المراجعة.`,
    };
  }

  // Enforce separation of duties & block self-approval
  if (toStage === 'approved' || toStage === 'published' || toStage === 'reviewer_decision') {
    const check = canApproveContentItem({
      actorUid,
      actorRole,
      authorUid: item.authorUid,
      reviewedByAi: isAi,
    });
    if (!check.allowed) {
      return { ok: false, item, errorAr: check.reasonAr };
    }
  }

  if (toStage === 'scientific_review' && actorRole !== 'researcher' && actorRole !== 'scholar_reviewer' && actorRole !== 'super_admin') {
    return {
      ok: false,
      item,
      errorAr: 'المراجعة العلمية مقتصرة على الباحثين أو المراجعين الشرعيين أو المالك.',
    };
  }

  if (toStage === 'sharia_review' && actorRole !== 'scholar_reviewer' && actorRole !== 'super_admin') {
    return {
      ok: false,
      item,
      errorAr: 'المراجعة الشرعية مقتصرة على المراجع الشرعي أو المالك الموثق.',
    };
  }

  const historyEntry: ReviewHistoryEntry = {
    id: `hist_${Date.now()}_${item.history.length + 1}`,
    itemId: item.itemId,
    fromStage: item.stage,
    toStage,
    actorUid,
    actorRole,
    sourceRef: effectiveSource,
    noteAr: (params.noteAr ?? '').trim().slice(0, 500),
    reviewedByAi: false,
    atIso: nowIso,
  };

  const nextItem: GovernedWorkflowItem = {
    ...item,
    sourceRef: effectiveSource,
    stage: toStage,
    reviewerUid:
      toStage === 'approved' || toStage === 'rejected' || toStage === 'reviewer_decision'
        ? actorUid
        : item.reviewerUid,
    reviewedAtIso:
      toStage === 'approved' || toStage === 'rejected' || toStage === 'reviewer_decision'
        ? nowIso
        : item.reviewedAtIso,
    history: [...item.history, historyEntry],
  };

  return { ok: true, item: nextItem };
}
