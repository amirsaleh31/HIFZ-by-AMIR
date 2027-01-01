import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { claimActiveAudio, registerAudioStopHandler } from '../src/lib/audio-coordinator';
import {
  getPageSegmentsFromVerifiedBundle,
  type MushafMeta,
} from '../src/lib/mushaf-meta';
import type { QuranBundle } from '../src/lib/quran-loader';
import { normalizeAccessibilityPrefs } from '../src/lib/accessibility-prefs';
import {
  buildBackupPayloadFromEntries,
  isAllowedBackupKey,
  previewBackupDiff,
  verifyAndParseBackupJson,
} from '../src/lib/data-freedom';
import {
  buildHifzRescuePlan,
  buildMemorizationFingerprint,
  buildQuranMasteryMap,
  buildQuranQuizQuestions,
} from '../src/lib/hifz-intelligence';
import {
  BACKUP_ALLOWED_KEY_PREFIXES,
  BACKUP_EXACT_KEYS,
  clearUserLocalData,
  getActiveLocalScope,
  getScopedNotifiedDateKey,
  getScopedStorageKey,
  isKeyOwnedByScope,
  setActiveLocalScope,
} from '../src/lib/local-data-isolation';
import {
  STUDY_GROUP_LIMITS,
  lookupPrivateGroupByIdAndCode,
} from '../src/lib/study-groups';
import {
  clearPinLockoutState,
  getPinLockoutRemainingSeconds,
  isLegacyParentPinHash,
  MAX_PIN_ATTEMPTS,
  recordPinFailure,
} from '../src/lib/kids-progress';
import { validateContentReviewDecision } from '../src/lib/content-governance';
import { isTrustedOwnerIdentity } from '../src/lib/rbac';
import { parseTrustProxyHops, resolveTrustedClientIp } from '../src/server/client-ip';
import {
  handleAskReligionRequest,
  resetAskServerStateForTests,
} from '../src/server/ask-religion-core';
import { resetAssistantServerStateForTests } from '../src/server/assistant-core';
import {
  classifySpeechRecognitionError,
  getAsrRestartDelayMs,
  getOnResultDropReason,
  isConfirmedListening,
  resolveDisplayedSheikhLabel,
  runWithSheikhGuardCleanup,
} from '../src/lib/asr-lifecycle';
import { classifyPauseDuration } from '../src/lib/audio-monitor';
import { VERIFIED_RECITERS } from '../src/lib/audio-recitation';
import {
  DEFAULT_RECITER_FOLDER,
  DEFAULT_RECITER_ID,
  LEGACY_RECITER_STORAGE_KEY,
  PREFERRED_RECITER_EVENT,
  findValidReciter,
  getPreferredReciterStorageKey,
  isStalePlayRequest,
  loadPreferredReciter,
  loadPreferredReciterRecord,
  reconcileCloudAndLocalPreferredReciter,
  resetPreferredReciter,
  resolveValidReciter,
  savePreferredReciter,
  subscribePreferredReciter,
  type StorageLike,
} from '../src/lib/preferred-reciter';
import {
  getRecitationSettingsStorageKey,
  loadRecitationSettings,
  resetRecitationSettings,
  saveRecitationSettings,
} from '../src/lib/recitation-settings';
import {
  PLATFORM_CHALLENGES,
  incrementChallengeProgress,
  leaveChallenge,
} from '../src/lib/challenges-groups';
import {
  SALAH_INFO,
  SALAH_STEPS,
  WORSHIP_PRACTICAL_QUIZ,
  WUDU_COMMON_MISTAKES_META,
  WUDU_INTRO,
  WUDU_STEPS,
} from '../src/data/kidsAqidahAndWorship';
import {
  KIDS_GAMES_LIST,
  MATCH_QA_BANK,
  TRUE_FALSE_BANK,
  buildGameQuestions,
  getGameAvailability,
  getMatchPairsRound,
  getSalahOrderSteps,
  getTrueFalseRound,
  getWuduOrderSteps,
} from '../src/data/kidsGamesData';
import { PROPHETS_STORIES } from '../src/data/kidsProphetsAndSeerah';
import {
  buildGovernedCatalog,
  filterApprovedContent,
  getEffectiveContentStatus,
  invalidateContentReviewCache,
  type ContentReviewDecision,
} from '../src/lib/content-governance';
import {
  computeCertificateChecksum,
  generateCertificateCode,
  issueCourseCertificate,
  loadLocalCertificates,
  validateCertificateCode,
  verifyCertificateCode,
} from '../src/lib/certificates';
import {
  ADVANCED_PLANNED_SYLLABI,
  adaptGovernedCourses,
  adaptSeerahCourse,
  adaptTajweedCourse,
  buildAllCurriculumCourses,
  canOpenLesson,
  computeCourseCompletion,
  getVisibleLessonsForCourse,
  gradeUnifiedQuiz,
  normalizeLegacyQuizAttempt,
} from '../src/lib/curriculum-engine';
import { hashParentPin, verifyParentPin } from '../src/lib/kids-progress';
import {
  DHIKR_CATEGORIES,
  buildDhikrCatalog,
  createDefaultDhikrProgress,
  getAllDhikrWithResolution,
  getApprovedDhikrItems,
  getEffectiveDhikrTarget,
  getVisibleKidsAdhkarItems,
  incrementDhikrCounter,
  resetDhikrItemCounter,
  setDhikrPersonalGoal,
  toggleDhikrFavorite,
} from '../src/lib/dhikr-journey';
import {
  evaluateDhikrAutoPublish,
  resolveDhikrPublishState,
} from '../src/lib/dhikr-verification';
import { isAllowedOfficialUrl } from '../src/data/trustedIslamicSources';
import {
  EDUCATION_STAGES,
  LEARNING_TRACKS,
  SCIENTIFIC_DEPARTMENTS,
  evaluateStageReadiness,
} from '../src/lib/education-taxonomy';
import {
  buildStaticSearchIndex,
  searchGlobalIndex,
} from '../src/lib/global-search';
import {
  ISLAMIC_LIBRARY_CATALOG,
  formatBookCitationAr,
  getLibraryStatusMap,
  isSafeLibraryExternalUrl,
  searchLibraryCatalog,
  setLibraryBookNoteAndPosition,
  setLibraryBookStatus,
} from '../src/lib/islamic-library';
import {
  mergeChallengeParticipations,
  mergeDhikrProgressRecords,
  mergeLibraryStatusMaps,
} from '../src/lib/platform-sync';
import {
  canCreateStudyGroup,
  createGroupAssignment,
  createStudyGroup,
  generateInviteCode,
  joinStudyGroup,
  matchesInviteCode,
  reviewAssignmentSubmission,
  submitAssignmentUpdate,
  validateAssignmentInput,
  validateCreateGroupInput,
} from '../src/lib/study-groups';
import {
  buildUnifiedProgressSnapshot,
  scheduleQuranRevisionDelegate,
} from '../src/lib/progression-engine';
import {
  canApproveContentItem,
  getPermissionsForRole,
  validateStaffRoleAssignment,
} from '../src/lib/rbac';
import {
  isPublishedToEndUsers,
  transitionWorkflowItem,
  type GovernedWorkflowItem,
} from '../src/lib/review-workflow';
import {
  GIFT_BOX_MAX_CHOICES,
  GIFT_BOX_MIN_CHOICES,
  REWARD_GIFTS_CATALOG,
  claimDeterministicGift,
  createDefaultRewardProfile,
  getAvailableGiftBoxesCount,
  getAvailableSelectableGifts,
  getEarnedGiftBoxesCount,
  getGiftBoxChoices,
  getPointsToNextGiftBox,
  redeemGiftBoxChoice,
  updateGiftPreferences,
} from '../src/lib/rewards-system';
import {
  MOBILE_BOTTOM_TABS,
  MORE_DIRECTORY_SECTIONS,
  NAV_GROUPS,
  ROUTE_META,
  UTILITY_NAV_ITEMS,
  getActivePrimaryTab,
  getAllReachableRoutes,
  getVisibleMoreDirectorySections,
  getVisibleNavGroups,
} from '../src/lib/navigation-config';
import { handleAssistantRequest } from '../src/server/assistant-core';
import { handleQuranStatusRequest } from '../src/server/quran-status-core';

