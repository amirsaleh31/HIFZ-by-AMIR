import {
  Cloud,
  Copy,
  Gift,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trophy,
  UserMinus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  CHALLENGE_KIND_LABELS_AR,
  PLATFORM_CHALLENGES,
  incrementChallengeProgress,
  leaveChallenge,
  loadLocalChallengeParticipations,
  saveLocalChallengeParticipations,
  type LocalChallengeParticipation,
} from '../lib/challenges-groups';
import {
  deleteChallengeParticipationFromCloud,
  syncChallengeParticipationsWithCloud,
} from '../lib/platform-sync';
import type { PlatformRole } from '../lib/rbac';
import {
  GIFT_BOX_POINTS_THRESHOLD,
  REWARD_GIFTS_CATALOG,
  claimDeterministicGift,
  getAvailableGiftBoxesCount,
  getGiftBoxChoices,
  getPointsToNextGiftBox,
  loadLocalRewardProfile,
  redeemGiftBoxChoice,
  saveLocalRewardProfile,
  updateGiftPreferences,
  type GiftInterest,
  type LocalRewardProfile,
} from '../lib/rewards-system';
import {
  TARGET_ROUTE_LABELS_AR,
  canCreateStudyGroup,
  createGroupAssignment,
  createStudyGroup,
  fetchGroupDetails,
  joinPrivateCloudGroupByIdAndCode,
  joinStudyGroup,
  leaveOrRemoveMember,
  listAccessibleStudyGroups,
  lookupPrivateGroupByIdAndCode,
  reviewAssignmentSubmission,
  rotateGroupInviteCode,
  submitAssignmentUpdate,
  type StudyGroupAssignmentRecord,
  type StudyGroupMemberRecord,
  type StudyGroupRecord,
  type StudyGroupSubmissionRecord,
  type StudyGroupTargetRoute,
  type StudyGroupVisibility,
} from '../lib/study-groups';
import type { AppRoute } from '../types/navigation';

interface ChallengesPageProps {
  onNavigate?: (route: AppRoute) => void;
}

