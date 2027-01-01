/**
 * Firestore Security Rules Emulator Test Suite — HIFZ by AMIR
 *
 * NOTE: Requires Java (JRE/JDK 17+ or 21+) and `@firebase/rules-unit-testing` installed locally.
 * Run locally with:
 *   npm install --save-dev @firebase/rules-unit-testing
 *   firebase emulators:exec --only firestore "npx tsx tests/firestore.rules.test.ts"
 *
 * This file is prepared for real Emulator execution once Java is available.
 * Do NOT claim these tests passed unless executed through `firebase emulators:exec`.
 */

// @ts-nocheck — intentionally excluded from app tsc build until `@firebase/rules-unit-testing` is installed locally
import fs from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'hifz-security-emulator-test';

async function main() {
  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });

  try {
    await testEnv.clearFirestore();

    const adminCtx = testEnv.authenticatedContext('owner-uid', {
      email: 'amirsaleh3174520@gmail.com',
      email_verified: true,
      admin: true,
    });
    const reviewerCtx = testEnv.authenticatedContext('reviewer-uid', {
      email: 'reviewer@example.com',
      email_verified: true,
    });
    const teacherCtx = testEnv.authenticatedContext('teacher-uid', {
      email: 'teacher@example.com',
      email_verified: true,
    });
    const studentACtx = testEnv.authenticatedContext('student-a', {
      email: 'studenta@example.com',
      email_verified: true,
    });
    const studentBCtx = testEnv.authenticatedContext('student-b', {
      email: 'studentb@example.com',
      email_verified: true,
    });
    const anonCtx = testEnv.unauthenticatedContext();

    // Seed staff roles as admin
    await assertSucceeds(
      setDoc(doc(adminCtx.firestore(), 'staff_roles', 'reviewer-uid'), {
        uid: 'reviewer-uid',
        role: 'scholar_reviewer',
        assignedByUid: 'owner-uid',
        active: true,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      setDoc(doc(adminCtx.firestore(), 'staff_roles', 'teacher-uid'), {
        uid: 'teacher-uid',
        role: 'teacher',
        assignedByUid: 'owner-uid',
        active: true,
        updatedAt: serverTimestamp(),
      }),
    );

    // 1. Self-approval blocked on content_reviews
    const selfBatch = writeBatch(reviewerCtx.firestore());
    selfBatch.set(doc(reviewerCtx.firestore(), 'content_reviews', 'item-self'), {
      itemId: 'item-self',
      category: 'adhkar',
      status: 'approved',
      sourceRef: 'Sahih Muslim #1234',
      authorUid: 'reviewer-uid',
      reviewedByAi: false,
      updatedAt: serverTimestamp(),
    });
    selfBatch.set(doc(reviewerCtx.firestore(), 'content_reviews_audit', 'item-self'), {
      itemId: 'item-self',
      category: 'adhkar',
      status: 'approved',
      sourceRef: 'Sahih Muslim #1234',
      reviewedByUid: 'reviewer-uid',
      reviewedByAi: false,
      updatedAt: serverTimestamp(),
    });
    await assertFails(selfBatch.commit());

    // 2. Writing content_reviews WITHOUT companion content_reviews_audit fails
    await assertFails(
      setDoc(doc(reviewerCtx.firestore(), 'content_reviews', 'item-no-audit'), {
        itemId: 'item-no-audit',
        category: 'adhkar',
        status: 'approved',
        sourceRef: 'Sahih Bukhari #1',
        authorUid: 'editorial_catalog_source',
        reviewedByAi: false,
        updatedAt: serverTimestamp(),
      }),
    );

    // 3. Valid atomic review + audit + history succeeds
    const validReviewBatch = writeBatch(reviewerCtx.firestore());
    validReviewBatch.set(doc(reviewerCtx.firestore(), 'content_reviews', 'item-ok'), {
      itemId: 'item-ok',
      category: 'adhkar',
      status: 'approved',
      sourceRef: 'Sahih Bukhari #1',
      authorUid: 'editorial_catalog_source',
      reviewedByAi: false,
      updatedAt: serverTimestamp(),
    });
    validReviewBatch.set(doc(reviewerCtx.firestore(), 'content_reviews_audit', 'item-ok'), {
      itemId: 'item-ok',
      category: 'adhkar',
      status: 'approved',
      sourceRef: 'Sahih Bukhari #1',
      reviewedByUid: 'reviewer-uid',
      reviewedByAi: false,
      updatedAt: serverTimestamp(),
    });
    validReviewBatch.set(doc(reviewerCtx.firestore(), 'content_review_history', 'hist-ok-1'), {
      itemId: 'item-ok',
      fromStage: 'sharia_review',
      toStage: 'approved',
      actorUid: 'reviewer-uid',
      authorUid: 'editorial_catalog_source',
      sourceRef: 'Sahih Bukhari #1',
      reviewedByAi: false,
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(validReviewBatch.commit());

    // 4. Unauthenticated read of private audit doc denied
    await assertFails(getDoc(doc(anonCtx.firestore(), 'content_reviews_audit', 'item-ok')));

    // 5. Private study group creation + invite code isolation + maxMembers=2
    const createGroupBatch = writeBatch(teacherCtx.firestore());
    createGroupBatch.set(doc(teacherCtx.firestore(), 'study_groups', 'grp-priv'), {
      nameAr: 'حلقة اختبار خاصة',
      descriptionAr: 'وصف حلقة اختبار خاصة للأمان',
      rulesAr: 'قواعد الاحترام',
      teacherUid: 'teacher-uid',
      teacherDisplayName: 'معلم',
      visibility: 'private_invite',
      maxMembers: 2,
      memberCount: 1,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    createGroupBatch.set(doc(teacherCtx.firestore(), 'study_groups', 'grp-priv', 'private', 'access'), {
      teacherUid: 'teacher-uid',
      inviteCode: 'CODE1111',
      updatedAt: serverTimestamp(),
    });
    createGroupBatch.set(doc(teacherCtx.firestore(), 'study_groups', 'grp-priv', 'members', 'teacher-uid'), {
      groupId: 'grp-priv',
      memberUid: 'teacher-uid',
      displayName: 'معلم',
      role: 'teacher',
      joinedAt: serverTimestamp(),
    });
    await assertSucceeds(createGroupBatch.commit());

    // Student cannot read private/access
    await assertFails(getDoc(doc(studentACtx.firestore(), 'study_groups', 'grp-priv', 'private', 'access')));

    // Teacher cannot arbitrarily overwrite memberCount
    await assertFails(
      updateDoc(doc(teacherCtx.firestore(), 'study_groups', 'grp-priv'), {
        memberCount: 2,
        updatedAt: serverTimestamp(),
      }),
    );

    // Student A joins atomically with valid current code (memberCount 1 -> 2)
    const joinABatch = writeBatch(studentACtx.firestore());
    joinABatch.set(doc(studentACtx.firestore(), 'study_groups', 'grp-priv', 'join_proofs', 'student-a'), {
      groupId: 'grp-priv',
      memberUid: 'student-a',
      inviteCode: 'CODE1111',
      createdAt: serverTimestamp(),
    });
    joinABatch.set(doc(studentACtx.firestore(), 'study_groups', 'grp-priv', 'members', 'student-a'), {
      groupId: 'grp-priv',
      memberUid: 'student-a',
      displayName: 'طالب أ',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    joinABatch.update(doc(studentACtx.firestore(), 'study_groups', 'grp-priv'), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(joinABatch.commit());

    // Student B cannot exceed maxMembers (already 2/2)
    const joinBBatch = writeBatch(studentBCtx.firestore());
    joinBBatch.set(doc(studentBCtx.firestore(), 'study_groups', 'grp-priv', 'join_proofs', 'student-b'), {
      groupId: 'grp-priv',
      memberUid: 'student-b',
      inviteCode: 'CODE1111',
      createdAt: serverTimestamp(),
    });
    joinBBatch.set(doc(studentBCtx.firestore(), 'study_groups', 'grp-priv', 'members', 'student-b'), {
      groupId: 'grp-priv',
      memberUid: 'student-b',
      displayName: 'طالب ب',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    joinBBatch.update(doc(studentBCtx.firestore(), 'study_groups', 'grp-priv'), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await assertFails(joinBBatch.commit());

    // Teacher rotates invite code; removes Student A atomically (memberCount 2 -> 1)
    await assertSucceeds(
      updateDoc(doc(teacherCtx.firestore(), 'study_groups', 'grp-priv', 'private', 'access'), {
        teacherUid: 'teacher-uid',
        inviteCode: 'CODE2222',
        updatedAt: serverTimestamp(),
      }),
    );
    const removeABatch = writeBatch(teacherCtx.firestore());
    removeABatch.delete(doc(teacherCtx.firestore(), 'study_groups', 'grp-priv', 'members', 'student-a'));
    removeABatch.delete(doc(teacherCtx.firestore(), 'study_groups', 'grp-priv', 'join_proofs', 'student-a'));
    removeABatch.update(doc(teacherCtx.firestore(), 'study_groups', 'grp-priv'), {
      memberCount: increment(-1),
      lastRemovedUid: 'student-a',
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(removeABatch.commit());

    // Student A cannot rejoin using OLD rotated code CODE1111
    const rejoinOldCode = writeBatch(studentACtx.firestore());
    rejoinOldCode.set(doc(studentACtx.firestore(), 'study_groups', 'grp-priv', 'join_proofs', 'student-a'), {
      groupId: 'grp-priv',
      memberUid: 'student-a',
      inviteCode: 'CODE1111',
      createdAt: serverTimestamp(),
    });
    rejoinOldCode.set(doc(studentACtx.firestore(), 'study_groups', 'grp-priv', 'members', 'student-a'), {
      groupId: 'grp-priv',
      memberUid: 'student-a',
      displayName: 'طالب أ',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    rejoinOldCode.update(doc(studentACtx.firestore(), 'study_groups', 'grp-priv'), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await assertFails(rejoinOldCode.commit());

    // 6. Client CANNOT mint self-awarded cloud achievement
    await assertFails(
      setDoc(doc(studentACtx.firestore(), 'achievements', 'fake-badge'), {
        ownerId: 'student-a',
        badgeKey: 'hafiz_all',
        titleAr: 'شارة مزورة',
        unlockedAt: serverTimestamp(),
      }),
    );

    // 7. Client CANNOT create challenge_participations with jumped progressCount = 365
    await assertFails(
      setDoc(doc(studentACtx.firestore(), 'challenge_participations', 'fake-ch'), {
        ownerId: 'student-a',
        challengeId: 'ramadan-30',
        progressCount: 365,
        clientUpdatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      }),
    );

    // 8. Student can query ONLY own collectionGroup('members') for cross-device deletion cleanup
    await assertSucceeds(
      getDocs(query(collectionGroup(studentACtx.firestore(), 'members'), where('memberUid', '==', 'student-a'))),
    );
    await assertFails(
      getDocs(query(collectionGroup(studentACtx.firestore(), 'members'), where('memberUid', '==', 'student-b'))),
    );

    console.log('✓ All Firestore Security Rules Emulator tests passed.');
  } finally {
    await testEnv.cleanup();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