async function main() {
  // --- Stage 1: ASR Lifecycle, Error Taxonomy, Listening Gate, Sheikh Cleanup, AudioMonitor ---
  assert.equal(isConfirmedListening('starting'), false, 'starting must NOT count as listening');
  assert.equal(isConfirmedListening('restarting'), false);
  assert.equal(isConfirmedListening('error'), false);
  assert.equal(isConfirmedListening('listening'), true);
  assert.equal(isConfirmedListening('speech'), true);

  assert.equal(
    resolveDisplayedSheikhLabel('LISTENING', 'أستمع لتلاوتك...', 'starting'),
    'جارٍ تأكيد تشغيل الاستماع...',
  );
  assert.equal(
    resolveDisplayedSheikhLabel('LISTENING', 'أستمع لتلاوتك...', 'listening'),
    'أستمع لتلاوتك...',
  );

  const audioCaptureErr = classifySpeechRecognitionError('audio-capture');
  assert.equal(audioCaptureErr.suggestReleaseMediaStream, true);
  assert.equal(audioCaptureErr.suggestFreshInstance, true);
  assert.equal(audioCaptureErr.fatal, false);

  const langErr = classifySpeechRecognitionError('language-not-supported');
  assert.equal(langErr.fatal, true);
  assert.ok(langErr.userMessageAr.includes('ar-EG'));

  const unknownErr = classifySpeechRecognitionError('weird-browser-error');
  assert.equal(unknownErr.code, 'weird-browser-error');
  assert.ok(unknownErr.userMessageAr.includes('weird-browser-error'));

  assert.equal(
    getOnResultDropReason({
      instanceMatches: true,
      phaseActive: true,
      sheikhAudioActive: true,
      inEchoCooldown: false,
    }),
    'sheikh_audio_active',
  );
  assert.equal(
    getOnResultDropReason({
      instanceMatches: true,
      phaseActive: true,
      sheikhAudioActive: false,
      inEchoCooldown: false,
    }),
    null,
  );
  assert.ok(getAsrRestartDelayMs(0) < getAsrRestartDelayMs(2));

  let cleanedUp = false;
  const fallbackResult = await runWithSheikhGuardCleanup(
    async () => {
      throw new Error('simulated QDC rejection');
    },
    () => {
      cleanedUp = true;
    },
  );
  assert.equal(fallbackResult, null);
  assert.equal(cleanedUp, true, 'Cleanup MUST run if Sheikh playback resolution rejects');

  assert.equal(classifyPauseDuration(0.3, 2.2, 4.0), 'none');
  assert.equal(classifyPauseDuration(1.4, 2.2, 4.0), 'breathing');
  assert.equal(classifyPauseDuration(3.0, 2.2, 4.0), 'hesitation');
  assert.equal(classifyPauseDuration(4.5, 2.2, 4.0), 'long');
  assert.equal(classifyPauseDuration(Number.NaN, 2.2, 4.0), 'none');

  // --- Stage 2: Unified Serverless API Cores (/api/quran/status & /api/assistant) ---
  const statusRes = handleQuranStatusRequest({ method: 'GET', geminiConfigured: false });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.verified, true, 'Quran status API core must verify SHA-256');
  assert.equal(statusRes.body.surahCount, 114);
  assert.equal(statusRes.body.totalAyahs, 6236);

  const statusMethodErr = handleQuranStatusRequest({ method: 'POST' });
  assert.equal(statusMethodErr.status, 405);

  const assistantNoKey = await handleAssistantRequest({
    method: 'POST',
    body: { prompt: 'خطة حفظ قصيرة' },
  }, { isConfigured: () => false });
  assert.equal(assistantNoKey.status, 503);

  const assistantBadPrompt = await handleAssistantRequest(
    { method: 'POST', body: { prompt: '' } },
    { isConfigured: () => true },
  );
  assert.equal(assistantBadPrompt.status, 400);

  const assistantOk = await handleAssistantRequest(
    { method: 'POST', body: { prompt: 'كيف أراجع سورة الملك؟', ageGroup: 'adults' } },
    { isConfigured: () => true, createReply: async () => 'قسّم المراجعة إلى مقاطع قصيرة.' },
  );
  assert.equal(assistantOk.status, 200);
  assert.equal(assistantOk.body.reply, 'قسّم المراجعة إلى مقاطع قصيرة.');

  // --- Stage 3: Unified Education Taxonomy (5 tracks, 5 stages, 12 departments) ---
  assert.equal(LEARNING_TRACKS.length, 5);
  assert.equal(EDUCATION_STAGES.length, 5);
  assert.equal(SCIENTIFIC_DEPARTMENTS.length, 12);

  const notReady = evaluateStageReadiness({
    currentStageId: 'foundation',
    completedLessonsCount: 2,
    avgQuizPercent: 90,
    completedCoursesCount: 0,
    userAgeYears: 60, // MUST be ignored
    daysSinceSignup: 999, // MUST be ignored
  });
  assert.equal(notReady.readyForNext, false, 'Age & signup duration MUST NEVER advance stage');

  const ready = evaluateStageReadiness({
    currentStageId: 'foundation',
    completedLessonsCount: 5,
    avgQuizPercent: 70,
    completedCoursesCount: 0,
  });
  assert.equal(ready.readyForNext, true);
  assert.equal(ready.nextStage?.id, 'building');

  // --- Stage 4: Curriculum Engine, Adapters, Quiz Grading, Legacy Compatibility ---
  const tajweedCourse = adaptTajweedCourse();
  const seerahCourse = adaptSeerahCourse();
  const governedCourses = adaptGovernedCourses();
  assert.equal(tajweedCourse.lessons.length, 8);
  assert.equal(seerahCourse.lessons.length, 21);
  assert.equal(governedCourses.length, 4);
  assert.equal(buildAllCurriculumCourses().length, 6);

  // Governed courses MUST leak 0 items without human approval decisions
  for (const gc of governedCourses) {
    assert.equal(getVisibleLessonsForCourse(gc, {}).length, 0);
  }

  assert.equal(canOpenLesson(tajweedCourse.lessons[1], []).allowed, false);
  assert.equal(canOpenLesson(tajweedCourse.lessons[1], [tajweedCourse.lessons[0].id]).allowed, true);

  const graded = gradeUnifiedQuiz(
    tajweedCourse.lessons[0].quiz,
    tajweedCourse.lessons[0].quiz.map((q) => q.correctIndex),
    70,
  );
  assert.equal(graded.passed, true);
  assert.equal(graded.score, tajweedCourse.lessons[0].quiz.length);

  const completion = computeCourseCompletion(tajweedCourse.lessons, [tajweedCourse.lessons[0].id]);
  assert.equal(completion.completedCount, 1);
  assert.equal(completion.isCompleted, false);

  const normLegacy = normalizeLegacyQuizAttempt({
    id: 'q1',
    lessonId: 'l1',
    score: 3,
    totalQuestions: 4,
    source: 'seerah_quizzes',
  });
  assert.equal(normLegacy.percent, 75);
  assert.equal(normLegacy.passed, true);

  // --- Stage 5: Hardened RBAC ---
  assert.equal(getPermissionsForRole('teacher').canApproveReligiousContent, false);
  assert.equal(getPermissionsForRole('researcher').canApproveReligiousContent, false);
  assert.equal(getPermissionsForRole('user').canManageStaffRoles, false);
  assert.equal(getPermissionsForRole('parent').canAuthorDrafts, false);
  assert.equal(getPermissionsForRole('scholar_reviewer').canApproveReligiousContent, true);

  assert.equal(
    validateStaffRoleAssignment({
      actorEmail: 'attacker@example.com',
      actorEmailVerified: true,
      targetUid: 'u1',
      actorUid: 'attacker',
      requestedRole: 'teacher',
    }).allowed,
    false,
  );
  assert.equal(
    validateStaffRoleAssignment({
      actorEmail: 'amirsaleh3174520@gmail.com',
      actorEmailVerified: true,
      targetUid: 'u1',
      actorUid: 'owner',
      requestedRole: 'super_admin',
    }).allowed,
    false,
    'super_admin must never be assignable from client UI',
  );
  assert.equal(
    validateStaffRoleAssignment({
      actorEmail: 'amirsaleh3174520@gmail.com',
      actorEmailVerified: true,
      targetUid: 'u1',
      actorUid: 'owner',
      requestedRole: 'scholar_reviewer',
    }).allowed,
    true,
  );
  assert.equal(
    canApproveContentItem({
      actorUid: 'author-1',
      actorRole: 'scholar_reviewer',
      authorUid: 'author-1',
      reviewedByAi: false,
    }).allowed,
    false,
    'Self-approval MUST be blocked',
  );
  assert.equal(
    canApproveContentItem({
      actorUid: 'rev-1',
      actorRole: 'scholar_reviewer',
      authorUid: 'author-1',
      reviewedByAi: true,
    }).allowed,
    false,
    'AI approval MUST be blocked',
  );

  // --- Stage 6: 8-step Content Governance Workflow ---
  let wf: GovernedWorkflowItem = {
    itemId: 'item-1',
    titleAr: 'درس تجريبي',
    authorUid: 'author-1',
    sourceRef: 'صحيح البخاري 1',
    stage: 'draft',
    requiresShariaReview: true,
    history: [],
  };
  assert.equal(isPublishedToEndUsers(wf.stage), false);
  const s1 = transitionWorkflowItem({ item: wf, toStage: 'sourced', actorUid: 'author-1', actorRole: 'researcher' });
  assert.equal(s1.ok, true);
  wf = s1.item;
  const badJump = transitionWorkflowItem({ item: wf, toStage: 'approved', actorUid: 'rev-1', actorRole: 'scholar_reviewer' });
  assert.equal(badJump.ok, false, 'Skipping review stages must fail');
  const s2 = transitionWorkflowItem({ item: wf, toStage: 'scientific_review', actorUid: 'res-2', actorRole: 'researcher' });
  assert.equal(s2.ok, true);
  wf = s2.item;
  const s3 = transitionWorkflowItem({ item: wf, toStage: 'sharia_review', actorUid: 'rev-1', actorRole: 'scholar_reviewer' });
  assert.equal(s3.ok, true);
  wf = s3.item;
  const s4 = transitionWorkflowItem({ item: wf, toStage: 'reviewer_decision', actorUid: 'rev-1', actorRole: 'scholar_reviewer' });
  assert.equal(s4.ok, true);
  wf = s4.item;
  const s5 = transitionWorkflowItem({ item: wf, toStage: 'approved', actorUid: 'rev-1', actorRole: 'scholar_reviewer' });
  assert.equal(s5.ok, true);
  assert.equal(isPublishedToEndUsers(s5.item.stage), true);
  assert.equal(s5.item.history.length, 5);

  // --- Stage 7: Progression Separation & spaced-repetition reuse ---
  const sr = scheduleQuranRevisionDelegate(2, 2.5, 5);
  assert.ok(sr.intervalDays > 2);
  const snap = buildUnifiedProgressSnapshot({
    memorizedAyahs: 40,
    completedSurahs: 2,
    dueTodayCount: 1,
    completedRevisionsCount: 5,
    completedLessonsCount: 3,
    avgQuizPercent: 80,
    completedCoursesCount: 0,
    totalAvailableCoursesCount: 6,
    currentStageId: 'foundation',
    motivationalPoints: 20,
    unlockedGiftsCount: 1,
  });
  assert.equal(snap.rewards.trustLevel, 'client_reported_not_tamper_proof');

  // --- Stage 8: Standalone Dhikr Journey (Verified Auto-Publish Policy) ---
  assert.equal(DHIKR_CATEGORIES.length, 6);
  const dhikrAll = buildDhikrCatalog();
  assert.ok(dhikrAll.length >= 30, 'Expected unified catalog with legacy + verified complete-text adhkar');
  const autoPublishedDhikr = getApprovedDhikrItems({});
  assert.ok(autoPublishedDhikr.length >= 25, 'Verified Quranic & authentic/hasan adhkar must auto-publish');
  for (const heldId of ['dh-m1', 'dh-m2', 'dh-d3', 'dh-p2', 'dh-d1', 'dh-e1']) {
    assert.equal(
      autoPublishedDhikr.some((x) => x.id === heldId),
      false,
      `Uncertain/weak/disputed/mismatched dhikr ${heldId} must NOT auto-publish`,
    );
  }
  const dProg0 = createDefaultDhikrProgress('2026-12-28');
  const dProg1 = incrementDhikrCounter(dProg0, { id: 'd1', repeatCount: 2 });
  assert.equal(dProg1.completedIds.length, 0);
  const dProg2 = incrementDhikrCounter(dProg1, { id: 'd1', repeatCount: 2 });
  assert.deepEqual(dProg2.completedIds, ['d1']);
  const dProgReset = resetDhikrItemCounter(dProg2, 'd1');
  assert.equal(dProgReset.completedIds.length, 0);

  // --- Stage 9: Free Deterministic Rewards ---
  assert.ok(REWARD_GIFTS_CATALOG.length >= 5);
  const r0 = { ...createDefaultRewardProfile(), motivationalPoints: 35 };
  assert.ok(getAvailableSelectableGifts(r0).length >= 2);
  const claim1 = claimDeterministicGift(r0, 'gift-card-consistency');
  assert.equal(claim1.ok, true);
  const claimDup = claimDeterministicGift(claim1.profile, 'gift-card-consistency');
  assert.equal(claimDup.ok, false, 'Duplicate gift claim must be blocked');
  assert.equal(claim1.profile.trustLevel, 'client_reported_not_tamper_proof');

  // --- Stage 10: Challenges ---
  assert.equal(PLATFORM_CHALLENGES.length, 6);
  const c1 = incrementChallengeProgress({}, PLATFORM_CHALLENGES[0]);
  assert.equal(c1[PLATFORM_CHALLENGES[0].id].progressCount, 1);
  const cLeft = leaveChallenge(c1, PLATFORM_CHALLENGES[0].id);
  assert.equal(cLeft[PLATFORM_CHALLENGES[0].id], undefined);

  // --- Stage 11: Islamic Library & Safe URL validation ---
  assert.ok(ISLAMIC_LIBRARY_CATALOG.length >= 10);
  assert.equal(isSafeLibraryExternalUrl('https://qurancomplex.gov.sa/'), true);
  assert.equal(isSafeLibraryExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeLibraryExternalUrl('http://qurancomplex.gov.sa/'), false);
  assert.equal(isSafeLibraryExternalUrl('https://evil.example.com/qurancomplex.gov.sa'), false);
  assert.ok(searchLibraryCatalog({ query: 'التفسير', category: 'all' }).length >= 1);
  const libState1 = setLibraryBookStatus(
    { bookmarkedIds: [], readingIds: [], completedIds: [], updatedAtById: {} },
    ISLAMIC_LIBRARY_CATALOG[0].id,
    'completed',
    1000,
  );
  assert.equal(libState1.completedIds?.includes(ISLAMIC_LIBRARY_CATALOG[0].id), true);
  assert.equal(getLibraryStatusMap(libState1)[ISLAMIC_LIBRARY_CATALOG[0].id].status, 'completed');
  const citation = formatBookCitationAr(ISLAMIC_LIBRARY_CATALOG[0]);
  assert.ok(citation.includes(ISLAMIC_LIBRARY_CATALOG[0].officialUrl));

  // --- Stage 12: Study Groups RBAC, Invite Codes & Input Validation ---
  assert.equal(canCreateStudyGroup('user'), false);
  assert.equal(canCreateStudyGroup('parent'), false);
  assert.equal(canCreateStudyGroup('researcher'), false);
  assert.equal(canCreateStudyGroup('scholar_reviewer'), false);
  assert.equal(canCreateStudyGroup('teacher'), true);
  assert.equal(canCreateStudyGroup('super_admin'), true);

  assert.equal(
    validateCreateGroupInput({
      nameAr: 'أ',
      descriptionAr: 'وصف صحيح للمجموعة',
      visibility: 'private_invite',
      maxMembers: 10,
    }).ok,
    false,
  );
  assert.equal(
    validateCreateGroupInput({
      nameAr: 'حلقة الفجر لحفظ جزء عم',
      descriptionAr: 'مجموعة هادئة للمراجعة الأسبوعية بقيادة معلم معتمد',
      visibility: 'private_invite',
      maxMembers: 20,
    }).ok,
    true,
  );
  assert.equal(
    validateCreateGroupInput({
      nameAr: 'حلقة اختبار الحدود',
      descriptionAr: 'تجاوز الحد الأقصى للأعضاء',
      visibility: 'moderated_open',
      maxMembers: 200,
    }).ok,
    false,
  );
  assert.equal(
    validateAssignmentInput({
      titleAr: 'مراجعة سورة النبأ',
      instructionsAr: 'اقرأ الآيات 1 إلى 20 وراجعها عبر قسم التسميع',
      targetRoute: 'recite',
      dueDateIso: '2026-12-30',
    }).ok,
    true,
  );
  assert.equal(
    validateAssignmentInput({
      titleAr: 'واجب بتاريخ خاطئ',
      instructionsAr: 'تفاصيل كافية للواجب',
      targetRoute: 'recite',
      dueDateIso: '30-12-2026',
    }).ok,
    false,
  );
  const invite = generateInviteCode('حلقة النور');
  assert.equal(invite.length, 8);
  assert.equal(matchesInviteCode(invite, invite.toLowerCase()), true);
  assert.equal(matchesInviteCode(invite, 'WRONG999'), false);

  // --- Stage 13: Offline-Safe Conflict-Resolution Sync Helpers ---
  const mergedDhikr = mergeDhikrProgressRecords(
    {
      dateKey: '2026-12-28',
      countsById: { d1: 3 },
      completedIds: ['d1', 'd2'],
      reminderEnabled: true,
      reminderTime: '07:00',
      updatedAtMs: 500,
    },
    {
      dateKey: '2026-12-28',
      completedCount: 4,
      reminderEnabled: false,
      reminderTime: '08:30',
      clientUpdatedAtMs: 900,
    },
  );
  assert.equal(mergedDhikr.mergedCompletedCount, 4, 'Same-day dhikr count must take monotonic max');
  assert.equal(mergedDhikr.merged.reminderEnabled, false, 'Newer reminder settings must win');
  assert.equal(mergedDhikr.merged.reminderTime, '08:30');
  assert.equal(mergedDhikr.needsRemotePush, false);

  const mergedLib = mergeLibraryStatusMaps(
    {
      b1: { status: 'completed', updatedAtMs: 2000 },
      b2: { status: 'saved', updatedAtMs: 100 },
    },
    {
      b1: { status: 'reading', updatedAtMs: 1000 },
      b2: { status: 'reading', updatedAtMs: 500 },
      b3: { status: 'completed', updatedAtMs: 300 },
    },
  );
  assert.equal(mergedLib.merged.b1.status, 'completed');
  assert.equal(mergedLib.merged.b2.status, 'reading');
  assert.equal(mergedLib.merged.b3.status, 'completed');
  assert.deepEqual(mergedLib.toPushIds, ['b1']);

  const mergedCh = mergeChallengeParticipations(
    {
      c1: { challengeId: 'c1', progressCount: 5, joinedAtIso: '2026-12-01T00:00:00Z', updatedAtMs: 200 },
      c2: { challengeId: 'c2', progressCount: 1, joinedAtIso: '2026-12-02T00:00:00Z', updatedAtMs: 300 },
    },
    {
      c1: { challengeId: 'c1', progressCount: 2, updatedAtMs: 100 },
      c3: { challengeId: 'c3', progressCount: 4, updatedAtMs: 400 },
    },
  );
  assert.equal(mergedCh.merged.c1.progressCount, 5);
  assert.equal(mergedCh.merged.c3.progressCount, 4);
  assert.ok(mergedCh.toPushIds.includes('c1') && mergedCh.toPushIds.includes('c2'));

  // --- Stage 14: Global Search Indexing for New Platform Routes & Library (Strict Approved-Only Kids) ---
  const staticIndex = buildStaticSearchIndex({});
  for (const r of ['courses', 'dhikr', 'library', 'challenges', 'teacher']) {
    assert.ok(
      staticIndex.some((e) => e.id === `page:${r}`),
      `Global search must index route: ${r}`,
    );
  }
  assert.equal(
    staticIndex.filter((e) => e.category === 'kids').length,
    0,
    'Unapproved kids items must NEVER enter global search index',
  );
  const libSearchHits = searchGlobalIndex({
    query: 'التفسير الميسر',
    category: 'library',
    staticIndex,
    quranBundle: null,
  });
  assert.ok(libSearchHits.length >= 1, 'Global search must return Islamic Library entries');

  // --- Stage 15: Baraem Al-Iman Governance Closure (Worship + All 10 Games) ---
  // 1) Every newly governed item defaults to pending_review
  assert.equal(WUDU_INTRO.reviewStatus, 'pending_review');
  assert.equal(WUDU_COMMON_MISTAKES_META.reviewStatus, 'pending_review');
  assert.equal(SALAH_INFO.reviewStatus, 'pending_review');
  for (const item of [...WUDU_STEPS, ...SALAH_STEPS, ...WORSHIP_PRACTICAL_QUIZ, ...TRUE_FALSE_BANK, ...MATCH_QA_BANK]) {
    assert.equal(item.reviewStatus, 'pending_review', `Item ${item.id} must default to pending_review`);
    assert.ok(item.sourceRef.trim().length >= 5, `Item ${item.id} must carry a valid sourceRef`);
  }

  // 2) Empty decisions map ({}) MUST hide all unapproved worship/game content (fail-closed)
  assert.equal(filterApprovedContent(WUDU_STEPS, {}).length, 0);
  assert.equal(filterApprovedContent(SALAH_STEPS, {}).length, 0);
  assert.equal(filterApprovedContent(WORSHIP_PRACTICAL_QUIZ, {}).length, 0);
  assert.equal(filterApprovedContent(TRUE_FALSE_BANK, {}).length, 0);
  assert.equal(filterApprovedContent(MATCH_QA_BANK, {}).length, 0);
  assert.equal(getWuduOrderSteps({}).length, 0);
  assert.equal(getSalahOrderSteps({}).length, 0);
  assert.equal(getTrueFalseRound(10, {}).length, 0);
  assert.equal(getMatchPairsRound('10-12', {}).length, 0);
  for (const qGameId of ['mcq', 'prophets-quiz', 'seerah-quiz', 'choose-manner', 'islamic-challenge'] as const) {
    assert.equal(
      buildGameQuestions(qGameId, '13+', 20, {}).length,
      0,
      `Game ${qGameId} must return 0 questions without human approvals`,
    );
  }

  // 3) Honest game classification: ONLY verbatim Tanzil v1.1 game is playable without authored-content review
  assert.equal(KIDS_GAMES_LIST.length, 10);
  const playableWithoutReviews = KIDS_GAMES_LIST.filter((g) => getGameAvailability(g, {}).playable);
  assert.deepEqual(
    playableWithoutReviews.map((g) => g.id),
    ['complete-ayah'],
    'Only complete-ayah (verified Tanzil v1.1 verbatim verses) may be playable without human decisions',
  );
  assert.equal(playableWithoutReviews[0].governanceMode, 'verified_quran');

  // 4) AI-reviewed approvals MUST be strictly rejected (remain hidden)
  const aiAttemptDecisions: Record<string, ContentReviewDecision> = {
    'wudu-1': { itemId: 'wudu-1', category: 'worship', status: 'approved', sourceRef: 'اختبار AI', reviewedByAi: true as unknown as false },
    'salah-1': { itemId: 'salah-1', category: 'worship', status: 'approved', sourceRef: 'اختبار AI', reviewedByAi: true as unknown as false },
    'wq-1': { itemId: 'wq-1', category: 'worship', status: 'approved', sourceRef: 'اختبار AI', reviewedByAi: true as unknown as false },
    'tf-1': { itemId: 'tf-1', category: 'games', status: 'approved', sourceRef: 'اختبار AI', reviewedByAi: true as unknown as false },
    m1: { itemId: 'm1', category: 'games', status: 'approved', sourceRef: 'اختبار AI', reviewedByAi: true as unknown as false },
  };
  assert.equal(getEffectiveContentStatus('wudu-1', 'pending_review', aiAttemptDecisions), 'pending_review');
  assert.equal(getWuduOrderSteps(aiAttemptDecisions).length, 0);
  assert.equal(getSalahOrderSteps(aiAttemptDecisions).length, 0);
  assert.equal(buildGameQuestions('mcq', '13+', 10, aiAttemptDecisions).length, 0);
  assert.equal(getTrueFalseRound(10, aiAttemptDecisions).length, 0);
  assert.equal(getMatchPairsRound('10-12', aiAttemptDecisions).length, 0);

  // 5) Selective human approvals expose ONLY approved items, never siblings
  const partialHuman: Record<string, ContentReviewDecision> = {
    'wudu-1': { itemId: 'wudu-1', category: 'worship', status: 'approved', sourceRef: 'صحيح البخاري (١)', reviewedByAi: false },
    'wq-1': { itemId: 'wq-1', category: 'worship', status: 'approved', sourceRef: 'صحيح البخاري (١)', reviewedByAi: false },
    'tf-1': { itemId: 'tf-1', category: 'games', status: 'approved', sourceRef: 'مراجعة بشرية', reviewedByAi: false },
    m1: { itemId: 'm1', category: 'games', status: 'approved', sourceRef: 'مراجعة بشرية', reviewedByAi: false },
  };
  assert.deepEqual(
    getWuduOrderSteps(partialHuman).map((s) => s.id),
    ['wudu-1'],
  );
  // Incomplete Wudu ordering MUST stay locked so children never learn an incomplete sequence
  assert.equal(getGameAvailability(KIDS_GAMES_LIST.find((g) => g.id === 'order-wudu')!, partialHuman).playable, false);
  // Single match pair MUST stay locked (requires >= 2)
  assert.equal(getGameAvailability(KIDS_GAMES_LIST.find((g) => g.id === 'match-qa')!, partialHuman).playable, false);
  // Quiz & TF expose ONLY the single approved item
  assert.deepEqual(
    buildGameQuestions('mcq', '13+', 10, partialHuman).map((q) => q.id),
    ['wq-1'],
  );
  assert.deepEqual(
    getTrueFalseRound(10, partialHuman).map((x) => x.id),
    ['tf-1'],
  );
  // Approving a second match pair unlocks match-qa with strictly those 2 pairs
  const twoPairsHuman: Record<string, ContentReviewDecision> = {
    ...partialHuman,
    m2: { itemId: 'm2', category: 'games', status: 'approved', sourceRef: 'مراجعة بشرية', reviewedByAi: false },
  };
  assert.equal(getGameAvailability(KIDS_GAMES_LIST.find((g) => g.id === 'match-qa')!, twoPairsHuman).playable, true);
  assert.deepEqual(
    getMatchPairsRound('10-12', twoPairsHuman).map((x) => x.id).sort(),
    ['m1', 'm2'],
  );
  // Approving ALL 8 Wudu steps unlocks order-wudu
  const allWuduHuman: Record<string, ContentReviewDecision> = {};
  for (const step of WUDU_STEPS) {
    allWuduHuman[step.id] = { itemId: step.id, category: 'worship', status: 'approved', sourceRef: step.sourceRef, reviewedByAi: false };
  }
  assert.equal(getGameAvailability(KIDS_GAMES_LIST.find((g) => g.id === 'order-wudu')!, allWuduHuman).playable, true);
  // Approving 1 prophet exposes ONLY that prophet's quiz questions in prophets-quiz
  const firstProphet = PROPHETS_STORIES[0];
  const oneProphetHuman: Record<string, ContentReviewDecision> = {
    [firstProphet.id]: {
      itemId: firstProphet.id,
      category: 'prophets',
      status: 'approved',
      sourceRef: firstProphet.sourceRef,
      reviewedByAi: false,
    },
  };
  const prophetQuizIds = buildGameQuestions('prophets-quiz', '13+', 20, oneProphetHuman).map((q) => q.id).sort();
  assert.deepEqual(
    prophetQuizIds,
    firstProphet.quiz.map((q) => q.id).sort(),
  );

  // 6) Catalog includes every worship & game item with zero duplicates
  const fullCatalog = buildGovernedCatalog();
  assert.equal(fullCatalog.length, 136);
  assert.equal(fullCatalog.filter((x) => x.category === 'worship').length, 23);
  assert.equal(fullCatalog.filter((x) => x.category === 'games').length, 20);

  // ── Stage 16: Unified Default Reciter (Single Source of Truth) ──────────
  const makeMemStorage = (): StorageLike & { data: Map<string, string>; readonly length: number; key: (i: number) => string | null } => {
    const data = new Map<string, string>();
    return {
      data,
      get length() {
        return data.size;
      },
      key: (i: number) => Array.from(data.keys())[i] ?? null,
      getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
      setItem: (k: string, v: string) => {
        data.set(k, v);
      },
      removeItem: (k: string) => {
        data.delete(k);
      },
    };
  };

  // 1) Verified reciters integrity & safe Alafasy default
  assert.equal(VERIFIED_RECITERS.length, 8);
  assert.ok(VERIFIED_RECITERS.every((r) => r.narrationAr.includes('حفص عن عاصم')));
  assert.equal(DEFAULT_RECITER_ID, 'alafasy');
  assert.equal(DEFAULT_RECITER_FOLDER, 'Alafasy_128kbps');
  assert.equal(resolveValidReciter(undefined).folder, 'Alafasy_128kbps');
  assert.equal(resolveValidReciter('non-existent-reciter').folder, 'Alafasy_128kbps');
  assert.equal(findValidReciter('invalid_folder'), null);
  assert.equal(findValidReciter('husary')?.folder, 'Husary_128kbps');
  assert.equal(findValidReciter('Husary_128kbps')?.id, 'husary');

  // 2) Guest default, save, reload, and backward-compatible legacy mirror
  const guestMem = makeMemStorage();
  assert.equal(loadPreferredReciterRecord(null, guestMem).source, 'default');
  assert.equal(loadPreferredReciter(null, guestMem).folder, 'Alafasy_128kbps');
  const guestSaved = savePreferredReciter(null, 'husary', { storage: guestMem, updatedAtMs: 1000 });
  assert.equal(guestSaved.folder, 'Husary_128kbps');
  assert.equal(guestSaved.source, 'local');
  assert.equal(loadPreferredReciter(null, guestMem).folder, 'Husary_128kbps');
  assert.equal(guestMem.getItem(LEGACY_RECITER_STORAGE_KEY), 'Husary_128kbps');
  assert.equal(
    loadRecitationSettings(null, guestMem as unknown as Storage).defaultReciterFolder,
    'Husary_128kbps',
  );

  // 3) Invalid save never corrupts canonical state — falls back safely to Alafasy
  const fallbackRec = savePreferredReciter('u-invalid', 'Fake_Reciter_999', { storage: guestMem });
  assert.equal(fallbackRec.folder, 'Alafasy_128kbps');
  assert.equal(loadPreferredReciter('u-invalid', guestMem).folder, 'Alafasy_128kbps');

  // 4) Legacy migration from hifz-preferred-reciter-folder alone
  const legacyMem = makeMemStorage();
  legacyMem.setItem(LEGACY_RECITER_STORAGE_KEY, 'Husary_128kbps');
  const migratedLegacy = loadPreferredReciterRecord(null, legacyMem);
  assert.equal(migratedLegacy.folder, 'Husary_128kbps');
  assert.equal(migratedLegacy.source, 'migrated_legacy');
  assert.ok(legacyMem.getItem(getPreferredReciterStorageKey(null)) !== null);

  // 5) Legacy migration from hifz_recitation_settings_v1:* (timestamped recitation-settings beats untimestamped legacy key)
  const bothMem = makeMemStorage();
  bothMem.setItem(LEGACY_RECITER_STORAGE_KEY, 'Husary_128kbps');
  bothMem.setItem(
    getRecitationSettingsStorageKey('u-both'),
    JSON.stringify({
      defaultReciterFolder: 'Minshawy_Murattal_128kbps',
      updatedAtIso: '2026-06-01T10:00:00.000Z',
    }),
  );
  const migratedRec = loadPreferredReciterRecord('u-both', bothMem);
  assert.equal(migratedRec.folder, 'Minshawy_Murattal_128kbps');
  assert.equal(migratedRec.source, 'migrated_recitation_settings');
  assert.ok(migratedRec.updatedAtMs > 0);

  // 6) Signed-in non-default recitation-settings without timestamp beats global legacy key (no cross-account leak)
  const noTsMem = makeMemStorage();
  noTsMem.setItem(LEGACY_RECITER_STORAGE_KEY, 'Husary_128kbps');
  noTsMem.setItem(
    getRecitationSettingsStorageKey('u-nots'),
    JSON.stringify({ defaultReciterFolder: 'Abdul_Basit_Murattal_192kbps', updatedAtIso: '' }),
  );
  assert.equal(loadPreferredReciter('u-nots', noTsMem).folder, 'Abdul_Basit_Murattal_192kbps');

  // 7) Per-user isolation: saving for userA NEVER pollutes userB or guest legacy key
  const isoMem = makeMemStorage();
  savePreferredReciter(null, 'Alafasy_128kbps', { storage: isoMem, updatedAtMs: 100 });
  savePreferredReciter('userA', 'Husary_128kbps', { storage: isoMem, updatedAtMs: 200 });
  savePreferredReciter('userB', 'Ghamadi_40kbps', { storage: isoMem, updatedAtMs: 300 });
  assert.equal(loadPreferredReciter('userA', isoMem).folder, 'Husary_128kbps');
  assert.equal(loadPreferredReciter('userB', isoMem).folder, 'Ghamadi_40kbps');
  assert.equal(loadPreferredReciter(null, isoMem).folder, 'Alafasy_128kbps');
  assert.equal(isoMem.getItem(LEGACY_RECITER_STORAGE_KEY), 'Alafasy_128kbps');

  // 8) Cross-direction mirror between saveRecitationSettings <-> unified store + reset (no recursion)
  const mirrorMem = makeMemStorage();
  saveRecitationSettings(
    'u-mirror',
    { defaultReciterFolder: 'Yasser_Ad-Dussary_128kbps' },
    mirrorMem as unknown as Storage,
  );
  assert.equal(loadPreferredReciter('u-mirror', mirrorMem).folder, 'Yasser_Ad-Dussary_128kbps');
  savePreferredReciter('u-mirror', 'muaiqly', { storage: mirrorMem, updatedAtMs: 5000 });
  assert.equal(
    loadRecitationSettings('u-mirror', mirrorMem as unknown as Storage).defaultReciterFolder,
    'MaherAlMuaiqly128kbps',
  );
  resetRecitationSettings('u-mirror', mirrorMem as unknown as Storage);
  assert.equal(loadPreferredReciter('u-mirror', mirrorMem).folder, 'Alafasy_128kbps');
  assert.equal(loadPreferredReciterRecord('u-mirror', mirrorMem).source, 'default');
  resetPreferredReciter('u-mirror', { storage: mirrorMem });
  assert.equal(loadPreferredReciter('u-mirror', mirrorMem).folder, 'Alafasy_128kbps');

  // 9) Cloud/local reconciliation safety
  const recFresh = reconcileCloudAndLocalPreferredReciter({
    localRecord: { folder: 'Alafasy_128kbps', updatedAtMs: 0, source: 'default' },
    cloudFolder: 'Husary_128kbps',
    cloudUpdatedAtMs: 2000,
  });
  assert.equal(recFresh.record.folder, 'Husary_128kbps');
  assert.equal(recFresh.record.source, 'cloud');
  assert.equal(recFresh.shouldPersistLocal, true);
  assert.equal(recFresh.shouldPushCloud, false);

  const recOfflineNewer = reconcileCloudAndLocalPreferredReciter({
    localRecord: { folder: 'Ghamadi_40kbps', updatedAtMs: 5000, source: 'local' },
    cloudFolder: 'Husary_128kbps',
    cloudUpdatedAtMs: 2000,
  });
  assert.equal(recOfflineNewer.record.folder, 'Ghamadi_40kbps');
  assert.equal(recOfflineNewer.shouldPersistLocal, false);
  assert.equal(recOfflineNewer.shouldPushCloud, true);

  const recCloudNewer = reconcileCloudAndLocalPreferredReciter({
    localRecord: { folder: 'Ghamadi_40kbps', updatedAtMs: 2000, source: 'local' },
    cloudFolder: 'Minshawy_Murattal_128kbps',
    cloudUpdatedAtMs: 9000,
  });
  assert.equal(recCloudNewer.record.folder, 'Minshawy_Murattal_128kbps');
  assert.equal(recCloudNewer.shouldPersistLocal, true);
  assert.equal(recCloudNewer.shouldPushCloud, false);

  const recInvalidCloud = reconcileCloudAndLocalPreferredReciter({
    localRecord: { folder: 'Husary_128kbps', updatedAtMs: 3000, source: 'local' },
    cloudFolder: 'INVALID_RECITER',
    cloudUpdatedAtMs: 99999,
  });
  assert.equal(recInvalidCloud.record.folder, 'Husary_128kbps');
  assert.equal(recInvalidCloud.shouldPersistLocal, false);
  assert.equal(recInvalidCloud.shouldPushCloud, true);

  // 10) Same-tab event broadcast & async play-request staleness guard
  const prevWindow = (globalThis as { window?: unknown }).window;
  const listeners = new Map<string, Set<(ev: Event) => void>>();
  const fakeWindow = {
    localStorage: makeMemStorage(),
    addEventListener: (type: string, fn: (ev: Event) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: (ev: Event) => void) => {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent: (ev: Event) => {
      const set = listeners.get(ev.type);
      if (set) for (const fn of set) fn(ev);
      return true;
    },
  };
  (globalThis as { window?: unknown }).window = fakeWindow;
  const receivedFolders: string[] = [];
  const unsub = subscribePreferredReciter('u-ev', (_rec, spec) => {
    receivedFolders.push(spec.folder);
  });
  savePreferredReciter('u-ev', 'sudais', { storage: fakeWindow.localStorage, updatedAtMs: 7000 });
  // Event for a DIFFERENT user must NOT fire u-ev listener
  savePreferredReciter('u-other', 'husary', { storage: fakeWindow.localStorage, updatedAtMs: 8000 });
  unsub();
  assert.deepEqual(receivedFolders, ['Abdurrahmaan_As-Sudais_192kbps']);
  assert.equal(PREFERRED_RECITER_EVENT, 'hifz:preferred-reciter-changed');
  (globalThis as { window?: unknown }).window = prevWindow;

  assert.equal(isStalePlayRequest(1, 2), true);
  assert.equal(isStalePlayRequest(2, 2), false);

  // =========================================================================
  // Stage 17: Course Certificates, Governance Cache, Search Gating & RBAC
  // =========================================================================
  const prevLocalStorage = (globalThis as { localStorage?: unknown }).localStorage;
  const certStore = makeMemStorage();
  (globalThis as { localStorage?: unknown }).localStorage = certStore;

  try {
    // 1) Certificates strictly blocked when incomplete or empty or name too short
    assert.equal(
      issueCourseCertificate({
        userId: 'cert-user-1',
        courseId: 'c-test',
        courseTitleAr: 'مقرر اختباري',
        learnerName: 'أحمد علي',
        completedLessons: 2,
        totalVisibleLessons: 3,
        isCompleted: false,
      }).ok,
      false,
    );
    assert.equal(
      issueCourseCertificate({
        userId: 'cert-user-1',
        courseId: 'c-test',
        courseTitleAr: 'مقرر اختباري',
        learnerName: 'أحمد علي',
        completedLessons: 0,
        totalVisibleLessons: 0,
        isCompleted: true,
      }).ok,
      false,
    );
    assert.equal(
      issueCourseCertificate({
        userId: 'cert-user-1',
        courseId: 'c-test',
        courseTitleAr: 'مقرر اختباري',
        learnerName: 'أ',
        completedLessons: 3,
        totalVisibleLessons: 3,
        isCompleted: true,
      }).ok,
      false,
    );

    // 2) Valid completion issues deterministic checksum code
    const issued = issueCourseCertificate({
      userId: 'cert-user-1',
      courseId: 'c-test',
      courseTitleAr: 'مقرر تجويد تأسيسي',
      learnerName: 'أحمد علي',
      completedLessons: 3,
      totalVisibleLessons: 3,
      isCompleted: true,
      now: new Date('2026-12-28T10:00:00.000Z'),
    });
    assert.equal(issued.ok, true);
    assert.ok(issued.record);
    assert.equal(issued.record.trustLevel, 'local_device_checksum_only');
    assert.match(issued.record.code, /^HIFZ-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    const regen = generateCertificateCode({
      courseId: 'c-test',
      learnerName: 'أحمد علي',
      userId: 'cert-user-1',
      issuedDateKey: '2026-12-28',
    });
    assert.equal(issued.record.code, regen);

    // 3) Checksum validation rejects tampering & bad format
    const parts = issued.record.code.split('-');
    assert.equal(computeCertificateChecksum(parts[1], parts[2]), parts[3]);
    assert.equal(validateCertificateCode(issued.record.code).validChecksum, true);
    const tamperedChk = parts[3] === '0000' ? '0001' : '0000';
    const tamperedCode = `HIFZ-${parts[1]}-${parts[2]}-${tamperedChk}`;
    assert.equal(verifyCertificateCode(tamperedCode, 'cert-user-1').status, 'invalid_checksum');
    assert.equal(verifyCertificateCode('INVALID-CODE', 'cert-user-1').status, 'invalid_format');

    // 4) Per-user certificate isolation
    assert.equal(verifyCertificateCode(issued.record.code, 'cert-user-1').status, 'verified_local');
    assert.equal(
      verifyCertificateCode(issued.record.code, 'cert-user-2').status,
      'valid_checksum_not_on_device',
    );
    assert.equal(loadLocalCertificates('cert-user-1').length, 1);
    assert.equal(loadLocalCertificates('cert-user-2').length, 0);
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = prevLocalStorage;
  }

  // 5) Governance cache invalidation & AI approval rejection
  invalidateContentReviewCache();
  assert.equal(buildGovernedCatalog().length, 136);
  const aiAttemptMap = {
    'aq-1': {
      itemId: 'aq-1',
      category: 'aqidah' as const,
      status: 'approved' as const,
      sourceRef: 'test',
      reviewedByAi: true as unknown as false,
    },
  };
  assert.equal(
    getEffectiveContentStatus('aq-1', 'pending_review', aiAttemptMap),
    'pending_review',
  );

  // 6) Global search includes verified auto-published dhikr & strictly hides unverified/disputed dhikr
  const emptyReviewSearch = buildStaticSearchIndex({});
  assert.ok(emptyReviewSearch.some((e) => e.id === 'page:planner'));
  assert.ok(emptyReviewSearch.some((e) => e.id === 'page:verify-certificate'));
  assert.ok(emptyReviewSearch.some((e) => e.id.startsWith('track:')));
  assert.ok(emptyReviewSearch.some((e) => e.id.startsWith('dept:')));
  const autoDhikrSearchHits = emptyReviewSearch.filter((e) => e.id.startsWith('dhikr:'));
  assert.equal(autoDhikrSearchHits.length, getApprovedDhikrItems({}).length);
  for (const heldId of ['dh-m1', 'dh-m2', 'dh-d3', 'dh-p2', 'dh-d1', 'dh-e1']) {
    assert.equal(emptyReviewSearch.some((e) => e.id === `dhikr:${heldId}`), false);
  }

  // Explicitly holding or rejecting an auto-published dhikr removes it from global search
  const targetAutoId = getApprovedDhikrItems({})[0].id;
  const heldDhikrSearch = buildStaticSearchIndex({
    [targetAutoId]: {
      itemId: targetAutoId,
      category: 'adhkar',
      status: 'rejected',
      sourceRef: 'إيقاف يدوي للاختبار',
      reviewedByAi: false,
    },
  });
  assert.equal(heldDhikrSearch.some((e) => e.id === `dhikr:${targetAutoId}`), false);

  // 7) RBAC separation matrix sanity check
  assert.equal(getPermissionsForRole('teacher').canApproveReligiousContent, false);
  assert.equal(getPermissionsForRole('teacher').canManageStaffRoles, false);
  assert.equal(getPermissionsForRole('scholar_reviewer').canApproveReligiousContent, true);
  assert.equal(getPermissionsForRole('scholar_reviewer').canManageStaffRoles, false);
  assert.equal(getPermissionsForRole('scholar_reviewer').canAuthorDrafts, false);
  assert.equal(getPermissionsForRole('researcher').canApproveReligiousContent, false);
  assert.equal(getPermissionsForRole('researcher').canReviewScientifically, true);
  assert.equal(getPermissionsForRole('user').canManageStaffRoles, false);
  assert.equal(getPermissionsForRole('parent').canApproveReligiousContent, false);

  // =========================================================================
  // Stage 18: 100-pt Gift Boxes / «كنوزي», Dhikr Separation, Library & Search
  // =========================================================================
  // 1) Gift Box deterministic entitlements & non-repeating 3-6 choices
  const rp0 = createDefaultRewardProfile();
  assert.equal(getEarnedGiftBoxesCount(rp0), 0);
  assert.equal(getAvailableGiftBoxesCount(rp0), 0);
  assert.equal(getPointsToNextGiftBox(rp0), 100);
  assert.ok(REWARD_GIFTS_CATALOG.length >= 12);

  const rp250 = updateGiftPreferences(
    { ...rp0, motivationalPoints: 250 },
    { audience: 'all', preferredInterest: 'reading' },
  );
  assert.equal(getEarnedGiftBoxesCount(rp250), 2);
  assert.equal(getAvailableGiftBoxesCount(rp250), 2);
  assert.equal(getPointsToNextGiftBox(rp250), 50);

  const boxChoices = getGiftBoxChoices(rp250);
  assert.ok(boxChoices.length >= GIFT_BOX_MIN_CHOICES && boxChoices.length <= GIFT_BOX_MAX_CHOICES);
  assert.equal(boxChoices[0].interest, 'reading', 'preferred interest should sort first deterministically');
  assert.equal(new Set(boxChoices.map((c) => c.id)).size, boxChoices.length, 'choices must never repeat');

  // 2) Failed redemption MUST NOT deduct box entitlement
  const badRedeem = redeemGiftBoxChoice(rp250, 'does-not-exist');
  assert.equal(badRedeem.ok, false);
  assert.equal(badRedeem.profile.redeemedBoxesCount, 0);
  assert.equal(getAvailableGiftBoxesCount(badRedeem.profile), 2);

  // 3) Confirmed delivery into «كنوزي» deducts exactly 1 box & idempotency blocks double deduction
  const okRedeem = redeemGiftBoxChoice(rp250, boxChoices[0].id, {
    idempotencyKey: 'idem-box-1',
    nowIso: '2026-12-29T00:00:00.000Z',
  });
  assert.equal(okRedeem.ok, true);
  assert.equal(okRedeem.profile.redeemedBoxesCount, 1);
  assert.equal(getAvailableGiftBoxesCount(okRedeem.profile), 1);
  assert.equal(okRedeem.profile.treasures.length, 1);
  assert.equal(okRedeem.profile.treasures[0].giftId, boxChoices[0].id);

  const dupRedeem = redeemGiftBoxChoice(okRedeem.profile, boxChoices[0].id, {
    idempotencyKey: 'idem-box-1',
  });
  assert.equal(dupRedeem.ok, true);
  assert.equal(dupRedeem.alreadyProcessed, true);
  assert.equal(dupRedeem.profile.redeemedBoxesCount, 1);
  assert.equal(dupRedeem.profile.treasures.length, 1);

  // Next box MUST NOT include the already owned gift
  const nextChoices = getGiftBoxChoices(okRedeem.profile);
  assert.equal(nextChoices.some((c) => c.id === boxChoices[0].id), false);

  // Exhausted inventory preserves remaining entitlement safely
  const exhaustedProfile = {
    ...rp250,
    motivationalPoints: 2000,
    claimedGiftIds: REWARD_GIFTS_CATALOG.map((g) => g.id),
    redeemedBoxesCount: 0,
  };
  assert.equal(getGiftBoxChoices(exhaustedProfile).length, 0);
  const preservedRes = redeemGiftBoxChoice(exhaustedProfile, REWARD_GIFTS_CATALOG[0].id);
  assert.equal(preservedRes.ok, false);
  assert.equal(preservedRes.profile.redeemedBoxesCount, 0);
  assert.equal(preservedRes.profile.events[0]?.type, 'inventory_preserved');

  // 4) Dhikr fixed Sharia repeatCount vs separate optional personalGoalCount + favorites + history
  const dhikrSample = buildDhikrCatalog()[0];
  assert.equal(dhikrSample.shariaRepeatCount, dhikrSample.repeatCount);
  const dp0 = createDefaultDhikrProgress('2026-12-29');
  const dpGoal = setDhikrPersonalGoal(dp0, dhikrSample.id, 10);
  const targetInfo = getEffectiveDhikrTarget(dpGoal, dhikrSample);
  assert.equal(targetInfo.shariaCount, dhikrSample.repeatCount);
  assert.equal(targetInfo.personalGoal, 10);
  assert.equal(targetInfo.targetCount, 10);
  const dpFav = toggleDhikrFavorite(dpGoal, dhikrSample.id);
  assert.deepEqual(dpFav.favoriteIds, [dhikrSample.id]);
  const dpFavOff = toggleDhikrFavorite(dpFav, dhikrSample.id);
  assert.deepEqual(dpFavOff.favoriteIds, []);
  const dpInc = incrementDhikrCounter(dpGoal, { id: dhikrSample.id, repeatCount: 3 });
  assert.equal(dpInc.countsById[dhikrSample.id], 1);
  assert.equal(dpInc.historyByDate?.['2026-12-29'], 0);

  // 5) Islamic Library: 100% allowlist safety, usul/arabic coverage, honest offline flag, notes/position
  assert.ok(ISLAMIC_LIBRARY_CATALOG.length >= 25);
  for (const book of ISLAMIC_LIBRARY_CATALOG) {
    assert.equal(
      isSafeLibraryExternalUrl(book.officialUrl),
      true,
      `Library URL must pass strict official allowlist: ${book.id} -> ${book.officialUrl}`,
    );
  }
  assert.ok(ISLAMIC_LIBRARY_CATALOG.some((b) => b.category === 'usul'));
  assert.ok(ISLAMIC_LIBRARY_CATALOG.some((b) => b.category === 'arabic'));
  const offlineBooks = ISLAMIC_LIBRARY_CATALOG.filter((b) => b.offlineReadable);
  assert.deepEqual(
    offlineBooks.map((b) => b.id),
    ['lib-quran-tanzil'],
    'Only the SHA-256 verified Tanzil Quran may be marked offlineReadable',
  );
  const libWithNote = setLibraryBookNoteAndPosition(
    { bookmarkedIds: [], readingIds: [] },
    'lib-tafsir-saadi',
    'مراجعة تفسير الفاتحة',
    'صفحة 12',
  );
  assert.equal(libWithNote.notesById?.['lib-tafsir-saadi'], 'مراجعة تفسير الفاتحة');
  assert.equal(libWithNote.positionById?.['lib-tafsir-saadi'], 'صفحة 12');

  // 6) Global search static index has zero duplicate IDs
  const staticIds = emptyReviewSearch.map((e) => e.id);
  assert.equal(new Set(staticIds).size, staticIds.length, 'Global search index IDs must be unique');

  // =========================================================================
  // Stage 19: 9 End-to-End Acceptance Journeys & Planned Syllabi Integrity
  // =========================================================================
  // Planned advanced Sharia syllabi: strictly pending_review & never active completions
  assert.equal(ADVANCED_PLANNED_SYLLABI.length, 6);
  for (const syl of ADVANCED_PLANNED_SYLLABI) {
    assert.equal(syl.syllabusStatus, 'planned_syllabus');
    assert.equal(syl.reviewStatus, 'pending_review');
    assert.equal(syl.requiresHumanReviewGate, true);
    assert.ok(syl.topicsAr.length >= 4);
  }
  const expectedSyllabusIds = [
    'syllabus-comparative-fiqh',
    'syllabus-usul-qawaid-maqasid',
    'syllabus-hadith-terminology',
    'syllabus-arabic-language',
    'syllabus-contemporary-doubts',
    'syllabus-seeking-knowledge-research',
  ];
  for (const id of expectedSyllabusIds) {
    assert.ok(ADVANCED_PLANNED_SYLLABI.some((s) => s.id === id), `Missing syllabus ${id}`);
  }

  // Journey 1: Student (track -> course -> lesson -> quiz -> SM-2 delegate)
  const j1Course = adaptTajweedCourse();
  const lesson1 = j1Course.lessons[0];
  assert.equal(canOpenLesson(lesson1, []).allowed, true);
  assert.equal(canOpenLesson(j1Course.lessons[1], []).allowed, false);
  const passQuiz = gradeUnifiedQuiz(
    lesson1.quiz,
    lesson1.quiz.map((q) => q.correctIndex),
    j1Course.passingPercent,
  );
  assert.equal(passQuiz.passed, true);
  const sm2Next = scheduleQuranRevisionDelegate(1, 2.5, 4);
  assert.ok(sm2Next.intervalDays >= 1);

  // Journey 2: Child (approved-only gate hides pending worship & religious games)
  assert.equal(filterApprovedContent(WUDU_STEPS, {}).length, 0);
  assert.equal(filterApprovedContent(SALAH_STEPS, {}).length, 0);
  const oneApprovedGame = getGameAvailability(KIDS_GAMES_LIST[0], {});
  assert.equal(oneApprovedGame.playable, false);

  // Journey 3: Parent (PIN SHA-256 hash/verify, wrong PIN rejected)
  const pinHash = await hashParentPin('2468');
  assert.notEqual(pinHash, '2468');
  assert.equal(await verifyParentPin('2468', pinHash), true);
  assert.equal(await verifyParentPin('0000', pinHash), false);

  // Journey 4: Teacher (create group -> join -> assign -> submit -> review -> reject non-teacher)
  const prevWinJ4 = (globalThis as { window?: unknown }).window;
  const grpMem = makeMemStorage();
  (globalThis as { window?: unknown }).window = { localStorage: grpMem };
  try {
    const teacherUser = { uid: 't-100', emailVerified: false } as never;
    const studentUser = { uid: 's-200', emailVerified: false } as never;
    const intruderUser = { uid: 'x-999', emailVerified: false } as never;

    const deniedCreate = await createStudyGroup({
      user: studentUser,
      role: 'user',
      displayName: 'طالب',
      nameAr: 'حلقة غير مسموحة',
      descriptionAr: 'محاولة غير مصرح بها',
      visibility: 'private_invite',
      maxMembers: 10,
    });
    assert.equal(deniedCreate.ok, false);

    const createdGrp = await createStudyGroup({
      user: teacherUser,
      role: 'teacher',
      displayName: 'أستاذ الحلقة',
      nameAr: 'حلقة الفجر المباركة',
      descriptionAr: 'حلقة تلاوة ومراجعة هادئة لجزء عم',
      visibility: 'private_invite',
      maxMembers: 15,
    });
    assert.equal(createdGrp.ok, true);
    assert.ok(createdGrp.group);

    const badJoin = await joinStudyGroup({
      user: studentUser,
      displayName: 'سعيد',
      group: createdGrp.group,
      inviteCode: 'WRONG123',
    });
    assert.equal(badJoin.ok, false);

    const okJoin = await joinStudyGroup({
      user: studentUser,
      displayName: 'سعيد',
      group: createdGrp.group,
      inviteCode: createdGrp.group.inviteCode,
    });
    assert.equal(okJoin.ok, true);

    const createdAsg = await createGroupAssignment({
      user: teacherUser,
      group: createdGrp.group,
      titleAr: 'مراجعة سورة النبأ',
      instructionsAr: 'استمع إلى المقطع ثم سمعه بهدوء وسجل ملاحظتك.',
      targetRoute: 'courses',
      dueDateIso: '2027-01-05',
    });
    assert.equal(createdAsg.ok, true);
    assert.ok(createdAsg.assignment);

    const subOk = await submitAssignmentUpdate({
      user: studentUser,
      displayName: 'سعيد',
      group: createdGrp.group,
      assignmentId: createdAsg.assignment.id,
      noteAr: 'راجعت السورة مرتين.',
      status: 'submitted',
    });
    assert.equal(subOk.ok, true);

    const deniedReview = await reviewAssignmentSubmission({
      user: intruderUser,
      role: 'user',
      group: createdGrp.group,
      assignmentId: createdAsg.assignment.id,
      studentUid: 's-200',
      feedbackAr: 'ملاحظة غير مصرح بها',
    });
    assert.equal(deniedReview.ok, false);

    const okReview = await reviewAssignmentSubmission({
      user: teacherUser,
      role: 'teacher',
      group: createdGrp.group,
      assignmentId: createdAsg.assignment.id,
      studentUid: 's-200',
      feedbackAr: 'بارك الله فيك، واصل المراجعة بهدوء.',
    });
    assert.equal(okReview.ok, true);
    assert.equal(okReview.submission?.status, 'reviewed');
    assert.equal(okReview.submission?.teacherFeedbackAr, 'بارك الله فيك، واصل المراجعة بهدوء.');
  } finally {
    (globalThis as { window?: unknown }).window = prevWinJ4;
  }

  // Journey 5: Reward / 100-pt Box / «كنوزي» idempotency & no-gambling check
  const j5Choices = getGiftBoxChoices({ ...rp0, motivationalPoints: 100 });
  assert.ok(j5Choices.length >= 3 && j5Choices.length <= 6);
  const j5Claim = redeemGiftBoxChoice(
    { ...rp0, motivationalPoints: 100 },
    j5Choices[0].id,
    { idempotencyKey: 'j5-key' },
  );
  assert.equal(j5Claim.ok, true);
  assert.equal(j5Claim.profile.treasures.length, 1);
  assert.equal(getAvailableGiftBoxesCount(j5Claim.profile), 0);

  // Journey 6: Dhikr fixed shariaRepeatCount preserved while personalGoal updates & resets
  const j6Item = buildDhikrCatalog()[0];
  const j6Base = createDefaultDhikrProgress('2026-12-29');
  const j6Personal = setDhikrPersonalGoal(j6Base, j6Item.id, 7);
  assert.equal(j6Item.shariaRepeatCount, j6Item.repeatCount);
  const j6AfterInc = incrementDhikrCounter(j6Personal, { id: j6Item.id, repeatCount: j6Item.repeatCount });
  assert.equal(j6AfterInc.countsById[j6Item.id], 1);
  const j6AfterReset = resetDhikrItemCounter(j6AfterInc, j6Item.id);
  assert.equal(j6AfterReset.countsById[j6Item.id] ?? 0, 0);

  // Journey 7: Quran reciter fallback never returns empty or invalid folder
  assert.ok(resolveValidReciter('nonexistent_reciter_xyz').folder.length > 0);
  assert.ok(VERIFIED_RECITERS.some((r) => r.folder === DEFAULT_RECITER_FOLDER));

  // Journey 8: Certificate journey (block incomplete -> issue -> verify -> reject tamper)
  const prevLSJ8 = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = makeMemStorage();
  try {
    assert.equal(
      issueCourseCertificate({
        userId: 'j8-u1',
        courseId: 'syllabus-comparative-fiqh',
        courseTitleAr: 'الفقه المقارن',
        learnerName: 'طالب علم',
        completedLessons: 0,
        totalVisibleLessons: 0,
        isCompleted: false,
      }).ok,
      false,
    );
    const j8Cert = issueCourseCertificate({
      userId: 'j8-u1',
      courseId: 'course-tajweed-hafs',
      courseTitleAr: 'أساسيات التجويد',
      learnerName: 'طالب علم',
      completedLessons: j1Course.lessons.length,
      totalVisibleLessons: j1Course.lessons.length,
      isCompleted: true,
    });
    assert.equal(j8Cert.ok, true);
    assert.ok(j8Cert.record);
    assert.equal(verifyCertificateCode(j8Cert.record.code, 'j8-u1').status, 'verified_local');
    assert.equal(verifyCertificateCode(j8Cert.record.code, 'j8-u2').status, 'valid_checksum_not_on_device');
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = prevLSJ8;
  }

  // Journey 9: Sharia review workflow (author cannot self-approve; AI cannot approve; hidden before approval)
  let draftItem: GovernedWorkflowItem = {
    itemId: 'draft-j9',
    titleAr: 'مسودة عقيدة للاختبار',
    authorUid: 'author-1',
    sourceRef: 'القرآن الكريم - سورة الإخلاص',
    stage: 'draft',
    requiresShariaReview: true,
    history: [],
  };
  assert.equal(isPublishedToEndUsers(draftItem.stage), false);
  const aiAdvance = transitionWorkflowItem({
    item: draftItem,
    toStage: 'sourced',
    actorUid: 'ai-bot',
    actorRole: 'scholar_reviewer',
    reviewedByAi: true,
    noteAr: 'محاولة تمرير آلي',
  });
  assert.equal(aiAdvance.ok, false);

  const step1 = transitionWorkflowItem({
    item: draftItem,
    toStage: 'sourced',
    actorUid: 'author-1',
    actorRole: 'teacher',
    noteAr: 'تحديد المصدر الأصلي.',
  });
  assert.equal(step1.ok, true);
  draftItem = step1.item;
  const step2 = transitionWorkflowItem({
    item: draftItem,
    toStage: 'scientific_review',
    actorUid: 'researcher-1',
    actorRole: 'researcher',
    noteAr: 'مراجعة علمية أولية.',
  });
  assert.equal(step2.ok, true);
  draftItem = step2.item;
  const deniedSharia = transitionWorkflowItem({
    item: draftItem,
    toStage: 'sharia_review',
    actorUid: 'researcher-1',
    actorRole: 'researcher',
    noteAr: 'محاولة إحالة غير مصرح بها.',
  });
  assert.equal(deniedSharia.ok, false);
  const step3 = transitionWorkflowItem({
    item: draftItem,
    toStage: 'sharia_review',
    actorUid: 'reviewer-2',
    actorRole: 'scholar_reviewer',
    noteAr: 'بدء المراجعة الشرعية.',
  });
  assert.equal(step3.ok, true);
  draftItem = step3.item;
  const step4 = transitionWorkflowItem({
    item: draftItem,
    toStage: 'reviewer_decision',
    actorUid: 'reviewer-2',
    actorRole: 'scholar_reviewer',
    noteAr: 'اكتمال التدقيق الشرعي.',
  });
  assert.equal(step4.ok, true);
  draftItem = step4.item;
  assert.equal(isPublishedToEndUsers(draftItem.stage), false);

  const selfApprove = transitionWorkflowItem({
    item: draftItem,
    toStage: 'approved',
    actorUid: 'author-1',
    actorRole: 'scholar_reviewer',
    noteAr: 'محاولة اعتماد ذاتي',
  });
  assert.equal(selfApprove.ok, false);
  const aiApprove = transitionWorkflowItem({
    item: draftItem,
    toStage: 'approved',
    actorUid: 'reviewer-2',
    actorRole: 'scholar_reviewer',
    reviewedByAi: true,
    noteAr: 'محاولة اعتماد آلي',
  });
  assert.equal(aiApprove.ok, false);
  const humanApprove = transitionWorkflowItem({
    item: draftItem,
    toStage: 'approved',
    actorUid: 'reviewer-2',
    actorRole: 'scholar_reviewer',
    noteAr: 'مراجع وموثق بشريًا.',
  });
  assert.equal(humanApprove.ok, true);
  assert.equal(isPublishedToEndUsers(humanApprove.item.stage), true);

  // =========================================================================
  // Stage 20: Final Acceptance Audit & Regression Suite
  // =========================================================================
  // 1) Audio coordinator mutual exclusivity (prevents overlapping playback)
  const stops: string[] = [];
  const offGlobal = registerAudioStopHandler('global', () => stops.push('global'));
  const offMemorize = registerAudioStopHandler('memorize', () => stops.push('memorize'));
  const offRecite = registerAudioStopHandler('recite', () => stops.push('recite'));
  claimActiveAudio('global');
  assert.deepEqual(stops, ['memorize', 'recite']);
  stops.length = 0;
  claimActiveAudio('recite');
  assert.deepEqual(stops, ['global', 'memorize']);
  offGlobal();
  offMemorize();
  offRecite();
  stops.length = 0;
  claimActiveAudio('memorize');
  assert.deepEqual(stops, [], 'unregistered audio handlers must not fire (zero listener leak)');

  // 2) Read-only 604-page Mushaf continuity (114 surahs / 6,236 ayahs / 30 juz / 60 hizb / zero skip or duplicate)
  const quranBundle = JSON.parse(
    fs.readFileSync(path.resolve('public/quran/quran-uthmani.json'), 'utf8'),
  ) as QuranBundle;
  const mushafMeta = JSON.parse(
    fs.readFileSync(path.resolve('public/quran/mushaf-meta.json'), 'utf8'),
  ) as MushafMeta;
  assert.equal(quranBundle.surahs.length, 114);
  assert.equal(mushafMeta.pages.length, 604);
  assert.equal(mushafMeta.juzs.length, 30);
  assert.equal(mushafMeta.hizbs.length, 60);
  const seenAyahKeys = new Set<string>();
  let totalSlicedAyahs = 0;
  for (let p = 1; p <= 604; p++) {
    const segs = getPageSegmentsFromVerifiedBundle(quranBundle, mushafMeta, p);
    assert.ok(segs.length >= 1, `Page ${p} must contain at least one surah segment`);
    for (const seg of segs) {
      for (const a of seg.ayahs) {
        const key = `${seg.surah.number}:${a.number}`;
        assert.equal(seenAyahKeys.has(key), false, `Duplicate ayah across pages: ${key}`);
        seenAyahKeys.add(key);
        totalSlicedAyahs += 1;
      }
    }
  }
  assert.equal(totalSlicedAyahs, 6236, 'All 6,236 ayahs must appear exactly once across the 604 pages');
  assert.equal(seenAyahKeys.size, 6236);

  // 3) Strict governance: ALL 136 governed items remain pending_review
  const allGoverned = buildGovernedCatalog();
  assert.equal(allGoverned.length, 136);
  assert.equal(
    allGoverned.every((item) => item.defaultStatus === 'pending_review'),
    true,
    'Zero governed items may be marked approved in source',
  );

  // 4) Exact islamhouse.com count audit (7 entries flagged for owner confirmation)
  const islamhouseCount = ISLAMIC_LIBRARY_CATALOG.filter((b) =>
    b.officialUrl.includes('islamhouse.com'),
  ).length;
  assert.equal(islamhouseCount, 7, 'Report exact islamhouse.com entry count honestly');

  // 5) Static hygiene scan: zero unsafe alert/eval/innerHTML/console.log in src/
  const walkSrc = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walkSrc(full));
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  const forbiddenPattern =
    /\b(window\.alert|window\.open|dangerouslySetInnerHTML|innerHTML|eval\s*\(|new\s+Function|console\.log\s*\()/;
  for (const file of walkSrc(path.resolve('src'))) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      forbiddenPattern.test(content),
      false,
      `Forbidden unsafe pattern detected in ${path.relative(process.cwd(), file)}`,
    );
  }

  // ── STAGE 21: 5-Hub UI/UX Reorganization & Dual-Theme Regression Suite ──
  const appSource = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  const validRoutesBlock = appSource.match(/const VALID_ROUTES: AppRoute\[\] = \[([\s\S]*?)\];/);
  assert.ok(validRoutesBlock, 'VALID_ROUTES array must exist in src/App.tsx');
  const validRoutes = Array.from(validRoutesBlock[1].matchAll(/'([a-z0-9-]+)'/g)).map((m) => m[1]);
  assert.equal(validRoutes.length, 34, 'All 30 original routes + 4 hub routes (34 total) must exist in App.tsx');

  const expectedOriginalRoutes = [
    'home', 'mushaf', 'memorize', 'review', 'listen', 'recite', 'reciters',
    'hadith', 'tafsir', 'seerah', 'tajweed', 'kids', 'assistant', 'dashboard',
    'admin', 'sources', 'privacy', 'about', 'install', 'auth', 'roadmap',
    'ask-religion', 'settings', 'courses', 'dhikr', 'library', 'challenges',
    'teacher', 'planner', 'verify-certificate',
  ];
  for (const orig of expectedOriginalRoutes) {
    assert.equal(validRoutes.includes(orig), true, `Original route must never be deleted: ${orig}`);
  }

  // Every route has metadata and is reachable by an authorized super admin
  const adminReachable = getAllReachableRoutes({ isAdmin: true, staffRole: 'super_admin' });
  for (const r of validRoutes) {
    assert.ok(r in ROUTE_META, `ROUTE_META missing entry for route: ${r}`);
    assert.equal(
      adminReachable.has(r as keyof typeof ROUTE_META),
      true,
      `Route must remain reachable in 5-hub navigation: ${r}`,
    );
  }
  assert.equal(Object.keys(ROUTE_META).length, validRoutes.length, 'ROUTE_META keys must match VALID_ROUTES 1:1');

  // All switch cases in App.tsx correspond to ROUTE_META entries
  const switchCases = Array.from(appSource.matchAll(/case '([a-z0-9-]+)':/g)).map((m) => m[1]);
  assert.ok(switchCases.length >= 33, 'App.tsx switch cases must remain intact');
  for (const c of switchCases) {
    assert.ok(c in ROUTE_META, `App.tsx case '${c}' missing from ROUTE_META`);
  }

  // Exact 5 mobile bottom navigation hubs (all real routes, zero dead links)
  assert.deepEqual(
    MOBILE_BOTTOM_TABS.map((t) => t.route),
    ['home', 'quran-hub', 'learning-hub', 'worship-hub', 'more'],
    'MobileBottomNav must contain exact 5 primary hubs',
  );
  assert.deepEqual(
    MOBILE_BOTTOM_TABS.map((t) => t.labelAr),
    ['الرئيسية', 'القرآن', 'التعلم', 'العبادة', 'المزيد'],
    'MobileBottomNav Arabic labels must match user specification',
  );
  for (const tab of MOBILE_BOTTOM_TABS) {
    assert.ok(tab.route in ROUTE_META, `MobileBottomNav tab route missing from ROUTE_META: ${tab.route}`);
  }

  // Parent hub active tab mapping
  assert.equal(getActivePrimaryTab('home'), 'home');
  assert.equal(getActivePrimaryTab('mushaf'), 'quran-hub');
  assert.equal(getActivePrimaryTab('recite'), 'quran-hub');
  assert.equal(getActivePrimaryTab('review'), 'quran-hub');
  assert.equal(getActivePrimaryTab('planner'), 'quran-hub');
  assert.equal(getActivePrimaryTab('reciters'), 'quran-hub');
  assert.equal(getActivePrimaryTab('courses'), 'learning-hub');
  assert.equal(getActivePrimaryTab('tajweed'), 'learning-hub');
  assert.equal(getActivePrimaryTab('verify-certificate'), 'learning-hub');
  assert.equal(getActivePrimaryTab('dhikr'), 'worship-hub');
  assert.equal(getActivePrimaryTab('challenges'), 'worship-hub');
  assert.equal(getActivePrimaryTab('library'), 'more');
  assert.equal(getActivePrimaryTab('kids'), 'more');
  assert.equal(getActivePrimaryTab('settings'), 'more');
  assert.equal(getActivePrimaryTab('admin'), 'more');

  // Calm sidebar groups: 5 primary hubs + 1 role-gated الإدارة group
  assert.equal(NAV_GROUPS.length, 6, 'Sidebar must have 5 primary hubs + 1 role-gated admin group');
  assert.ok(MORE_DIRECTORY_SECTIONS.length >= 5, 'More directory must organize all features into clear sections');
  assert.ok(UTILITY_NAV_ITEMS.length >= 7, 'System & transparency utility links must remain accessible');

  // Strict RBAC navigation gating in Sidebar & More directory
  const guestGroups = getVisibleNavGroups({ isAdmin: false, staffRole: null });
  const guestRoutes = getAllReachableRoutes({ isAdmin: false, staffRole: null });
  const guestMoreIds = getVisibleMoreDirectorySections({ isAdmin: false, staffRole: null }).flatMap((s) =>
    s.items.map((i) => i.id),
  );
  assert.equal(guestGroups.some((g) => g.id === 'admin'), false, 'Guest/user must not see Admin nav group');
  assert.equal(guestRoutes.has('admin'), false, 'Guest/user must not have reachable admin route');
  assert.equal(guestMoreIds.includes('dir-admin'), false, 'Guest/user must not see admin portal in More directory');
  assert.equal(guestMoreIds.includes('dir-content-mgmt'), false, 'Guest/user must not see content management in More directory');

  const teacherGroups = getVisibleNavGroups({ isAdmin: false, staffRole: 'teacher' });
  const teacherAdminGroup = teacherGroups.find((g) => g.id === 'admin');
  const teacherMoreIds = getVisibleMoreDirectorySections({ isAdmin: false, staffRole: 'teacher' }).flatMap((s) =>
    s.items.map((i) => i.id),
  );
  assert.ok(teacherAdminGroup, 'Teacher must see admin/staff nav group');
  assert.equal(teacherAdminGroup.items.some((i) => i.id === 'admin-teacher'), true, 'Teacher must see admin-teacher item');
  assert.equal(teacherAdminGroup.items.some((i) => i.id === 'admin-portal'), false, 'Teacher must not see admin-portal item');
  assert.equal(teacherMoreIds.includes('dir-content-mgmt'), true, 'Teacher must see content management in More directory');
  assert.equal(teacherMoreIds.includes('dir-admin'), false, 'Teacher must not see admin portal in More directory');

  const reviewerGroups = getVisibleNavGroups({ isAdmin: false, staffRole: 'scholar_reviewer' });
  const reviewerAdminGroup = reviewerGroups.find((g) => g.id === 'admin');
  const reviewerMoreIds = getVisibleMoreDirectorySections({ isAdmin: false, staffRole: 'scholar_reviewer' }).flatMap((s) =>
    s.items.map((i) => i.id),
  );
  assert.ok(reviewerAdminGroup, 'Scholar reviewer must see admin nav group');
  assert.equal(reviewerAdminGroup.items.some((i) => i.id === 'admin-portal'), true, 'Scholar reviewer must see admin-portal item');
  assert.equal(reviewerAdminGroup.items.some((i) => i.id === 'admin-teacher'), true, 'Scholar reviewer must see admin-teacher item');
  assert.equal(reviewerMoreIds.includes('dir-admin'), true, 'Scholar reviewer must see admin portal in More directory');

  const superAdminGroups = getVisibleNavGroups({ isAdmin: true, staffRole: 'super_admin' });
  const superAdminGroup = superAdminGroups.find((g) => g.id === 'admin');
  assert.ok(superAdminGroup, 'Super admin must see admin nav group');
  assert.equal(superAdminGroup.items.some((i) => i.id === 'admin-portal'), true, 'Super admin must see admin-portal');

  // All 4 new hub pages exist on disk
  for (const pageFile of [
    'src/pages/QuranHubPage.tsx',
    'src/pages/LearningHubPage.tsx',
    'src/pages/WorshipHubPage.tsx',
    'src/pages/MoreDirectoryPage.tsx',
  ]) {
    assert.equal(fs.existsSync(path.resolve(pageFile)), true, `Missing hub page: ${pageFile}`);
  }

  // Dual-theme CSS verification: @custom-variant dark preserved & no !important theme inversion hacks
  const indexCss = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  assert.equal(
    /@import\s+"tailwindcss";\s*@custom-variant\s+dark\s*\(&:\s*where\(\.dark,\s*\.dark\s*\*\)\);/.test(indexCss),
    true,
    'src/index.css must declare @custom-variant dark right after @import "tailwindcss";',
  );
  assert.equal(
    /!(?:important)\b/i.test(indexCss) && /background\s*:[^;]*!important/i.test(indexCss),
    false,
    'src/index.css must not rely on !important background theme overrides',
  );

  // Welcome banner asset exists on disk
  const heroBannerPath = path.resolve('src/assets/images/hifz_navy_welcome_banner_1798534993367.jpg');
  assert.equal(fs.existsSync(heroBannerPath), true, 'Generated welcome banner asset must exist on disk');

  // ── Stage 22: Adhkar Verification, Auto-Publishing & Text Integrity Suite ──
  const resolvedAllDhikr = getAllDhikrWithResolution({});
  const seenDhikrIds = new Set<string>();
  const seenCatText = new Set<string>();
  const dhikrQuranBundle = JSON.parse(fs.readFileSync(path.resolve('public/quran/quran-uthmani.json'), 'utf8')) as {
    surahs: Array<{ number: number; ayahs: Array<{ number: number; text: string }> }>;
  };

  for (const item of resolvedAllDhikr) {
    assert.equal(seenDhikrIds.has(item.id), false, `Duplicate dhikr ID found: ${item.id}`);
    seenDhikrIds.add(item.id);
    if (item.publish.visible) {
      const v = item.verification;
      assert.ok(v, `Auto-published dhikr ${item.id} must have verification metadata`);
      assert.ok(v.sourceBookAr.trim().length > 0, `Missing sourceBookAr on ${item.id}`);
      assert.ok(v.referenceNumberAr.trim().length > 0, `Missing referenceNumberAr on ${item.id}`);
      assert.ok(v.gradeAr.trim().length > 0, `Missing gradeAr on ${item.id}`);
      assert.equal(isAllowedOfficialUrl(v.verificationUrl), true, `Untrusted verificationUrl on ${item.id}`);
      if (v.status === 'auto_published_hadith') {
        assert.ok(v.narratorAr && v.narratorAr.trim().length > 0, `Missing narratorAr on hadith ${item.id}`);
        const key = `${item.category}::${item.textAr.trim()}`;
        assert.equal(seenCatText.has(key), false, `Duplicate dhikr text in category ${item.category}: ${item.id}`);
        seenCatText.add(key);
      }
      if (item.quranRef) {
        const surah = dhikrQuranBundle.surahs.find((s) => s.number === item.quranRef!.surah);
        assert.ok(surah, `Invalid Quran surah on ${item.id}`);
        const end = item.quranRef.endAyah ?? item.quranRef.startAyah;
        for (let a = item.quranRef.startAyah; a <= end; a += 1) {
          assert.ok(
            surah.ayahs.some((x) => x.number === a && x.text.trim().length > 0),
            `Missing Quran ayah ${item.quranRef.surah}:${a} on ${item.id}`,
          );
        }
      }
    }
  }

  // Deterministic gate MUST reject weak, disputed, missing-narrator, untrusted-URL, and AI-flagged records
  assert.equal(
    evaluateDhikrAutoPublish({
      status: 'auto_published_hadith',
      sourceBookAr: 'سنن أبي داود',
      referenceNumberAr: '5096',
      narratorAr: 'أبو مالك',
      gradeTier: 'weak',
      gradeAr: 'ضعيف',
      verificationUrl: 'https://sunnah.com/abudawud:5096',
      verificationSourceNameAr: 'Sunnah.com',
      verificationMethod: 'documented_primary_source',
      eligibilityReasonAr: '',
    }).eligible,
    false,
  );
  assert.equal(
    evaluateDhikrAutoPublish({
      status: 'auto_published_hadith',
      sourceBookAr: 'سنن أبي داود',
      referenceNumberAr: '5072',
      narratorAr: 'أبو سلام',
      gradeTier: 'disputed',
      gradeAr: 'مختلف فيه',
      verificationUrl: 'https://sunnah.com/abudawud:5072',
      verificationSourceNameAr: 'Sunnah.com',
      verificationMethod: 'documented_primary_source',
      eligibilityReasonAr: '',
    }).eligible,
    false,
  );
  assert.equal(
    evaluateDhikrAutoPublish({
      status: 'auto_published_hadith',
      sourceBookAr: 'صحيح مسلم',
      referenceNumberAr: '591',
      narratorAr: '',
      gradeTier: 'sahih',
      gradeAr: 'صحيح',
      verificationUrl: 'https://sunnah.com/muslim:591',
      verificationSourceNameAr: 'Sunnah.com',
      verificationMethod: 'documented_primary_source',
      eligibilityReasonAr: '',
    }).eligible,
    false,
  );
  assert.equal(
    evaluateDhikrAutoPublish({
      status: 'auto_published_hadith',
      sourceBookAr: 'صحيح مسلم',
      referenceNumberAr: '591',
      narratorAr: 'ثوبان',
      gradeTier: 'sahih',
      gradeAr: 'صحيح',
      verificationUrl: 'https://untrusted.example.com/hadith',
      verificationSourceNameAr: 'Unverified',
      verificationMethod: 'documented_primary_source',
      eligibilityReasonAr: '',
    }).eligible,
    false,
  );
  // AI decision cannot publish a held item or reject an auto-published item
  const heldSample = resolvedAllDhikr.find((x) => x.id === 'dh-d3')!;
  assert.equal(
    resolveDhikrPublishState({
      meta: heldSample.verification,
      humanDecision: { status: 'approved', reviewedByAi: true },
    }).visible,
    false,
  );
  // Kids Adhkar view strictly matches the same verified auto-publish policy
  const kidsVisible = getVisibleKidsAdhkarItems({});
  assert.equal(kidsVisible.length, getApprovedDhikrItems({}).length);
  assert.equal(kidsVisible.some((x) => x.id === 'dh-m1'), false);
  assert.equal(kidsVisible.some((x) => x.id === 'dh-d3'), false);

  // =========================================================================
  // STAGE 23: HIFZ Intelligence, Rescue Plan, Data Freedom, Accessibility,
  //           CSPRNG Invite Codes, Local Isolation & /api/assistant Hardening
  // =========================================================================
  const intelStore = {
    sessions: [
      {
        id: 's1',
        surahNumber: 1,
        startAyah: 1,
        endAyah: 7,
        memorizedCount: 7,
        mistakeCount: 0,
        masteryLevel: 5,
        status: 'memorized' as const,
        createdAtIso: new Date().toISOString(),
      },
    ],
    revisions: [
      {
        id: 'r1',
        surahNumber: 2,
        startAyah: 1,
        endAyah: 5,
        intervalDays: 1,
        easeFactor: 2.3,
        qualityScore: 2,
        dueDateIso: new Date(Date.now() - 86_400_000).toISOString(),
        needsHardReview: true,
        consecutiveClean: 0,
        updatedAtIso: new Date().toISOString(),
      },
      {
        id: 'r2',
        surahNumber: 112,
        startAyah: 1,
        endAyah: 4,
        intervalDays: 1,
        easeFactor: 2.5,
        qualityScore: 3,
        dueDateIso: new Date(Date.now() - 3_600_000).toISOString(),
        needsHardReview: false,
        consecutiveClean: 1,
        updatedAtIso: new Date().toISOString(),
      },
    ],
    recitationSessions: [
      {
        id: 'rec1',
        surahNumber: 1,
        startAyah: 1,
        endAyah: 7,
        matchRatio: 0.94,
        wordsToReviewCount: 1,
        promptedCount: 0,
        durationSec: 120,
        transcriptPreview: 'الحمد لله رب العالمين',
        matchedCount: 28,
        totalWords: 29,
        mastered: true,
        createdAtIso: new Date().toISOString(),
      },
    ],
    difficultWords: [
      {
        id: 'dw1',
        surahNumber: 2,
        ayahNumber: 3,
        wordIndex: 2,
        wordText: 'يُنفِقُونَ',
        errorCount: 2,
        sessionCount: 1,
        lastErrorType: 'substitution' as const,
        resolved: false,
        updatedAtIso: new Date().toISOString(),
      },
    ],
    dailyActivity: {
      [new Date().toISOString().slice(0, 10)]: 7,
    },
    listeningSeconds: 300,
    achievements: [],
    errorLogs: [],
    promptedWords: [],
    syncedIds: { sessions: [], revisions: [], recitationSessions: [], difficultWords: [] },
    lastSyncedAtIso: null,
    plan: { dailyAyahGoal: 5, daysPerWeek: 5, targetAyahs: 100, startDateIso: new Date().toISOString().slice(0, 10) },
  };

  const fullQuranBundle = dhikrQuranBundle as unknown as QuranBundle;
  const masteryMap = buildQuranMasteryMap(intelStore, undefined, fullQuranBundle);
  assert.equal(masteryMap.totalSurahs, 114);
  assert.equal(masteryMap.totalJuz, 30);
  assert.equal(masteryMap.surahs[0].state, 'self_tracked_strong');
  assert.equal(masteryMap.surahs[1].state, 'needs_review');
  assert.ok(masteryMap.disclaimerAr.includes('ليست شهادة إتقان'));

  const fp = buildMemorizationFingerprint(intelStore, undefined, fullQuranBundle);
  assert.equal(fp.hasEnoughData, true);
  assert.equal(fp.avgRecitationAccuracyPct, 94);
  assert.ok(fp.strongSurahs.some((s) => s.surahNumber === 1));
  assert.ok(fp.focusSurahs.some((s) => s.surahNumber === 2));

  const calmRescue = buildHifzRescuePlan({ overdueCount: 0, hardReviewCount: 0, availableDailyMinutes: 15 });
  assert.equal(calmRescue.severity, 'calm');
  assert.equal(calmRescue.estimatedDaysToCatchUp, 0);

  const gentleRescue = buildHifzRescuePlan({ overdueCount: 12, hardReviewCount: 4, availableDailyMinutes: 10 });
  assert.equal(gentleRescue.severity, 'gentle_restart');
  assert.ok(gentleRescue.pauseNewMemorizationDays >= 1);
  assert.ok(gentleRescue.schedule.length >= 2);
  const scheduledHard = gentleRescue.schedule.reduce((s, d) => s + d.hardReviews, 0);
  assert.equal(scheduledHard, 4);

  // All 4 verbatim Tanzil quiz modes produce valid questions with exact bundle text
  for (const mode of ['ayah_start', 'ayah_middle', 'ayah_transition', 'mutashabihat'] as const) {
    const qs = buildQuranQuizQuestions({ bundle: fullQuranBundle, mode, limit: 3, seed: 42 });
    assert.ok(qs.length >= 1, `Expected quiz questions for mode=${mode}`);
    for (const q of qs) {
      assert.ok(q.options.some((o) => o.id === q.correctOptionId));
      assert.ok(q.surahNumber >= 1 && q.surahNumber <= 114);
    }
  }

  // Data Freedom: SHA-256 export using REAL runtime keys, cross-user scope isolation, tampered checksum rejection
  assert.equal(BACKUP_ALLOWED_KEY_PREFIXES.includes('hifz_dhikr_journey_v1:'), true);
  assert.equal(BACKUP_EXACT_KEYS.includes('hifz-guest-store-v1'), true);
  assert.equal(isAllowedBackupKey('hifz_dhikr_journey_v1:guest'), true);
  assert.equal(isAllowedBackupKey('hifz_dhikr_progress_v1:guest'), false, 'Old mismatched prefix must be rejected');
  assert.equal(isAllowedBackupKey('hifz-guest-store-v1'), true);
  assert.equal(isAllowedBackupKey('hifz_guest_store_v1'), false, 'Old mismatched underscore exact key must be rejected');
  assert.equal(isAllowedBackupKey('__proto__'), false);
  assert.equal(isAllowedBackupKey('constructor'), false);
  assert.equal(isAllowedBackupKey('evil_external_key'), false);

  // Cross-user isolation on export & preview
  assert.equal(isKeyOwnedByScope('hifz_rewards_v1:uid-a', 'uid-a'), true);
  assert.equal(isKeyOwnedByScope('hifz_rewards_v1:uid-b', 'uid-a'), false);
  assert.equal(isKeyOwnedByScope('hifz_rewards_v1:uid-b', null), false);

  const backup = await buildBackupPayloadFromEntries(
    {
      'hifz_dhikr_journey_v1:guest': '{"version":1}',
      'hifz_rewards_v1:other-user': '{"motivationalPoints":999}',
      'ignored_secret_key': 'nope',
    },
    'guest',
    null,
  );
  assert.equal(backup.entryCount, 1, 'Foreign user keys must be excluded from backup export');
  assert.match(backup.sha256, /^[a-f0-9]{64}$/);
  const validParsed = await verifyAndParseBackupJson(JSON.stringify(backup));
  assert.equal(validParsed.ok, true);
  assert.equal(validParsed.checksumVerified, true);

  const tampered = { ...backup, data: { 'hifz_dhikr_journey_v1:guest': '{"version":999}' } };
  const tamperedRes = await verifyAndParseBackupJson(JSON.stringify(tampered));
  assert.equal(tamperedRes.ok, false);
  assert.equal(tamperedRes.checksumVerified, false);

  const diff = previewBackupDiff(backup, ['hifz-guest-store-v1'], null);
  assert.equal(diff.incomingKeysCount, 1);
  assert.equal(diff.newKeysCount, 1);
  assert.equal(diff.overlappingKeysCount, 0);
  assert.equal(diff.skippedForeignKeysCount, 0);

  const mixedBackup = await buildBackupPayloadFromEntries(
    {
      'hifz_dhikr_journey_v1:uid-a': '{"version":1}',
      'hifz_dhikr_journey_v1:uid-b': '{"version":2}',
    },
    'mixed',
  );
  const diffForA = previewBackupDiff(mixedBackup, [], 'uid-a');
  assert.equal(diffForA.incomingKeysCount, 1);
  assert.equal(diffForA.skippedForeignKeysCount, 1, 'Foreign user key must be counted as skipped in preview');

  // Sign-out local cleanup removes ONLY target user keys, NEVER guest or other user keys
  const prevWinCleanup = (globalThis as { window?: unknown }).window;
  const cleanupMem = makeMemStorage();
  cleanupMem.setItem('hifz_dhikr_journey_v1:uid-a', '{"a":1}');
  cleanupMem.setItem('hifz_rewards_v1:uid-a', '{"pts":10}');
  cleanupMem.setItem('hifz_cloud_prompted_words_v1_uid-a', '{}');
  cleanupMem.setItem('hifz_dhikr_journey_v1:uid-b', '{"b":2}');
  cleanupMem.setItem('hifz_dhikr_journey_v1:guest', '{"g":3}');
  cleanupMem.setItem('hifz-guest-store-v1', '{"sessions":[]}');
  (globalThis as { window?: unknown }).window = { localStorage: cleanupMem };
  try {
    const guestAttempt = clearUserLocalData('guest');
    assert.equal(guestAttempt.removedKeys.length, 0, 'clearUserLocalData must never wipe guest scope');
    const cleared = clearUserLocalData('uid-a');
    assert.equal(cleared.removedKeys.length, 3);
    assert.equal(cleanupMem.getItem('hifz_dhikr_journey_v1:uid-a'), null);
    assert.equal(cleanupMem.getItem('hifz_rewards_v1:uid-a'), null);
    assert.equal(cleanupMem.getItem('hifz_cloud_prompted_words_v1_uid-a'), null);
    assert.ok(cleanupMem.getItem('hifz_dhikr_journey_v1:uid-b'));
    assert.ok(cleanupMem.getItem('hifz_dhikr_journey_v1:guest'));
    assert.ok(cleanupMem.getItem('hifz-guest-store-v1'));
  } finally {
    (globalThis as { window?: unknown }).window = prevWinCleanup;
  }

  // PBKDF2 random-salted parent PIN hash, legacy compatibility & 6-digit support
  const pinHashA = await hashParentPin('246810');
  const pinHashB = await hashParentPin('246810');
  assert.match(pinHashA, /^pbkdf2\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.notEqual(pinHashA, pinHashB, 'Salted PBKDF2 hashes must differ for the same PIN');
  assert.equal(isLegacyParentPinHash(pinHashA), false);
  assert.equal(await verifyParentPin('246810', pinHashA), true);
  assert.equal(await verifyParentPin('246811', pinHashA), false);
  const legacyDigestBuf = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode('hifz-parent-pin:1234'),
  );
  const legacyHex = Array.from(new Uint8Array(legacyDigestBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  assert.equal(isLegacyParentPinHash(legacyHex), true);
  assert.equal(await verifyParentPin('1234', legacyHex), true);
  assert.equal(await verifyParentPin('9999', legacyHex), false);

  // Adhkar editorial separation & scholarly transparency assertions
  const tasbih99 = resolvedAllDhikr.find((x) => x.id === 'dh-v-tasbih-99-full')!;
  assert.equal(tasbih99.textAr.includes('ثلاثًا وثلاثين'), false, 'Counting instructions must be separated from dhikr text');
  const foodBefore = resolvedAllDhikr.find((x) => x.id === 'dh-v-food-before')!;
  assert.equal(foodBefore.textAr.includes('فإن نسي'), false, 'Editorial note must be separated from primary dhikr text');
  const kursisalah = resolvedAllDhikr.find((x) => x.id === 'dh-v-ayat-kursi-salah')!;
  assert.ok(kursisalah.verification?.textIntegrityNoteAr?.includes('ابن الجوزي'), 'Scholarly disagreement must be disclosed transparently');
  const dhM3 = resolvedAllDhikr.find((x) => x.id === 'dh-m3')!;
  assert.ok(dhM3.titleAr.includes('صلاة الصبح'), 'dh-m3 must clarify its narrated time after Fajr prayer');

  // Accessibility prefs normalization & scoped notification keys
  const normA11y = normalizeAccessibilityPrefs({ fontScale: 'xlarge', highContrast: true, elderFriendlyMode: true });
  assert.equal(normA11y.fontScale, 'xlarge');
  assert.equal(normA11y.highContrast, true);
  assert.equal(normA11y.elderFriendlyMode, true);
  assert.equal(normA11y.calmFocusMode, false);
  assert.notEqual(getScopedNotifiedDateKey('uid-a'), getScopedNotifiedDateKey('uid-b'));

  // CSPRNG invite codes preserve exact length & alphabet with high uniqueness
  const inviteSet = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const code = generateInviteCode('seed-ignored');
    assert.equal(code.length, STUDY_GROUP_LIMITS.inviteCodeLen);
    assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/);
    inviteSet.add(code);
  }
  assert.equal(inviteSet.size, 40);

  // /api/assistant hardening: nosniff, X-RateLimit-Scope disclosure, min-length validation & 12 req/min IP limit
  resetAssistantServerStateForTests();
  const shortRes = await handleAssistantRequest(
    { method: 'POST', body: { prompt: 'أ' }, clientIp: 'test-ip-short' },
    { createReply: async () => 'رد تجريبي' },
  );
  assert.equal(shortRes.status, 400);
  assert.equal(shortRes.headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(shortRes.headers['X-RateLimit-Scope'], 'process-memory-only');

  let lastStatus = 0;
  let lastCode: unknown = null;
  for (let i = 1; i <= 13; i++) {
    const res = await handleAssistantRequest(
      { method: 'POST', body: { prompt: 'كيف أنظم مراجعة جزء عم؟' }, clientIp: 'rate-limit-ip' },
      { createReply: async () => 'خطة هادئة' },
    );
    lastStatus = res.status;
    lastCode = res.body.code;
    if (i <= 12) assert.equal(res.status, 200);
  }
  assert.equal(lastStatus, 429);
  assert.equal(lastCode, 'client_rate_limited');
  resetAssistantServerStateForTests();

  // /api/ask-religion rate-limit scope disclosure & per-minute limit (10 req/min)
  resetAskServerStateForTests();
  let askLastStatus = 0;
  let askLastScope: string | undefined;
  for (let i = 1; i <= 11; i++) {
    const res = await handleAskReligionRequest(
      { method: 'POST', body: { question: `ما حكم سؤال اختبار رقم ${i}؟` }, clientIp: 'ask-rl-ip' },
      {
        isConfigured: () => true,
        createInteraction: async () => ({
          output_text: JSON.stringify({
            confidence: 'insufficient',
            shortAnswer: 'يحتاج إلى دليل موثق.',
            simpleExplanation: 'اختبار محلي.',
            fiqhNote: '',
            quranRefs: [],
            hadithEvidence: [],
            scholarViews: [],
            sources: [],
            youtubeUrls: [],
          }),
        }),
      },
    );
    askLastStatus = res.status;
    askLastScope = res.headers['X-RateLimit-Scope'];
  }
  assert.equal(askLastStatus, 429);
  assert.equal(askLastScope, 'process-memory-only');
  resetAskServerStateForTests();

  // --- SECURITY REMEDIATION SUITE (HIGH + MEDIUM verification) ---

  // 1. Self-approval ban & zero synthetic authorUid rewrite
  const govSelfApprove = validateContentReviewDecision({
    reviewerUid: 'reviewer-1',
    authorUid: 'reviewer-1',
    status: 'approved',
    reviewedByAi: false,
  });
  assert.equal(govSelfApprove.ok, false, 'Self-approval must be blocked');
  const govAiApprove = validateContentReviewDecision({
    reviewerUid: 'reviewer-1',
    authorUid: 'editorial_catalog_source',
    status: 'approved',
    reviewedByAi: true,
  });
  assert.equal(govAiApprove.ok, false, 'AI approval must be blocked');
  const missingAuthor = validateContentReviewDecision({
    reviewerUid: 'reviewer-1',
    authorUid: '   ',
    status: 'approved',
    reviewedByAi: false,
  });
  assert.equal(missingAuthor.ok, false, 'Missing authorUid must fail closed');
  const validPeerReview = validateContentReviewDecision({
    reviewerUid: 'reviewer-1',
    authorUid: 'author-2',
    status: 'approved',
    reviewedByAi: false,
  });
  assert.equal(validPeerReview.ok, true);

  const govSrc = fs.readFileSync(path.resolve('src/lib/content-governance.ts'), 'utf8');
  assert.equal(
    govSrc.includes("safeAuthor === params.reviewerUid ? 'editorial_catalog_source'"),
    false,
    'content-governance.ts must never rewrite a matching reviewer UID to a synthetic author',
  );
  assert.ok(govSrc.includes('writeBatch(db)'), 'content review + audit + history must commit atomically');

  // 2. Client IP trust & X-Forwarded-For spoofing resistance
  assert.equal(parseTrustProxyHops(undefined), 0);
  assert.equal(parseTrustProxyHops('0'), 0);
  assert.equal(parseTrustProxyHops('false'), 0);
  assert.equal(parseTrustProxyHops('1'), 1);
  assert.equal(parseTrustProxyHops('2'), 2);
  assert.equal(parseTrustProxyHops('999'), 0);

  const untrustedSocket = resolveTrustedClientIp({
    forwardedForHeader: '1.2.3.4, 5.6.7.8',
    remoteAddress: '10.0.0.9',
    trustProxyHops: 0,
  });
  assert.equal(untrustedSocket.ip, '10.0.0.9');
  assert.equal(untrustedSocket.trustMode, 'socket-only');

  const spoofedLeftHop = resolveTrustedClientIp({
    forwardedForHeader: '9.9.9.9, 203.0.113.42',
    remoteAddress: '10.0.0.9',
    trustProxyHops: 1,
  });
  assert.equal(spoofedLeftHop.ip, '203.0.113.42', 'Must ignore client-prepended spoofed IP on the left');
  assert.equal(spoofedLeftHop.trustMode, 'proxy-hops');

  const twoHops = resolveTrustedClientIp({
    forwardedForHeader: '8.8.8.8, 198.51.100.7, 172.16.0.1',
    remoteAddress: '10.0.0.9',
    trustProxyHops: 2,
  });
  assert.equal(twoHops.ip, '198.51.100.7');

  const malformedHeader = resolveTrustedClientIp({
    forwardedForHeader: 'not-an-ip;drop, <script>',
    remoteAddress: '10.0.0.9',
    trustProxyHops: 1,
  });
  assert.equal(malformedHeader.ip, '10.0.0.9');

  // 3. Persistent parent PIN lockout across simulated page reload (excluded from backups)
  assert.equal(
    BACKUP_ALLOWED_KEY_PREFIXES.some((p) => p.includes('pin-lockout')),
    false,
    'PIN lockout state must never be exportable/resettable via backup restore',
  );
  const prevGlobalLS = (globalThis as { localStorage?: unknown }).localStorage;
  const prevSecWindow = (globalThis as { window?: { localStorage?: unknown } }).window;
  const secMemLS = makeMemStorage();
  (globalThis as { localStorage?: unknown }).localStorage = secMemLS;
  (globalThis as { window?: { localStorage?: unknown } }).window = {
    ...(prevSecWindow ?? {}),
    localStorage: secMemLS,
  };
  try {
    const lockoutUid = 'pin-test-user';
    clearPinLockoutState(lockoutUid);
    const t0 = 1_700_000_000_000;
    for (let i = 1; i <= MAX_PIN_ATTEMPTS - 1; i++) {
      const r = recordPinFailure(lockoutUid, t0);
      assert.equal(r.justLocked, false);
      assert.equal(r.state.failedAttempts, i);
    }
    const locked = recordPinFailure(lockoutUid, t0);
    assert.equal(locked.justLocked, true);
    assert.equal(locked.lockDurationSeconds, 60);
    // Simulate reload: read remaining seconds purely from storage
    assert.equal(getPinLockoutRemainingSeconds(lockoutUid, t0 + 10_000), 50);
    // After first lock expires, repeated failures escalate to 300s
    for (let i = 1; i <= MAX_PIN_ATTEMPTS - 1; i++) {
      recordPinFailure(lockoutUid, t0 + 61_000);
    }
    const locked2 = recordPinFailure(lockoutUid, t0 + 61_000);
    assert.equal(locked2.justLocked, true);
    assert.equal(locked2.lockDurationSeconds, 300);
    clearPinLockoutState(lockoutUid);
    assert.equal(getPinLockoutRemainingSeconds(lockoutUid, t0 + 61_000), 0);

    // 4. Shared-device isolation for study groups, ask history, and mushaf progress
    setActiveLocalScope('user-alpha');
    assert.equal(getActiveLocalScope(), 'user-alpha');
    assert.equal(getScopedStorageKey('hifz_study_groups_v1'), 'hifz_study_groups_v1:user-alpha');
    assert.equal(getScopedStorageKey('hifz-ask-religion-history-v1'), 'hifz-ask-religion-history-v1:user-alpha');
    assert.equal(getScopedStorageKey('hifz-mushaf-progress-v1'), 'hifz-mushaf-progress-v1:user-alpha');
    setActiveLocalScope('user-beta');
    assert.notEqual(
      getScopedStorageKey('hifz_study_groups_v1'),
      getScopedStorageKey('hifz_study_groups_v1', 'user-alpha'),
    );
    assert.equal(getScopedStorageKey('hifz-mushaf-progress-v1', 'guest'), 'hifz-mushaf-progress-v1');
    assert.equal(isKeyOwnedByScope('hifz_study_groups_v1:user-alpha', 'user-beta'), false);
    assert.equal(isKeyOwnedByScope('hifz-ask-religion-history-v1:user-alpha', 'user-alpha'), true);
    secMemLS.setItem('hifz_study_groups_v1:user-alpha', '{"groups":[]}');
    secMemLS.setItem('hifz-ask-religion-history-v1:user-alpha', '[]');
    secMemLS.setItem('hifz-mushaf-progress-v1:user-alpha', '{}');
    secMemLS.setItem('hifz_study_groups_v1:user-beta', '{"groups":[{"id":"b"}]}');
    const clearedAlpha = clearUserLocalData('user-alpha');
    assert.ok(clearedAlpha.removedKeys.includes('hifz_study_groups_v1:user-alpha'));
    assert.ok(clearedAlpha.removedKeys.includes('hifz-ask-religion-history-v1:user-alpha'));
    assert.ok(clearedAlpha.removedKeys.includes('hifz-mushaf-progress-v1:user-alpha'));
    assert.ok(secMemLS.getItem('hifz_study_groups_v1:user-beta'), 'User B data must stay intact');
    setActiveLocalScope(null);
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = prevGlobalLS;
    if (prevSecWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevSecWindow;
    }
  }

  // 5. lookupPrivateGroupByIdAndCode never reads public inviteCode on cloud groups
  const cloudLookup = await lookupPrivateGroupByIdAndCode({
    user: { uid: 'u1', emailVerified: true } as any,
    groupId: 'grp-cloud-1',
    inviteCode: 'ABCD1234',
  });
  assert.equal(cloudLookup.ok, false);
  assert.equal(cloudLookup.requiresDirectCloudJoin, true);

  // 6. RBAC custom claim priority & emailVerified enforcement
  assert.equal(
    isTrustedOwnerIdentity({ email: 'other@example.com', emailVerified: true, hasAdminClaim: true }),
    true,
  );
  assert.equal(
    isTrustedOwnerIdentity({ email: 'other@example.com', emailVerified: false, hasAdminClaim: true }),
    false,
  );
  assert.equal(
    isTrustedOwnerIdentity({ email: 'student@example.com', emailVerified: true, hasAdminClaim: false }),
    false,
  );

  // 7. Static security contract checks on firestore.rules & study-groups.ts
  const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.ok(
    rulesSrc.includes("incoming().status != 'approved' || incoming().authorUid != request.auth.uid"),
    'firestore.rules must block self-approval on content_reviews',
  );
  assert.ok(
    rulesSrc.includes('existsAfter(/databases/$(database)/documents/content_reviews_audit/$(itemId))'),
    'firestore.rules must enforce companion audit record on content_reviews',
  );
  assert.ok(
    rulesSrc.includes('getAfter(/databases/$(database)/documents/study_groups/$(groupId)/join_proofs/$(memberUid)).data.createdAt == request.time'),
    'firestore.rules must reject stale join_proofs reuse',
  );
  assert.ok(
    rulesSrc.includes('allow create: if isAdmin() && isValidId(achievementId)'),
    'firestore.rules must block client-forged cloud achievements',
  );
  assert.ok(
    rulesSrc.includes('incoming().progressCount <= existing().progressCount + 1'),
    'firestore.rules must bound challenge progress step increments',
  );
  assert.ok(
    rulesSrc.includes("affectedKeys().hasOnly(['nameAr', 'descriptionAr', 'rulesAr', 'visibility', 'maxMembers', 'active', 'updatedAt'])"),
    'teacher settings update must not allow direct memberCount tampering',
  );

  // 8. Thrown Firestore errors omit PII (no raw JSON.stringify(errInfo))
  const fsErrSrc = fs.readFileSync(path.resolve('src/lib/firestore-errors.ts'), 'utf8');
  assert.ok(
    !fsErrSrc.includes('throw new Error(JSON.stringify(errInfo))'),
    'handleFirestoreError must not throw raw errInfo JSON containing userId/email',
  );

  // 9. Serverless Vercel handlers share safe client-ip resolver & 64KB body cap
  const askApiSrc = fs.readFileSync(path.resolve('api/ask-religion.ts'), 'utf8');
  const astApiSrc = fs.readFileSync(path.resolve('api/assistant.ts'), 'utf8');
  assert.ok(askApiSrc.includes('resolveTrustedClientIp'), 'api/ask-religion.ts must use resolveTrustedClientIp');
  assert.ok(askApiSrc.includes('maxBytes = 64 * 1024'), 'api/ask-religion.ts must cap JSON body size');
  assert.ok(astApiSrc.includes('resolveTrustedClientIp'), 'api/assistant.ts must use resolveTrustedClientIp');

  // 10. Teacher UI exposes invite code rotation & full 136-item human review register exists
  const challengesSrc = fs.readFileSync(path.resolve('src/pages/ChallengesPage.tsx'), 'utf8');
  assert.ok(
    challengesSrc.includes('rotateGroupInviteCode'),
    'ChallengesPage must wire rotateGroupInviteCode for private group teachers',
  );
  const reg136 = fs.readFileSync(path.resolve('docs/HUMAN_REVIEW_REGISTER_136.md'), 'utf8');
  const pendingRows = (reg136.match(/\| `pending_review` \|/g) ?? []).length;
  assert.equal(pendingRows, 136, 'HUMAN_REVIEW_REGISTER_136.md must list all 136 pending_review items');

  console.log('✓ All HIFZ integrated platform tests (Stages 1–23 + Security Remediation & Launch Readiness Suite) passed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