export function ChallengesPage({ onNavigate }: ChallengesPageProps) {
  const { user, profile, isAdmin, staffRole } = useAuth();
  const userId = user?.uid ?? null;
  const displayName = profile?.displayName || user?.displayName || 'متعلم';

  const currentRole: PlatformRole = isAdmin
    ? 'super_admin'
    : staffRole ?? (profile?.role === 'parent' ? 'parent' : 'user');
  const canManageGroups = canCreateStudyGroup(currentRole);

  // Challenges & Rewards state
  const [participations, setParticipations] = useState<Record<string, LocalChallengeParticipation>>(() =>
    loadLocalChallengeParticipations(userId),
  );
  const [rewardProfile, setRewardProfile] = useState<LocalRewardProfile>(() =>
    loadLocalRewardProfile(userId),
  );
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Study Groups state
  const [groups, setGroups] = useState<StudyGroupRecord[]>([]);
  const [groupsNotice, setGroupsNotice] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [members, setMembers] = useState<StudyGroupMemberRecord[]>([]);
  const [assignments, setAssignments] = useState<StudyGroupAssignmentRecord[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, StudyGroupSubmissionRecord[]>>({});
  const [groupFeedback, setGroupFeedback] = useState<string | null>(null);
  const [rotatingInvite, setRotatingInvite] = useState(false);

  // Create group form
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupVis, setNewGroupVis] = useState<StudyGroupVisibility>('private_invite');
  const [newGroupMax, setNewGroupMax] = useState(20);

  // Join private group form
  const [lookupId, setLookupId] = useState('');
  const [lookupCode, setLookupCode] = useState('');

  // Create assignment form
  const [asgTitle, setAsgTitle] = useState('');
  const [asgBody, setAsgBody] = useState('');
  const [asgRoute, setAsgRoute] = useState<StudyGroupTargetRoute>('memorize');
  const [asgDue, setAsgDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });

  // Assignment submission note drafts & teacher feedback drafts
  const [subNotes, setSubNotes] = useState<Record<string, string>>({});
  const [teacherFeedbackDrafts, setTeacherFeedbackDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const local = loadLocalChallengeParticipations(userId);
    setParticipations(local);
    setRewardProfile(loadLocalRewardProfile(userId));
    if (user?.emailVerified) {
      void syncChallengeParticipationsWithCloud(user, local).then((res) => {
        setParticipations(res.data);
        setSyncNote(res.messageAr);
      });
    } else {
      setSyncNote(user ? 'محفوظ محليًا. وثّق بريدك لتفعيل المزامنة.' : 'محفوظ محليًا (وضع الزائر).');
    }
  }, [user, userId]);

  const reloadGroups = useCallback(async () => {
    const res = await listAccessibleStudyGroups(user, currentRole);
    setGroups(res.groups);
    setGroupsNotice(res.noticeAr ?? null);
  }, [user, currentRole]);

  useEffect(() => {
    void reloadGroups();
  }, [reloadGroups]);

  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? null;

  const loadSelectedGroup = useCallback(
    async (group: StudyGroupRecord | null) => {
      if (!group) {
        setMembers([]);
        setAssignments([]);
        setSubmissions({});
        return;
      }
      const details = await fetchGroupDetails({ user, group });
      setMembers(details.members);
      setAssignments(details.assignments);
      setSubmissions(details.submissions);
    },
    [user],
  );

  useEffect(() => {
    void loadSelectedGroup(activeGroup);
  }, [activeGroup, loadSelectedGroup]);

  const handleLogStep = (challengeId: string) => {
    const challenge = PLATFORM_CHALLENGES.find((c) => c.id === challengeId);
    if (!challenge) return;
    const next = incrementChallengeProgress(participations, challenge);
    setParticipations(next);
    saveLocalChallengeParticipations(next, userId);

    // Deterministic motivational points only (explicitly client-reported, never religious reward)
    const nextRewards: LocalRewardProfile = {
      ...rewardProfile,
      trustLevel: 'client_reported_not_tamper_proof',
      motivationalPoints: rewardProfile.motivationalPoints + 10,
      events: [
        {
          id: `ev_${Date.now()}`,
          type: 'points_earned' as const,
          labelAr: `خطوة في: ${challenge.titleAr}`,
          points: 10,
          createdAtIso: new Date().toISOString(),
        },
        ...rewardProfile.events,
      ].slice(0, 80),
    };
    setRewardProfile(nextRewards);
    saveLocalRewardProfile(nextRewards, userId);
    setFeedback(`تم تسجيل تقدمك في «${challenge.titleAr}».`);
  };

  const handleLeaveChallenge = (challengeId: string) => {
    const next = leaveChallenge(participations, challengeId);
    setParticipations(next);
    saveLocalChallengeParticipations(next, userId);
    if (user?.emailVerified) {
      void deleteChallengeParticipationFromCloud(user, challengeId);
    }
    setFeedback('تم الانسحاب من التحدي بهدوء. يمكنك العودة في أي وقت.');
  };

  const handleSyncChallenges = async () => {
    setSyncing(true);
    try {
      const res = await syncChallengeParticipationsWithCloud(user, participations);
      setParticipations(res.data);
      setSyncNote(res.messageAr);
    } finally {
      setSyncing(false);
    }
  };

  const handleClaimGift = (giftId: string) => {
    const res = claimDeterministicGift(rewardProfile, giftId);
    if (!res.ok) {
      setFeedback(res.errorAr ?? 'تعذر اختيار الهدية.');
      return;
    }
    setRewardProfile(res.profile);
    saveLocalRewardProfile(res.profile, userId);
    setFeedback('تم اختيار الهدية وحفظها في قسم «كنوزي».');
  };

  const handleRedeemBoxGift = (giftId: string) => {
    const res = redeemGiftBoxChoice(rewardProfile, giftId);
    if (!res.ok) {
      setRewardProfile(res.profile);
      saveLocalRewardProfile(res.profile, userId);
      setFeedback(res.errorAr ?? 'تعذر تسليم هدية الصندوق؛ لم يُخصم استحقاقك.');
      return;
    }
    setRewardProfile(res.profile);
    saveLocalRewardProfile(res.profile, userId);
    setFeedback(
      res.alreadyProcessed
        ? 'تم تسجيل هذه الهدية بالفعل في «كنوزي» دون خصم إضافي.'
        : 'تم تسليم الهدية إلى قسم «كنوزي» بنجاح وتحديث سجل الاستحقاق.',
    );
  };

  const handleUpdatePrefs = (prefs: { audience?: 'all' | 'kids'; preferredInterest?: GiftInterest | 'all' }) => {
    const next = updateGiftPreferences(rewardProfile, prefs);
    setRewardProfile(next);
    saveLocalRewardProfile(next, userId);
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setGroupFeedback(null);
    const res = await createStudyGroup({
      user,
      role: currentRole,
      displayName,
      nameAr: newGroupName,
      descriptionAr: newGroupDesc,
      visibility: newGroupVis,
      maxMembers: newGroupMax,
    });
    if (!res.ok || !res.group) {
      setGroupFeedback(res.errorAr ?? 'تعذر إنشاء المجموعة.');
      return;
    }
    setNewGroupName('');
    setNewGroupDesc('');
    setGroupFeedback(
      `تم إنشاء «${res.group.nameAr}» (${res.source === 'cloud' ? 'سحابيًا' : 'محليًا'}). رمز الدعوة: ${res.group.inviteCode}`,
    );
    await reloadGroups();
    setSelectedGroupId(res.group.id);
  };

  const handleJoinPrivateByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setGroupFeedback(null);
    const found = await lookupPrivateGroupByIdAndCode({
      user,
      groupId: lookupId,
      inviteCode: lookupCode,
    });
    if (!found.ok || !found.group) {
      if (user?.emailVerified) {
        const direct = await joinPrivateCloudGroupByIdAndCode({
          user,
          displayName,
          groupId: lookupId,
          inviteCode: lookupCode,
        });
        if (direct.ok && direct.group) {
          setLookupId('');
          setLookupCode('');
          setGroupFeedback(`تم التحقق عبر الخادم والانضمام بنجاح إلى «${direct.group.nameAr}».`);
          await reloadGroups();
          setSelectedGroupId(direct.group.id);
          return;
        }
        setGroupFeedback(direct.errorAr ?? found.errorAr ?? 'تعذر الانضمام للمجموعة الخاصة.');
        return;
      }
      setGroupFeedback(found.errorAr ?? 'تعذر العثور على المجموعة.');
      return;
    }
    const joined = await joinStudyGroup({
      user,
      displayName,
      group: found.group,
      inviteCode: lookupCode,
    });
    if (!joined.ok) {
      setGroupFeedback(joined.errorAr ?? 'تعذر الانضمام للمجموعة.');
      return;
    }
    setLookupId('');
    setLookupCode('');
    setGroupFeedback(`تم الانضمام بنجاح إلى «${found.group.nameAr}».`);
    await reloadGroups();
    setSelectedGroupId(found.group.id);
  };

  const handleJoinOpenGroup = async (group: StudyGroupRecord) => {
    setGroupFeedback(null);
    const joined = await joinStudyGroup({ user, displayName, group });
    if (!joined.ok) {
      setGroupFeedback(joined.errorAr ?? 'تعذر الانضمام.');
      return;
    }
    setGroupFeedback(`تم الانضمام إلى «${group.nameAr}».`);
    await reloadGroups();
    await loadSelectedGroup(group);
  };

  const handleRemoveMember = async (group: StudyGroupRecord, targetUid: string) => {
    const res = await leaveOrRemoveMember({ user, group, targetMemberUid: targetUid });
    if (!res.ok) {
      setGroupFeedback(res.errorAr ?? 'تعذر تحديث العضوية.');
      return;
    }
    setGroupFeedback(targetUid === user?.uid ? 'غادرت المجموعة بنجاح.' : 'تمت إزالة العضو من المجموعة.');
    await reloadGroups();
    await loadSelectedGroup(group);
  };

  const handleAddAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    const res = await createGroupAssignment({
      user,
      group: activeGroup,
      titleAr: asgTitle,
      instructionsAr: asgBody,
      targetRoute: asgRoute,
      dueDateIso: asgDue,
    });
    if (!res.ok) {
      setGroupFeedback(res.errorAr ?? 'تعذر إضافة الواجب.');
      return;
    }
    setAsgTitle('');
    setAsgBody('');
    setGroupFeedback('تم نشر الواجب لأعضاء المجموعة.');
    await loadSelectedGroup(activeGroup);
  };

  const handleSubmitAssignment = async (assignmentId: string) => {
    if (!activeGroup) return;
    const note = subNotes[assignmentId] ?? '';
    const res = await submitAssignmentUpdate({
      user,
      displayName,
      group: activeGroup,
      assignmentId,
      noteAr: note,
      status: 'submitted',
    });
    if (!res.ok) {
      setGroupFeedback(res.errorAr ?? 'تعذر تسليم الواجب.');
      return;
    }
    setGroupFeedback('تم تسجيل إتمامك للواجب وحفظ ملاحظتك.');
    await loadSelectedGroup(activeGroup);
  };

  const handleReviewSubmission = async (assignmentId: string, studentUid: string) => {
    if (!activeGroup) return;
    const draftKey = `${assignmentId}::${studentUid}`;
    const text = teacherFeedbackDrafts[draftKey] ?? '';
    const res = await reviewAssignmentSubmission({
      user,
      role: currentRole,
      group: activeGroup,
      assignmentId,
      studentUid,
      feedbackAr: text,
    });
    if (!res.ok) {
      setGroupFeedback(res.errorAr ?? 'تعذر حفظ ملاحظة المعلم.');
      return;
    }
    setGroupFeedback(
      res.source === 'cloud'
        ? 'تم حفظ ملاحظة المعلم على السحابة ووسم التسليم بالمراجع.'
        : 'تم حفظ ملاحظة المعلم محليًا ووسم التسليم بالمراجع.',
    );
    await loadSelectedGroup(activeGroup);
  };

  const handleCopyInvite = async (group: StudyGroupRecord) => {
    try {
      await navigator.clipboard.writeText(`معرّف المجموعة: ${group.id}\nرمز الدعوة: ${group.inviteCode}`);
      setGroupFeedback('تم نسخ معرّف المجموعة ورمز الدعوة.');
    } catch {
      setGroupFeedback(`المعرّف: ${group.id} · الرمز: ${group.inviteCode}`);
    }
  };

  const handleRotateInvite = async (group: StudyGroupRecord) => {
    setRotatingInvite(true);
    setGroupFeedback(null);
    try {
      const res = await rotateGroupInviteCode({ user, role: currentRole, group });
      if (!res.ok || !res.inviteCode) {
        setGroupFeedback(res.errorAr ?? 'تعذر تدوير رمز الدعوة حاليًا.');
        return;
      }
      setGroups((prev) =>
        prev.map((g) => (g.id === group.id ? { ...g, inviteCode: res.inviteCode! } : g)),
      );
      setGroupFeedback(`تم تدوير رمز الدعوة بنجاح إلى: ${res.inviteCode} — وأُبطلت صلاحية الرمز السابق.`);
    } finally {
      setRotatingInvite(false);
    }
  };

  const isMemberOfActive = Boolean(
    activeGroup &&
      ((user && activeGroup.teacherUid === user.uid) ||
        members.some((m) => m.memberUid === (user?.uid ?? 'guest'))),
  );
  const isTeacherOfActive = Boolean(activeGroup && (user?.uid ?? 'guest') === activeGroup.teacherUid);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6E1B] dark:text-[#F0D89C]">
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <span>التحديات الهادئة والهدايا المجانية ومجموعات الدراسة</span>
        </p>
        <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
          تحديات اختيارية ومجموعات تعلم خاصة
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          خطط قصيرة للحفظ والمراجعة والقراءة والأذكار والمقررات والمواسم، مع هدايا مجانية محددة مسبقًا دون عشوائية أو مقامرة، ومجموعات دراسة خاصة بإشراف المعلمين المعتمدين.
        </p>
      </header>

      {/* Honest Spark trust-boundary disclosure */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50/70 px-4 py-3 text-xs leading-6 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
        <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            إفصاح الموثوقية: النقاط التحفيزية والهدايا على الاستضافة المجانية (Firebase Spark) تُسجَّل من طرف العميل (client-reported) وليست غير قابلة للتلاعب. هي للتحفيز الشخصي فقط، ولا تُربط بالأجر أو الإيمان أو شهادات علمية رسمية.
          </p>
        </div>
        {user && (
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncChallenges()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-700/40 bg-white/70 px-3 text-[11px] font-medium cursor-pointer disabled:opacity-50 dark:bg-[#221E15]"
          >
            {syncing ? <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Cloud className="h-3 w-3" aria-hidden="true" />}
            <span>مزامنة التحديات</span>
          </button>
        )}
      </div>

      {syncNote && <p className="mt-2 text-[11px] text-[#52667D] dark:text-[#94A9C4]">{syncNote}</p>}
      {feedback && (
        <p role="status" className="mt-3 text-xs font-medium text-[#12694D] dark:text-[#5CC4A0]">
          {feedback}
        </p>
      )}

      {/* Challenges Grid */}
      <section className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {PLATFORM_CHALLENGES.map((ch) => {
          const p = participations[ch.id];
          const count = p?.progressCount ?? 0;
          const completed = count >= ch.targetCount;
          return (
            <article
              key={ch.id}
              className="flex flex-col justify-between rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]"
            >
              <div>
                <p className="text-[11px] font-medium text-[#9A6E1B] dark:text-[#F0D89C]">
                  {CHALLENGE_KIND_LABELS_AR[ch.kind]} · {ch.durationDays} يومًا
                </p>
                <h2 className="mt-1 font-editorial text-xl font-bold">{ch.titleAr}</h2>
                <p className="mt-2 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
                  {ch.descriptionAr}
                </p>
                <p className="mt-2 text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                  الهدف: {ch.goalLabelAr} — {ch.calmNoteAr}
                </p>
              </div>
              <div className="mt-4 border-t border-[#DCE3EE] pt-3 dark:border-[#1F3350]">
                <p className="text-xs tabular-nums">
                  تقدمك: <strong>{count}/{ch.targetCount}</strong>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={completed}
                    onClick={() => handleLogStep(ch.id)}
                    className="min-h-[36px] rounded-lg bg-[#12694D] px-3.5 text-xs font-medium text-white cursor-pointer disabled:opacity-50 dark:bg-[#1B7D5D]"
                  >
                    {completed ? 'اكتمل التحدي ✓' : p ? 'تسجيل خطوة' : 'المشاركة'}
                  </button>
                  {p && (
                    <button
                      type="button"
                      onClick={() => handleLeaveChallenge(ch.id)}
                      className="min-h-[36px] rounded-lg border border-[#C5D0E0] px-3 text-xs cursor-pointer dark:border-[#2B4469]"
                    >
                      انسحاب
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Deterministic Free Gifts, 100-point Gift Box & «كنوزي» Section */}
      {(() => {
        const availableBoxes = getAvailableGiftBoxesCount(rewardProfile);
        const pointsRemaining = getPointsToNextGiftBox(rewardProfile);
        const boxChoices = getGiftBoxChoices(rewardProfile);
        return (
          <section className="mt-10 space-y-6 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EE] pb-4 dark:border-[#1F3350]">
              <div>
                <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold">
                  <Gift className="h-5 w-5 text-[#9A6E1B] dark:text-[#F0D89C]" aria-hidden="true" />
                  <span>صناديق الهدايا المجانية (اختيار واضح بدون حظ)</span>
                </h2>
                <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
                  كل {GIFT_BOX_POINTS_THRESHOLD} نقطة تحفيزية تمنحك صندوق هدايا واحدًا (3 إلى 6 خيارات غير مكررة). لا يُخصم الصندوق إلا بعد تأكيد التسليم في «كنوزي».
                </p>
              </div>
              <div className="text-left text-xs tabular-nums text-[#52667D] dark:text-[#94A9C4]">
                <p>
                  نقاطك (client-reported): <strong>{rewardProfile.motivationalPoints}</strong>
                </p>
                <p>
                  صناديق متاحة: <strong>{availableBoxes}</strong> · للصندوق القادم: <strong>{pointsRemaining}</strong> نقطة
                </p>
              </div>
            </div>

            {/* Minimal-data optional preference controls */}
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#DCE3EE] bg-[#F0F4FA] px-4 py-3 text-xs dark:border-[#1F3350] dark:bg-[#0B1728]">
              <span className="font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">تفضيلات الترتيب (محلية اختيارية):</span>
              <select
                aria-label="فئة الهدايا"
                value={rewardProfile.preferences.audience}
                onChange={(e) => handleUpdatePrefs({ audience: e.target.value as 'all' | 'kids' })}
                className="h-8 rounded border border-[#C5D0E0] bg-white px-2 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
              >
                <option value="all">للكبار والجميع</option>
                <option value="kids">تناسب الأطفال أيضًا</option>
              </select>
              <select
                aria-label="مجال الاهتمام"
                value={rewardProfile.preferences.preferredInterest}
                onChange={(e) => handleUpdatePrefs({ preferredInterest: e.target.value as GiftInterest | 'all' })}
                className="h-8 rounded border border-[#C5D0E0] bg-white px-2 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
              >
                <option value="all">كل المجالات</option>
                <option value="reading">القراءة والكتب</option>
                <option value="planning">التخطيط والخطط</option>
                <option value="encouragement">التشجيع والهمّة</option>
                <option value="cards">البطاقات والخلفيات</option>
              </select>
              <span className="text-[11px] text-[#52667D] dark:text-[#94A9C4]">
                كتالوج رقمي محلي (local_digital_catalog) بدون مخزون فعلي أو حظ أو مقامرة.
              </span>
            </div>

            {/* Active 100-point Gift Box Picker */}
            <div className="rounded-xl border border-[#12694D]/30 bg-[#EAF1F8]/60 p-4 dark:border-[#5CC4A0]/30 dark:bg-[#172822]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0D523C] dark:text-[#B4E4D1]">
                  صندوق الهدايا لكل {GIFT_BOX_POINTS_THRESHOLD} نقطة (المتاح الآن: {availableBoxes})
                </h3>
                <span className="text-[11px] text-[#3E5168] dark:text-[#B8C7DB]">
                  المُسلَّم سابقًا: {rewardProfile.redeemedBoxesCount} صندوق
                </span>
              </div>
              {boxChoices.length === 0 ? (
                <p className="mt-2 text-xs text-[#3E5168] dark:text-[#B8C7DB]">
                  اكتملت جميع الهدايا الرقمية الحالية في «كنوزي». استحقاق الصناديق غير المستخدمة ({availableBoxes}) محفوظ ولن يُخصم حتى تُضاف مواد جديدة.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {boxChoices.map((choice) => (
                    <div
                      key={choice.id}
                      className="flex flex-col justify-between rounded-lg border border-[#C5D0E0] bg-white p-3.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      <div>
                        <p className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{choice.titleAr}</p>
                        <p className="mt-1 leading-5 text-[#52667D] dark:text-[#94A9C4]">{choice.descriptionAr}</p>
                      </div>
                      <button
                        type="button"
                        disabled={availableBoxes <= 0}
                        onClick={() => handleRedeemBoxGift(choice.id)}
                        className="mt-3 min-h-[34px] rounded-lg bg-[#12694D] px-3 text-xs font-medium text-white cursor-pointer disabled:opacity-45 dark:bg-[#1B7D5D]"
                      >
                        {availableBoxes > 0
                          ? 'تأكيد التسليم إلى «كنوزي»'
                          : `يتطلب ${GIFT_BOX_POINTS_THRESHOLD} نقطة لكل صندوق`}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* «كنوزي» Personal Treasures Shelf */}
            <div>
              <h3 className="text-base font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                كنوزي ({rewardProfile.treasures.length})
              </h3>
              {rewardProfile.treasures.length === 0 ? (
                <p className="mt-2 text-xs text-[#52667D] dark:text-[#94A9C4]">
                  لم تُضف هدايا إلى «كنوزي» بعد. عند اختيار هدية أو تأكيد صندوق ستُحفظ هنا للرجوع إليها في أي وقت.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {rewardProfile.treasures.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex flex-col justify-between rounded-lg border border-[#9A6E1B]/40 bg-[#FAF7F2] p-4 text-xs dark:border-[#E0BC6D]/30 dark:bg-[#1E1C17]"
                    >
                      <div>
                        <p className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{tr.titleAr}</p>
                        <p className="mt-1 text-[11px] text-[#52667D] dark:text-[#B8C7DB]">{tr.licenseNoteAr}</p>
                      </div>
                      <a
                        href={tr.previewRouteOrUrl}
                        className="mt-3 inline-flex min-h-[32px] w-fit items-center rounded-lg border border-[#12694D] px-3 text-[11px] font-medium text-[#12694D] dark:border-[#5CC4A0] dark:text-[#7FD6B8]"
                      >
                        فتح الهدية
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Direct milestone catalog */}
            <details className="rounded-lg border border-[#DCE3EE] p-4 dark:border-[#1F3350]">
              <summary className="cursor-pointer text-xs font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                عرض الكتالوج الكامل للهدايا المجانية ({REWARD_GIFTS_CATALOG.length})
              </summary>
              <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {REWARD_GIFTS_CATALOG.map((gift) => {
                  const claimed =
                    rewardProfile.claimedGiftIds.includes(gift.id) ||
                    rewardProfile.treasures.some((t) => t.giftId === gift.id);
                  const eligible = rewardProfile.motivationalPoints >= gift.requiredPoints;
                  return (
                    <div
                      key={gift.id}
                      className="flex flex-col justify-between rounded-lg border border-[#DCE3EE] bg-[#F0F4FA] p-4 dark:border-[#1F3350] dark:bg-[#0B1728]"
                    >
                      <div>
                        <h3 className="text-sm font-semibold">{gift.titleAr}</h3>
                        <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
                          {gift.descriptionAr}
                        </p>
                        <p className="mt-2 text-[11px] text-[#9A6E1B] dark:text-[#F0D89C]">
                          المعيار: {gift.requiredMilestoneLabelAr} ({gift.requiredPoints} نقطة)
                        </p>
                      </div>
                      <div className="mt-3">
                        {claimed ? (
                          <a
                            href={gift.previewRouteOrUrl}
                            className="inline-flex min-h-[34px] items-center rounded-lg border border-[#12694D] px-3 text-xs font-medium text-[#12694D] dark:border-[#5CC4A0] dark:text-[#5CC4A0]"
                          >
                            في «كنوزي» — فتح
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={!eligible}
                            onClick={() => handleClaimGift(gift.id)}
                            className="min-h-[34px] rounded-lg bg-[#12694D] px-3.5 text-xs font-medium text-white cursor-pointer disabled:opacity-45 dark:bg-[#1B7D5D]"
                          >
                            {eligible ? 'إضافة إلى «كنوزي»' : `متبقٍ ${gift.requiredPoints - rewardProfile.motivationalPoints} نقطة`}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </details>

            {/* Reward & Delivery History Log */}
            {rewardProfile.events.length > 0 && (
              <details className="rounded-lg border border-[#DCE3EE] p-4 dark:border-[#1F3350]">
                <summary className="cursor-pointer text-xs font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  سجل النقاط والاستحقاقات والتسليم ({rewardProfile.events.length})
                </summary>
                <ul className="mt-3 max-h-52 space-y-1.5 overflow-y-auto text-[11px] text-[#3E5168] dark:text-[#B8C7DB]">
                  {rewardProfile.events.map((ev) => (
                    <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4EAF3]/70 pb-1 dark:border-[#1F3350]">
                      <span>{ev.labelAr}</span>
                      <span className="tabular-nums text-[#52667D] dark:text-[#94A9C4]">
                        {ev.points > 0 ? `+${ev.points} نقطة · ` : ''}
                        {new Date(ev.createdAtIso).toLocaleDateString('ar-EG')}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        );
      })()}

      {/* Complete Study Groups & Assignments Section */}
      <section className="mt-10 rounded-xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE3EE] pb-4 dark:border-[#1F3350]">
          <div>
            <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold">
              <Users className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
              <span>مجموعات الدراسة والواجبات</span>
            </h2>
            <p className="mt-1 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">
              خصوصية كاملة بدون نشر البريد الإلكتروني للأعضاء، وحق المغادرة الفورية في أي وقت. الإنشاء محصور بالمعلمين المعتمدين ومالك المنصة.
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('teacher')}
              className="min-h-[34px] rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium cursor-pointer dark:border-[#2B4469]"
            >
              بوابة المعلمين والصلاحيات
            </button>
          )}
        </div>

        {groupsNotice && (
          <p className="mt-3 rounded-lg border border-[#DCE3EE] bg-[#F0F4FA] px-3.5 py-2 text-[11px] text-[#52667D] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#94A9C4]">
            {groupsNotice}
          </p>
        )}
        {groupFeedback && (
          <p role="status" className="mt-3 text-xs font-medium text-[#12694D] dark:text-[#7FD6B8]">
            {groupFeedback}
          </p>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {/* Join Private Group by Invite Code */}
          <form
            onSubmit={(e) => void handleJoinPrivateByCode(e)}
            className="rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-4 dark:border-[#1F3350] dark:bg-[#0B1728]"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Lock className="h-4 w-4 text-[#9A6E1B]" aria-hidden="true" />
              <span>الانضمام إلى مجموعة خاصة برمز دعوة</span>
            </h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                placeholder="معرّف المجموعة (grp_...)"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                className="h-9 rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
              />
              <input
                type="text"
                placeholder="رمز الدعوة (8 أحرف)"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                className="h-9 rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs uppercase dark:border-[#2B4469] dark:bg-[#0E1C31]"
              />
            </div>
            <button
              type="submit"
              className="mt-3 min-h-[36px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
            >
              انضمام برمز الدعوة
            </button>
          </form>

          {/* Create Study Group (Teacher / Owner only) */}
          {canManageGroups ? (
            <form
              onSubmit={(e) => void handleCreateGroup(e)}
              className="rounded-xl border border-[#12694D]/30 bg-[#EAF1F8]/60 p-4 dark:border-[#5CC4A0]/30 dark:bg-[#172822]"
            >
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#0D523C] dark:text-[#B4E4D1]">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>إنشاء مجموعة دراسة جديدة</span>
              </h3>
              <div className="mt-3 grid gap-2">
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="اسم المجموعة (مثال: حلقة تثبيت جزء عم)"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="h-9 rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                />
                <input
                  type="text"
                  required
                  maxLength={400}
                  placeholder="وصف مختصر وأهداف الحلقة"
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                  className="h-9 rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                />
                <div className="flex flex-wrap gap-2">
                  <select
                    value={newGroupVis}
                    onChange={(e) => setNewGroupVis(e.target.value as StudyGroupVisibility)}
                    className="h-9 flex-1 rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                  >
                    <option value="private_invite">خاصة برمز دعوة</option>
                    <option value="moderated_open">مفتوحة تحت الإشراف</option>
                  </select>
                  <input
                    type="number"
                    min={2}
                    max={50}
                    value={newGroupMax}
                    onChange={(e) => setNewGroupMax(Number(e.target.value))}
                    aria-label="العدد الأقصى للأعضاء"
                    className="h-9 w-24 rounded-lg border border-[#C5D0E0] bg-white px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0E1C31]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="mt-3 min-h-[36px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
              >
                إنشاء المجموعة
              </button>
            </form>
          ) : (
            <div className="flex flex-col justify-center rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-4 text-xs leading-6 text-[#52667D] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#94A9C4]">
              <p className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">إنشاء المجموعات للمعلمين المعتمدين</p>
              <p className="mt-1">
                يمكنك الانضمام إلى أي مجموعة مفتوحة أو خاصة برمز دعوة. لحماية الطلاب، لا يستطيع الحساب العادي إنشاء مجموعة أو منح نفسه دور معلم.
              </p>
            </div>
          )}
        </div>

        {/* Accessible Groups List */}
        <div className="mt-6">
          <h3 className="text-sm font-semibold">المجموعات المتاحة لك ({groups.length})</h3>
          {groups.length === 0 ? (
            <p className="mt-2 text-xs text-[#52667D] dark:text-[#94A9C4]">
              لا توجد مجموعات مسجلة بعد. يمكن للمعلم المعتمد إنشاء أول حلقة دراسة أو الانضمام برمز دعوة.
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((g) => {
                const selected = g.id === selectedGroupId;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGroupId(selected ? null : g.id)}
                    className={`rounded-xl border p-4 text-right cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#12694D] bg-[#EAF1F8] dark:border-[#5CC4A0] dark:bg-[#1A2A24]'
                        : 'border-[#DCE3EE] bg-[#F0F4FA] hover:border-[#12694D]/40 dark:border-[#1F3350] dark:bg-[#0B1728]'
                    }`}
                  >
                    <p className="text-[11px] text-[#9A6E1B] dark:text-[#F0D89C]">
                      {g.visibility === 'private_invite' ? 'خاصة بدعوة' : 'مفتوحة بإشراف'} ·{' '}
                      {g.source === 'cloud' ? 'سحابية' : 'محلية'}
                    </p>
                    <h4 className="mt-1 text-sm font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">{g.nameAr}</h4>
                    <p className="mt-1 line-clamp-2 text-xs text-[#52667D] dark:text-[#94A9C4]">{g.descriptionAr}</p>
                    <p className="mt-2 text-[11px] tabular-nums text-[#3E5168] dark:text-[#B8C7DB]">
                      المعلم: {g.teacherDisplayName} · الأعضاء: {g.memberCount}/{g.maxMembers}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Group Workspace: Members & Assignments */}
        {activeGroup && (
          <div className="mt-6 rounded-xl border border-[#12694D]/30 bg-[#F0F4FA] p-5 dark:border-[#5CC4A0]/30 dark:bg-[#0B1728]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE3EE] pb-3 dark:border-[#1F3350]">
              <div>
                <h3 className="font-editorial text-xl font-bold">{activeGroup.nameAr}</h3>
                <p className="mt-1 text-xs text-[#52667D] dark:text-[#94A9C4]">{activeGroup.rulesAr}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {isTeacherOfActive && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite(activeGroup)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#C5D0E0] bg-white px-3 text-xs cursor-pointer dark:border-[#2B4469] dark:bg-[#0E1C31]"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>نسخ الدعوة ({activeGroup.inviteCode})</span>
                    </button>
                    {activeGroup.visibility === 'private_invite' && (
                      <button
                        type="button"
                        disabled={rotatingInvite}
                        onClick={() => void handleRotateInvite(activeGroup)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#9A6E1B]/45 bg-[#FAF7F2] px-3 text-xs font-medium text-[#7A5410] cursor-pointer disabled:opacity-60 dark:border-[#E0BC6D]/40 dark:bg-[#1E1C17] dark:text-[#E0BC6D]"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${rotatingInvite ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{rotatingInvite ? 'جارٍ التدوير...' : 'تدوير رمز الدعوة'}</span>
                      </button>
                    )}
                  </>
                )}
                {!isMemberOfActive && activeGroup.visibility === 'moderated_open' && (
                  <button
                    type="button"
                    onClick={() => void handleJoinOpenGroup(activeGroup)}
                    className="min-h-[34px] rounded-lg bg-[#12694D] px-3.5 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
                  >
                    انضمام للمجموعة
                  </button>
                )}
                {isMemberOfActive && !isTeacherOfActive && user && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveMember(activeGroup, user.uid)}
                    className="min-h-[34px] rounded-lg border border-red-300 px-3 text-xs text-red-700 cursor-pointer dark:border-red-900/60 dark:text-red-300"
                  >
                    مغادرة المجموعة
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-5 lg:grid-cols-3">
              {/* Members list (no emails/PII) */}
              <div className="rounded-lg border border-[#DCE3EE] bg-white p-4 dark:border-[#1F3350] dark:bg-[#0E1C31]">
                <h4 className="text-xs font-semibold">الأعضاء ({members.length})</h4>
                <ul className="mt-2 space-y-2 text-xs">
                  {members.map((m) => (
                    <li key={m.memberUid} className="flex items-center justify-between gap-2">
                      <span>
                        {m.displayName}{' '}
                        <span className="text-[11px] text-[#5A6E85]">
                          ({m.role === 'teacher' ? 'معلم' : 'عضو'})
                        </span>
                      </span>
                      {isTeacherOfActive && m.memberUid !== activeGroup.teacherUid && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveMember(activeGroup, m.memberUid)}
                          title="إزالة العضو"
                          className="text-red-600 cursor-pointer dark:text-red-400"
                        >
                          <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Assignments & Submissions */}
              <div className="lg:col-span-2 space-y-4">
                {isTeacherOfActive && (
                  <form
                    onSubmit={(e) => void handleAddAssignment(e)}
                    className="rounded-lg border border-[#DCE3EE] bg-white p-4 dark:border-[#1F3350] dark:bg-[#0E1C31]"
                  >
                    <h4 className="text-xs font-semibold">إضافة واجب جديد</h4>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        maxLength={120}
                        placeholder="عنوان الواجب"
                        value={asgTitle}
                        onChange={(e) => setAsgTitle(e.target.value)}
                        className="h-9 rounded-lg border border-[#C5D0E0] px-3 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
                      />
                      <select
                        value={asgRoute}
                        onChange={(e) => setAsgRoute(e.target.value as StudyGroupTargetRoute)}
                        className="h-9 rounded-lg border border-[#C5D0E0] px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
                      >
                        {(Object.entries(TARGET_ROUTE_LABELS_AR) as Array<[StudyGroupTargetRoute, string]>).map(
                          ([r, lbl]) => (
                            <option key={r} value={r}>
                              {lbl}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <textarea
                      required
                      rows={2}
                      maxLength={600}
                      placeholder="تعليمات الواجب..."
                      value={asgBody}
                      onChange={(e) => setAsgBody(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-[#C5D0E0] p-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="date"
                        value={asgDue}
                        onChange={(e) => setAsgDue(e.target.value)}
                        className="h-9 rounded-lg border border-[#C5D0E0] px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
                      />
                      <button
                        type="submit"
                        className="min-h-[34px] rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
                      >
                        نشر الواجب
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  <h4 className="text-xs font-semibold">الواجبات ({assignments.length})</h4>
                  {assignments.length === 0 ? (
                    <p className="text-xs text-[#52667D] dark:text-[#94A9C4]">لا توجد واجبات منشورة في هذه المجموعة بعد.</p>
                  ) : (
                    assignments.map((a) => {
                      const aSubs = submissions[a.id] ?? [];
                      const mySub = aSubs.find((s) => s.studentUid === user?.uid);
                      return (
                        <article
                          key={a.id}
                          className="rounded-lg border border-[#DCE3EE] bg-white p-4 text-xs dark:border-[#1F3350] dark:bg-[#0E1C31]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-sm">{a.titleAr}</p>
                            <span className="text-[11px] text-[#9A6E1B] dark:text-[#F0D89C]">
                              الموعد: {a.dueDateIso}
                            </span>
                          </div>
                          <p className="mt-1.5 leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{a.instructionsAr}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {onNavigate && (
                              <button
                                type="button"
                                onClick={() => onNavigate(a.targetRoute)}
                                className="text-[#12694D] underline cursor-pointer dark:text-[#7FD6B8]"
                              >
                                فتح قسم {TARGET_ROUTE_LABELS_AR[a.targetRoute]}
                              </button>
                            )}
                          {mySub && (
                            <span className="text-[#12694D] dark:text-[#7FD6B8]">
                              · {mySub.status === 'reviewed' ? 'تمت المراجعة ✓' : 'تم التسليم ✓'}
                            </span>
                          )}
                          </div>
                          {mySub?.teacherFeedbackAr && !isTeacherOfActive && (
                            <p className="mt-2 rounded-lg border border-[#12694D]/25 bg-[#EAF1F8]/70 px-3 py-2 text-[11px] leading-5 text-[#0D523C] dark:border-[#5CC4A0]/30 dark:bg-[#172822] dark:text-[#B4E4D1]">
                              <strong>ملاحظة المعلم:</strong> {mySub.teacherFeedbackAr}
                            </p>
                          )}
                          {isMemberOfActive && !isTeacherOfActive && user && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <input
                                type="text"
                                maxLength={400}
                                placeholder="ملاحظة للمعلم (اختياري)..."
                                value={subNotes[a.id] ?? mySub?.noteAr ?? ''}
                                onChange={(e) => setSubNotes((prev) => ({ ...prev, [a.id]: e.target.value }))}
                                className="h-8 flex-1 min-w-[180px] rounded border border-[#C5D0E0] px-2.5 text-xs dark:border-[#2B4469] dark:bg-[#0B1728]"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSubmitAssignment(a.id)}
                                className="min-h-[32px] rounded bg-[#12694D] px-3 text-xs font-medium text-white cursor-pointer dark:bg-[#1B7D5D]"
                              >
                                {mySub ? 'تحديث التسليم' : 'تسليم الواجب'}
                              </button>
                            </div>
                          )}
                          {isTeacherOfActive && aSubs.length > 0 && (
                            <ul className="mt-3 border-t border-[#DCE3EE] pt-2.5 space-y-2.5 text-[11px] text-[#52667D] dark:border-[#1F3350] dark:text-[#94A9C4]">
                              {aSubs.map((s) => {
                                const draftKey = `${a.id}::${s.studentUid}`;
                                return (
                                  <li key={s.studentUid} className="space-y-1.5">
                                    <p>
                                      • <strong>{s.studentDisplayName}</strong>:{' '}
                                      {s.status === 'reviewed'
                                        ? 'تمت المراجعة ✓'
                                        : s.status === 'submitted'
                                          ? 'سلّم الواجب'
                                          : 'قيد العمل'}
                                      {s.noteAr ? ` — ${s.noteAr}` : ''}
                                    </p>
                                    {s.teacherFeedbackAr && (
                                      <p className="text-[#12694D] dark:text-[#7FD6B8]">
                                        ملاحظتك المحفوظة: {s.teacherFeedbackAr}
                                      </p>
                                    )}
                                    <div className="flex flex-wrap gap-2">
                                      <input
                                        type="text"
                                        maxLength={400}
                                        placeholder="اكتب ملاحظة تشجيعية وتوجيهية للطالب..."
                                        value={teacherFeedbackDrafts[draftKey] ?? s.teacherFeedbackAr ?? ''}
                                        onChange={(e) =>
                                          setTeacherFeedbackDrafts((prev) => ({
                                            ...prev,
                                            [draftKey]: e.target.value,
                                          }))
                                        }
                                        className="h-8 flex-1 min-w-[180px] rounded border border-[#C5D0E0] px-2.5 text-[11px] text-[#0D1B2E] dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#F1F5FA]"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => void handleReviewSubmission(a.id, s.studentUid)}
                                        className="min-h-[32px] rounded border border-[#12694D] px-3 text-[11px] font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] dark:border-[#5CC4A0] dark:text-[#7FD6B8]"
                                      >
                                        حفظ الملاحظة
                                      </button>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
