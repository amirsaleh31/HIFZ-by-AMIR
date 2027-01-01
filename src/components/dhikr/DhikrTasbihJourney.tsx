import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  CircleDot,
  Cloud,
  Edit3,
  Eye,
  Flag,
  Gift,
  History,
  Home,
  Layers,
  ListChecks,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  Star,
  Target,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  addCustomTasbihPhrase,
  applyUnlockedTheme,
  applyUnlockedTitle,
  claimGiftForBox,
  clearTasbihHistory,
  DEFAULT_DHIKR_GIFTS_CATALOG,
  deleteCustomTasbihPhrase,
  DHIKR_THEMES,
  fetchDhikrGiftsCatalog,
  getAdaptiveMilestones,
  getFavoriteTasbihPhrases,
  getGiftChoicesForBox,
  getMonthlyTotal,
  getMostUsedPhrases,
  getNextMilestone,
  getOrderedTasbihPhrases,
  getPeriodProgressForChallenge,
  getTasbihNotifiedStorageKey,
  getWeeklyStats,
  GIFT_TYPE_LABELS_AR,
  GOAL_PRESETS,
  isDuplicateTasbihTapEvent,
  isGiftPreviouslyOwned,
  isGiftPublishedAndActive,
  isSafeGiftUrl,
  loadLocalTasbihState,
  moveTasbihItem,
  openPendingGiftBox,
  playSoftTasbihChime,
  removePersonalChallenge,
  resetAllTasbihProgress,
  resetTasbihItem,
  resetTodayTasbihCounters,
  saveLocalTasbihState,
  setCustomGoalConfig,
  setGoalPreset,
  shouldFallbackToCircularTasbih,
  startNewGiftCycle,
  syncDhikrTasbihWithCloud,
  tapTasbihCounter,
  toggleGoalsEnabled,
  toggleTasbihFavorite,
  triggerSoftVibration,
  undoLastTasbihTap,
  updateCustomTasbihPhrase,
  updateTasbihSettings,
  upsertPersonalChallenge,
  type DhikrChallengePeriod,
  type DhikrGiftCatalogItem,
  type DhikrTasbihState,
  type TasbihCounterSize,
  type TasbihGoldGlowLevel,
  type TasbihPhraseItem,
  type TasbihVisualMode,
} from '../../lib/dhikr-tasbih-engine';
import { DEFAULT_VAULT_EQUIPPED, TREASURE_TIERS } from '../../lib/treasure-vault-assets';
import type { AppRoute } from '../../types/navigation';
import {
  COUNTER_SIZE_LABELS_AR,
  GOLD_GLOW_LABELS_AR,
  RoyalTasbihStage,
  TASBIH_VISUAL_MODES,
} from './RoyalTasbihViews';
import {
  commitMysteryBoxGiftToCabinet,
  createDefaultMysteryBoxConfig,
  fetchMysteryBoxConfig,
  lockMysteryBoxSelection,
  markMysteryBoxRevealed,
  type MysteryBoxAdminConfig,
  type MysteryBoxDesignId,
} from '../../lib/mystery-boxes';
import { MysteryTreasureBoxes } from './MysteryTreasureBoxes';
import {
  getTreasureTypeIcon,
  TreasurePreviewModal,
  TreasureVaultCabinet,
} from './TreasureVaultCabinet';
import { TreasureVaultChest } from './TreasureVaultChest';

export type DhikrJourneyScreen =
  | 'home'
  | 'select'
  | 'counter'
  | 'goals'
  | 'milestones'
  | 'gift-box'
  | 'gift-pick'
  | 'cabinet'
  | 'history'
  | 'stats'
  | 'settings';

interface DhikrTasbihJourneyProps {
  onNavigate?: (route: AppRoute) => void;
}

const SCREEN_NAV_ITEMS: Array<{ id: DhikrJourneyScreen; labelAr: string; icon: typeof Home }> = [
  { id: 'home', labelAr: 'الرئيسية', icon: Home },
  { id: 'select', labelAr: 'اختيار الذكر', icon: CircleDot },
  { id: 'counter', labelAr: 'العداد', icon: Sparkles },
  { id: 'goals', labelAr: 'الأهداف', icon: Target },
  { id: 'milestones', labelAr: 'المحطات', icon: Flag },
  { id: 'gift-box', labelAr: 'صندوق الكنز', icon: Gift },
  { id: 'cabinet', labelAr: 'كنوزي', icon: Award },
  { id: 'history', labelAr: 'السجل', icon: History },
  { id: 'stats', labelAr: 'الإحصائيات', icon: BarChart3 },
  { id: 'settings', labelAr: 'الإعدادات', icon: Settings },
];

export function shouldFireTasbihReminder(params: {
  enabled: boolean;
  reminderTime: string;
  now: Date;
  lastNotifiedDateKey: string | null;
}): { shouldFire: boolean; dateKey: string } {
  const y = params.now.getFullYear();
  const m = String(params.now.getMonth() + 1).padStart(2, '0');
  const d = String(params.now.getDate()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;
  if (!params.enabled || params.lastNotifiedDateKey === dateKey) return { shouldFire: false, dateKey };
  const match = params.reminderTime.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return { shouldFire: false, dateKey };
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return { shouldFire: false, dateKey };
  const nowMin = params.now.getHours() * 60 + params.now.getMinutes();
  const targetMin = hh * 60 + mm;
  return { shouldFire: nowMin >= targetMin && nowMin <= targetMin + 5, dateKey };
}

export function DhikrTasbihJourney({ onNavigate }: DhikrTasbihJourneyProps) {
  const { user, profile } = useAuth();
  const userId = user?.uid ?? null;

  const [screen, setScreen] = useState<DhikrJourneyScreen>('home');
  const [state, setState] = useState<DhikrTasbihState>(() => loadLocalTasbihState(userId));
  const [catalog, setCatalog] = useState<DhikrGiftCatalogItem[]>([...DEFAULT_DHIKR_GIFTS_CATALOG]);
  const [catalogSource, setCatalogSource] = useState<'cloud_merged' | 'local_fallback'>('local_fallback');
  const [mysteryConfig, setMysteryConfig] = useState<MysteryBoxAdminConfig>(() => createDefaultMysteryBoxConfig());

  const [tapPulse, setTapPulse] = useState(false);
  const pulseTimerRef = useRef<number | null>(null);
  const lastTapMsRef = useRef<number>(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeBoxId, setActiveBoxId] = useState<string | null>(null);
  const [offeredChoices, setOfferedChoices] = useState<DhikrGiftCatalogItem[]>([]);
  const [cycleExhausted, setCycleExhausted] = useState(false);
  const [stylePickerOpen, setStylePickerOpen] = useState(false);
  const [celebrationBanner, setCelebrationBanner] = useState<{
    titleAr: string;
    subtitleAr: string;
    hasBox: boolean;
  } | null>(null);
  const [osReducedMotion, setOsReducedMotion] = useState(false);

  // In-app accessible confirmation dialogs (no native browser popups)
  const [confirmModal, setConfirmModal] = useState<
    null | { kind: 'reset-item' | 'reset-today' | 'reset-all' | 'clear-history'; phraseLabel?: string }
  >(null);

  // Custom phrase form
  const [newPhraseText, setNewPhraseText] = useState('');
  const [newPhraseNote, setNewPhraseNote] = useState('');
  const [editingPhraseId, setEditingPhraseId] = useState<string | null>(null);
  const [phraseError, setPhraseError] = useState<string | null>(null);

  // Custom goals form
  const [customDailyInput, setCustomDailyInput] = useState(String(state.goalConfig.dailyGoal));
  const [customMilestonesInput, setCustomMilestonesInput] = useState(state.goalConfig.milestones.join(', '));

  // Optional challenge form
  const [challengePeriod, setChallengePeriod] = useState<DhikrChallengePeriod>('day');
  const [challengeTitle, setChallengeTitle] = useState('ورد هادئ اليوم');
  const [challengeTarget, setChallengeTarget] = useState('100');

  // Pre-pick preview modal inside gift-pick
  const [prePickPreviewGift, setPrePickPreviewGift] = useState<DhikrGiftCatalogItem | null>(null);

  // Sync & reminder state
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  // Reload isolated state when account changes
  useEffect(() => {
    const local = loadLocalTasbihState(userId);
    setState(local);
    setCustomDailyInput(String(local.goalConfig.dailyGoal));
    setCustomMilestonesInput(local.goalConfig.milestones.join(', '));
    if (user?.emailVerified) {
      setSyncMessage('متصل — يمكنك المزامنة السحابية الاختيارية من الإعدادات.');
    } else {
      setSyncMessage(user ? 'محفوظ محليًا. وثّق بريدك الإلكتروني للمزامنة الاختيارية.' : 'محفوظ محليًا على جهازك (وضع الزائر).');
    }
  }, [user, userId]);

  // Listen to explicit restore events
  useEffect(() => {
    const onRestored = () => {
      const local = loadLocalTasbihState(userId);
      setState(local);
    };
    window.addEventListener('hifz:data-restored', onRestored);
    return () => window.removeEventListener('hifz:data-restored', onRestored);
  }, [userId]);

  // Load merged gift catalog & mystery boxes config from Firestore (graceful local fallback)
  useEffect(() => {
    void fetchDhikrGiftsCatalog().then((res) => {
      setCatalog(res.items);
      setCatalogSource(res.source);
    });
    void fetchMysteryBoxConfig().then((res) => {
      setMysteryConfig(res.config);
    });
  }, []);

  // In-session reminder check while app is open
  useEffect(() => {
    if (!state.settings.reminderEnabled || notifPermission !== 'granted') return;
    const key = getTasbihNotifiedStorageKey(userId);
    const tick = () => {
      let last: string | null = null;
      try {
        last = localStorage.getItem(key);
      } catch {
        // ignore
      }
      const res = shouldFireTasbihReminder({
        enabled: state.settings.reminderEnabled,
        reminderTime: state.settings.reminderTime,
        now: new Date(),
        lastNotifiedDateKey: last,
      });
      if (!res.shouldFire) return;
      try {
        localStorage.setItem(key, res.dateKey);
      } catch {
        // ignore
      }
      try {
        new Notification('HIFZ by AMIR — تذكير رحلة الذكر', {
          body: 'وقت لطيف للعودة إلى التسبيح والذكر الهادئ.',
          lang: 'ar',
          dir: 'rtl',
        });
      } catch {
        // ignore blocked Notification constructor
      }
    };
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [state.settings.reminderEnabled, state.settings.reminderTime, notifPermission, userId]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const persist = useCallback(
    (next: DhikrTasbihState) => {
      setState(next);
      saveLocalTasbihState(next, userId);
    },
    [userId],
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const theme = DHIKR_THEMES[state.settings.themeId] ?? DHIKR_THEMES['royal-gold'];
  const orderedPhrases = useMemo(() => getOrderedTasbihPhrases(state), [state]);
  const favoritePhrases = useMemo(() => getFavoriteTasbihPhrases(state), [state]);
  const selectedPhrase = useMemo(
    () => orderedPhrases.find((p) => p.id === state.selectedPhraseId) ?? orderedPhrases[0],
    [orderedPhrases, state.selectedPhraseId],
  );

  const selectedTodayCount = selectedPhrase ? state.todayCounts[selectedPhrase.id] ?? 0 : 0;
  const selectedLifetimeCount = selectedPhrase ? state.lifetimeCounts[selectedPhrase.id] ?? 0 : 0;
  const dailyPct = state.goalConfig.enabled
    ? Math.min(100, Math.round((state.todayTotal / Math.max(1, state.goalConfig.dailyGoal)) * 100))
    : 0;
  const nextMilestone = useMemo(() => getNextMilestone(state), [state]);
  const adaptiveMilestones = useMemo(
    () => getAdaptiveMilestones(state.goalConfig, state.totalLifetime).slice(0, 12),
    [state.goalConfig, state.totalLifetime],
  );
  const weeklyStats = useMemo(() => getWeeklyStats(state), [state]);
  const monthlyTotal = useMemo(() => getMonthlyTotal(state), [state]);
  const mostUsed = useMemo(() => getMostUsedPhrases(state, 5), [state]);
  const cycleStats = useMemo(() => getGiftChoicesForBox(state, catalog, 4), [state, catalog]);

  const activeBox = useMemo(() => {
    if (activeBoxId) return state.pendingBoxes.find((b) => b.id === activeBoxId) ?? null;
    return state.pendingBoxes[0] ?? null;
  }, [activeBoxId, state.pendingBoxes]);

  const equipped = state.settings.equipped ?? DEFAULT_VAULT_EQUIPPED;

  const handleOpenGiftLink = useCallback(
    (url: string) => {
      if (!url || !isSafeGiftUrl(url)) return;
      if (url.startsWith('#/') || url.startsWith('/')) {
        const route = url.replace(/^#?\//, '').split('?')[0].split('/')[0] as AppRoute;
        if (onNavigate) {
          onNavigate(route);
        } else {
          window.location.hash = `#/${route}`;
        }
        return;
      }
      if (url.startsWith('https://')) {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.click();
      }
    },
    [onNavigate],
  );

  // Respect OS prefers-reduced-motion preference cleanly
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setOsReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const handleTap = useCallback(() => {
    if (!selectedPhrase) return;
    const nowMs = Date.now();
    if (isDuplicateTasbihTapEvent(lastTapMsRef.current, nowMs, 60)) return;
    lastTapMsRef.current = nowMs;

    if (state.settings.soundEnabled) playSoftTasbihChime();
    if (state.settings.vibrationEnabled) triggerSoftVibration();

    const shouldReduceMotion = Boolean(state.settings.reduceMotion) || osReducedMotion;
    if (!shouldReduceMotion) {
      setTapPulse(true);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = window.setTimeout(() => setTapPulse(false), 180);
    }

    const previousTodayTotal = state.todayTotal;
    const res = tapTasbihCounter(state, selectedPhrase.id);
    persist(res.state);

    if (res.unlockedMilestones.length > 0) {
      const m = res.unlockedMilestones[res.unlockedMilestones.length - 1];
      const nextAfter = getNextMilestone(res.state);
      const newestBox = res.state.pendingBoxes[res.state.pendingBoxes.length - 1];
      if (newestBox) setActiveBoxId(newestBox.id);
      setCelebrationBanner({
        titleAr: `مبارك — وصلت إلى محطة ${m.toLocaleString('ar-EG')} تسبيحة`,
        subtitleAr: `المحطة التالية: ${nextAfter.target.toLocaleString('ar-EG')} تسبيحة · صندوق كنز جديد جاهز في خزانة الكنوز.`,
        hasBox: true,
      });
      showToast(`وصلت إلى محطة ${m.toLocaleString('ar-EG')} تسبيحة — صندوق كنز بانتظارك.`);
    } else if (
      res.state.goalConfig.enabled &&
      previousTodayTotal < res.state.goalConfig.dailyGoal &&
      res.state.todayTotal >= res.state.goalConfig.dailyGoal
    ) {
      const nextAfter = getNextMilestone(res.state);
      setCelebrationBanner({
        titleAr: 'بحمد الله أتممت هدفك اليومي الشخصي',
        subtitleAr: `استمر بهدوء وطمأنينة · المحطة القادمة: ${nextAfter.target.toLocaleString('ar-EG')} تسبيحة.`,
        hasBox: res.state.pendingBoxes.length > 0,
      });
      showToast('بحمد الله أتممت هدفك اليومي الشخصي.');
    } else if (res.completedChallenges.length > 0) {
      showToast(`أتممت تحدي «${res.completedChallenges[0].titleAr}» بنجاح.`);
    }
  }, [selectedPhrase, state, osReducedMotion, persist, showToast]);

  const handleUndo = useCallback(() => {
    const res = undoLastTasbihTap(state);
    if (!res.undone) {
      showToast('لا توجد ضغطة أخيرة للتراجع عنها.');
      return;
    }
    persist(res.state);
    showToast('تم التراجع عن آخر تسبيحة.');
  }, [state, persist, showToast]);

  const handleSelectPhraseAndCount = (phraseId: string, goCounter = false) => {
    persist({ ...state, selectedPhraseId: phraseId, clientUpdatedAtMs: Date.now() });
    if (goCounter) setScreen('counter');
  };

  const handleSaveCustomPhrase = (e: React.FormEvent) => {
    e.preventDefault();
    setPhraseError(null);
    if (editingPhraseId) {
      const updated = updateCustomTasbihPhrase(state, editingPhraseId, {
        textAr: newPhraseText,
        noteAr: newPhraseNote,
      });
      persist(updated);
      setEditingPhraseId(null);
      setNewPhraseText('');
      setNewPhraseNote('');
      showToast('تم تعديل الذكر المخصص.');
      return;
    }
    const res = addCustomTasbihPhrase(state, { textAr: newPhraseText, noteAr: newPhraseNote });
    if (!res.created) {
      setPhraseError(res.errorAr ?? 'تعذر إضافة الذكر.');
      return;
    }
    persist(res.state);
    setNewPhraseText('');
    setNewPhraseNote('');
    showToast('أُضيف الذكر الشخصي إلى قائمتك.');
  };

  const handleSaveCustomGoals = (e: React.FormEvent) => {
    e.preventDefault();
    const daily = Number(customDailyInput);
    const milestones = customMilestonesInput
      .split(/[,،\s]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (!Number.isFinite(daily) || daily < 1) {
      showToast('يرجى إدخال هدف يومي صحيح أكبر من صفر.');
      return;
    }
    persist(setCustomGoalConfig(state, daily, milestones.length > 0 ? milestones : [daily]));
    showToast('تم حفظ أهدافك الشخصية المخصصة.');
  };

  const handleAddChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(challengeTarget);
    if (!Number.isFinite(target) || target < 10) {
      showToast('يرجى تحديد هدف لا يقل عن 10.');
      return;
    }
    persist(
      upsertPersonalChallenge(state, {
        period: challengePeriod,
        titleAr: challengeTitle,
        targetCount: target,
      }),
    );
    showToast('تم تفعيل التحدي الشخصي الاختياري.');
  };

  const handleOpenBoxNow = (boxId: string) => {
    setActiveBoxId(boxId);
    const res = openPendingGiftBox(state, boxId, catalog);
    persist(res.state);
    setOfferedChoices(res.choices);
    setCycleExhausted(res.cycleCompleted);
    setScreen('gift-pick');
  };

  const handleClaimGift = (giftId: string) => {
    if (!activeBox) return;
    const res = claimGiftForBox(state, activeBox.id, giftId, catalog);
    if (!res.claimed) {
      showToast(res.errorAr ?? 'تعذر استلام الهدية.');
      return;
    }
    persist(res.state);
    setPrePickPreviewGift(null);
    setOfferedChoices([]);
    setActiveBoxId(res.state.pendingBoxes[0]?.id ?? null);
    showToast(`حُفظت «${res.claimed.giftTitleAr}» في خزانة «كنوزي».`);
    setScreen('cabinet');
  };

  const handleStartNewCycle = () => {
    const next = startNewGiftCycle(state);
    persist(next);
    setCycleExhausted(false);
    if (activeBox) {
      const reopened = openPendingGiftBox(next, activeBox.id, catalog);
      persist(reopened.state);
      setOfferedChoices(reopened.choices);
    }
    showToast(`بدأت الدورة رقم ${next.currentCycle} مع حفظ كامل سجل خزانتك السابقة.`);
  };

  const handleLockAndDrawMysteryBox = (boxId: string, designId: MysteryBoxDesignId) => {
    const res = lockMysteryBoxSelection(
      state,
      boxId,
      designId,
      catalog,
      mysteryConfig,
      isGiftPublishedAndActive,
    );
    if (res.state !== state) {
      persist(res.state);
    }
    if (!res.drawnGift) {
      return {
        ok: false,
        drawnGift: null,
        alreadyLocked: res.alreadyLocked,
        cycleCompleted: res.cycleCompleted,
        isRepeat: res.isRepeat,
        errorAr: res.errorAr,
      };
    }
    return {
      ok: true,
      drawnGift: res.drawnGift,
      alreadyLocked: res.alreadyLocked,
      cycleCompleted: res.cycleCompleted,
      isRepeat: res.isRepeat,
    };
  };

  const handleMarkMysteryBoxRevealed = useCallback(
    (boxId: string) => {
      setState((prev) => {
        const next = markMysteryBoxRevealed(prev, boxId);
        if (next !== prev) {
          saveLocalTasbihState(next, userId);
        }
        return next;
      });
    },
    [userId],
  );

  const handleCommitMysteryBoxGift = (boxId: string) => {
    const res = commitMysteryBoxGiftToCabinet(
      state,
      boxId,
      catalog,
      mysteryConfig,
      isGiftPublishedAndActive,
      isSafeGiftUrl,
    );
    persist(res.state);
    if (!res.claimed) {
      showToast(res.errorAr ?? 'تم منع تكرار صرف هذه المكافأة.');
      return { ok: false, errorAr: res.errorAr };
    }
    setActiveBoxId(res.state.pendingBoxes[0]?.id ?? null);
    showToast(`حُفظت «${res.claimed.giftTitleAr}» في خزانة «كنوزي» وسجل الصناديق.`);
    return { ok: true, giftTitleAr: res.claimed.giftTitleAr };
  };

  const handleConfirmAction = () => {
    if (!confirmModal) return;
    if (confirmModal.kind === 'reset-item' && selectedPhrase) {
      persist(resetTasbihItem(state, selectedPhrase.id));
      showToast('تم تصفير عداد اليوم لهذا الذكر فقط.');
    } else if (confirmModal.kind === 'reset-today') {
      persist(resetTodayTasbihCounters(state));
      showToast('تم تصفير عدادات اليوم فقط.');
    } else if (confirmModal.kind === 'reset-all') {
      persist(resetAllTasbihProgress(state, { preserveCabinet: true }));
      showToast('تم تصفير عدادات التسبيح مع حفظ المصحف وخزانة هداياك.');
    } else if (confirmModal.kind === 'clear-history') {
      persist(clearTasbihHistory(state));
      showToast('تم مسح سجل الضغطات التاريخي.');
    }
    setConfirmModal(null);
  };

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const res = await syncDhikrTasbihWithCloud(user, state);
      setState(res.data);
      setSyncMessage(res.messageAr);
    } finally {
      setSyncing(false);
    }
  };

  const handleRequestNotif = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      showToast('المتصفح الحالي لا يدعم إشعارات الويب.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      showToast(
        perm === 'granted'
          ? 'فُعّل الإشعار المحلي أثناء فتح التطبيق فقط.'
          : 'لم يُمنح إذن الإشعارات من المتصفح.',
      );
    } catch {
      showToast('تعذر طلب إذن الإشعارات.');
    }
  };

  const defaultCertName =
    profile?.displayName ||
    user?.displayName ||
    'مستخدم HIFZ by AMIR';

  const journeyBgClass =
    equipped.journey_bg === 'subtle-mashrabiya'
      ? 'bg-[radial-gradient(#D4AF37_0.75px,transparent_0.75px)] [background-size:20px_20px]'
      : equipped.journey_bg === 'radial-sanctuary'
        ? 'bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.14),transparent_60%)]'
        : '';

  const profileFrameClass =
    equipped.profile_frame === 'gold-wreath'
      ? 'rounded-2xl border border-[#D4AF37]/70 bg-[#D4AF37]/10 px-4 py-2.5 shadow-[0_0_24px_rgba(212,175,55,0.15)]'
      : equipped.profile_frame === 'emerald-seal'
        ? 'rounded-2xl border border-[#5CC4A0]/60 bg-[#12694D]/20 px-4 py-2.5'
        : '';

  const preferredVisualMode: TasbihVisualMode = state.settings.tasbihVisualMode ?? 'royal-circular';
  const counterSize: TasbihCounterSize = state.settings.counterSize ?? 'standard';
  const goldGlowLevel: TasbihGoldGlowLevel = state.settings.goldGlowLevel ?? 'balanced';
  const effectiveReduceMotion = Boolean(state.settings.reduceMotion) || osReducedMotion;

  const perfFallback = shouldFallbackToCircularTasbih({
    reduceMotionSetting: state.settings.reduceMotion,
    osPrefersReducedMotion: osReducedMotion,
    hardwareConcurrency: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined,
    saveData:
      typeof navigator !== 'undefined' && 'connection' in navigator
        ? Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData)
        : false,
  });

  const activeVisualMode: TasbihVisualMode =
    preferredVisualMode === 'royal-3d-beads' && perfFallback.shouldFallback
      ? 'royal-circular'
      : preferredVisualMode;

  const handleSelectVisualMode = (mode: TasbihVisualMode) => {
    persist(updateTasbihSettings(state, { tasbihVisualMode: mode }));
    setStylePickerOpen(false);
    const meta = TASBIH_VISUAL_MODES.find((m) => m.id === mode);
    if (mode === 'royal-3d-beads' && perfFallback.shouldFallback) {
      showToast(`${perfFallback.reasonAr} حُفظ اختيارك للعودة إليه عند تفعيل الحركة.`);
    } else if (meta) {
      showToast(`تم التحويل إلى «${meta.labelAr}» دون تغيير العداد أو السجل.`);
    }
  };

  return (
    <div
      dir="rtl"
      className={`overflow-hidden rounded-3xl border border-[#DFC98E]/60 bg-[#FCFAF4] text-[#1C1A15] shadow-sm transition-colors duration-200 dark:border-[#D4AF37]/30 dark:bg-[#09090B] dark:text-[#F5EFE0] ${journeyBgClass}`}
      style={
        {
          '--dhikr-accent': theme.accentHex,
          '--dhikr-accent-soft': theme.accentSoftHex,
        } as React.CSSProperties
      }
    >
      {/* Top Luxury Sanctuary Bar */}
      <div className="border-b border-[#E7D8B1]/70 bg-gradient-to-l from-[#12100B] via-[#1B170F] to-[#0D0D10] px-5 py-5 text-[#F6EED8] sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className={`space-y-1 ${profileFrameClass}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5C97B]">
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>HIFZ ROYAL TASBIH · رحلة الذكر</span>
              {state.settings.activeTitleAr && (
                <span className="border-r border-[#D4AF37]/40 pr-2 text-[#F7E8BD]">
                  اللقب التحفيزي: {state.settings.activeTitleAr}
                </span>
              )}
            </div>
            <h2 className="font-editorial text-2xl font-bold tracking-tight text-white sm:text-3xl">
              سكينة التسبيح اليومي
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {state.pendingBoxes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveBoxId(state.pendingBoxes[0].id);
                  setScreen('gift-box');
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#F0D58B]/70 bg-[#D4AF37]/20 px-4 text-xs font-bold text-[#FBE7AC] cursor-pointer transition-colors hover:bg-[#D4AF37]/30"
              >
                <Gift className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>صندوق هدية جاهز ({state.pendingBoxes.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setScreen('counter')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-4 text-xs font-bold text-[#14110A] cursor-pointer transition-colors hover:bg-[#E7C86B]"
            >
              <CircleDot className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>العداد المركزي</span>
            </button>
          </div>
        </div>

        {/* 10 Primary View Tabs (11th view gift-pick flows seamlessly from gift-box) */}
        <nav
          aria-label="أقسام رحلة الذكر"
          className="mt-5 flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none]"
        >
          {SCREEN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id || (item.id === 'gift-box' && screen === 'gift-pick');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setScreen(item.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#D4AF37] text-[#14110A]'
                    : 'border border-white/10 bg-white/5 text-[#E5DFCF] hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{item.labelAr}</span>
                {item.id === 'gift-box' && state.pendingBoxes.length > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[#14110A] px-1 text-[10px] font-bold text-[#F3D88B] tabular-nums">
                    {state.pendingBoxes.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Live Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-[#D4AF37]/30 bg-[#F7EED2] px-5 py-3 text-center text-xs font-semibold text-[#5A430D] dark:bg-[#1E1A11] dark:text-[#F3DF9E]"
        >
          {toastMsg}
        </div>
      )}

      {/* Main Content Area */}
      <div className="p-5 sm:p-7">
        {/* ================= 1. HOME ================= */}
        {screen === 'home' && (
          <div className="space-y-6">
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-2xl border border-[#E5D7B1] bg-white p-6 lg:col-span-7 dark:border-[#2A251A] dark:bg-[#121216]">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#8C6A1D] dark:text-[#D4AF37]">
                    الذكر المختار حاليًا
                  </p>
                  <h3 className="font-editorial text-2xl font-bold leading-relaxed text-[#191610] sm:text-3xl dark:text-[#FAF4E4]">
                    {selectedPhrase?.textAr}
                  </h3>
                  <p className="text-xs leading-6 text-[#5E5646] dark:text-[#B9B09C]">
                    جميع الأهداف والأعداد داخل رحلة الذكر تحفيزية شخصية اختيارية فقط، وليست أعدادًا شرعية مفروضة.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreen('counter')}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#18150E] px-6 text-sm font-bold text-[#F3D88B] cursor-pointer transition-colors hover:bg-[#292316] dark:bg-[#D4AF37] dark:text-[#14110A] dark:hover:bg-[#E7C86B]"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>ابدأ التسبيح الآن</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('select')}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D4C396] px-5 text-sm font-semibold text-[#3C3321] cursor-pointer transition-colors hover:bg-[#F7F1E1] dark:border-[#3A3222] dark:text-[#E8DFC9] dark:hover:bg-[#1B1812]"
                  >
                    <span>تغيير الذكر</span>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5D7B1] bg-[#14120C] p-6 text-[#F5EBD0] lg:col-span-5 dark:border-[#D4AF37]/25">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#D4AF37]">مجموع اليوم</p>
                    <p className="mt-1 font-editorial text-4xl font-bold tabular-nums text-white">
                      {state.todayTotal.toLocaleString('ar-EG')}
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-[#BDB49F]">الإجمالي التراكمي</p>
                    <p className="mt-1 font-editorial text-2xl font-bold tabular-nums text-[#E5C97B]">
                      {state.totalLifetime.toLocaleString('ar-EG')}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/10 pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#D4CCB8]">المحطة الشخصية القادمة: {nextMilestone.target.toLocaleString('ar-EG')}</span>
                    <span className="font-bold tabular-nums text-[#F0D58B]">{nextMilestone.percent}%</span>
                  </div>
                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full bg-white/10"
                    role="progressbar"
                    aria-valuenow={nextMilestone.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#F6E2A2] to-[#C89B2D] transition-[width] duration-300"
                      style={{ width: `${nextMilestone.percent}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#B9B09C] tabular-nums">
                    متبقٍ {nextMilestone.remaining.toLocaleString('ar-EG')} تسبيحة لفتح صندوق هدية جديد.
                  </p>
                </div>
              </div>
            </div>

            {/* Golden Orbs Preview (8+ phrases) */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-editorial text-xl font-bold text-[#191610] dark:text-[#F5EFE0]">
                  دوائر الأذكار الذهبية
                </h3>
                <button
                  type="button"
                  onClick={() => setScreen('select')}
                  className="text-xs font-semibold text-[#8C6A1D] cursor-pointer hover:underline dark:text-[#E5C97B]"
                >
                  عرض القائمة الكاملة وإضافة ذكر مخصص ←
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {orderedPhrases.slice(0, 8).map((item) => {
                  const isSelected = item.id === selectedPhrase?.id;
                  const countToday = state.todayCounts[item.id] ?? 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPhraseAndCount(item.id, true)}
                      className={`group flex min-h-[126px] flex-col items-center justify-center rounded-2xl border p-4 text-center cursor-pointer transition-all duration-150 ${
                        isSelected
                          ? 'border-[#C89B2D] bg-[#16130C] text-[#FBF2DA] shadow-md dark:border-[#D4AF37]'
                          : 'border-[#E5D7B1] bg-white text-[#1C1A15] hover:border-[#C89B2D] hover:bg-[#FAF4E5] dark:border-[#2A251A] dark:bg-[#121216] dark:text-[#F1E8D2] dark:hover:border-[#D4AF37]/60'
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-full border text-xs font-bold tabular-nums ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#F7E3A3]'
                            : 'border-[#DEC98F] bg-[#FBF6E8] text-[#7D5E18] dark:border-[#3D3320] dark:bg-[#1A160E] dark:text-[#D4AF37]'
                        }`}
                      >
                        {countToday.toLocaleString('ar-EG')}
                      </span>
                      <span className="mt-2.5 text-sm font-bold leading-snug">{item.textAr}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Quick Stats Strip */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E5D7B1] bg-white p-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-xs text-[#6B614C] dark:text-[#B1A792]">خزانة هداياي</p>
                <p className="mt-1 font-editorial text-2xl font-bold tabular-nums text-[#8C6A1D] dark:text-[#D4AF37]">
                  {state.cabinet.length.toLocaleString('ar-EG')} هدية
                </p>
              </div>
              <div className="rounded-xl border border-[#E5D7B1] bg-white p-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-xs text-[#6B614C] dark:text-[#B1A792]">إجمالي آخر 7 أيام</p>
                <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">
                  {weeklyStats.reduce((s, d) => s + d.count, 0).toLocaleString('ar-EG')}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5D7B1] bg-white p-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-xs text-[#6B614C] dark:text-[#B1A792]">دورة الهدايا الحالية</p>
                <p className="mt-1 font-editorial text-2xl font-bold tabular-nums">
                  الدورة {state.currentCycle}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ================= 2. SELECT DHIKR ================= */}
        {screen === 'select' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-2xl font-bold">اختر الذكر ورتّب المفضلة</h3>
                <p className="mt-1 text-xs text-[#625947] dark:text-[#B5AC98]">
                  تشمل القائمة 8 أذكار مأثورة عامة لا يمكن حذفها، ويمكنك إضافة أذكارك الشخصية المخصصة مع تمييزها بوضوح.
                </p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[#8C6A1D] dark:text-[#D4AF37]">
                المفضلة: {state.favoriteIds.length}
              </span>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {orderedPhrases.map((item, idx) => {
                const isFav = state.favoriteIds.includes(item.id);
                const isSelected = selectedPhrase?.id === item.id;
                const todayItem = state.todayCounts[item.id] ?? 0;
                const lifeItem = state.lifetimeCounts[item.id] ?? 0;

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-[#C89B2D] bg-[#FAF3DF] dark:border-[#D4AF37] dark:bg-[#1A160D]'
                        : 'border-[#E5D7B1] bg-white dark:border-[#2A251A] dark:bg-[#121216]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => handleSelectPhraseAndCount(item.id, true)}
                        className="flex-1 text-right cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-[11px] font-semibold">
                          <span className={item.isCustom ? 'text-[#2563EB] dark:text-[#93C5FD]' : 'text-[#8C6A1D] dark:text-[#D4AF37]'}>
                            {item.isCustom ? 'ذكر شخصي مخصص' : item.categoryLabelAr}
                          </span>
                          {isSelected && <span className="text-[#12694D] dark:text-[#5CC4A0]">· نشط الآن</span>}
                        </div>
                        <p className="mt-1.5 font-editorial text-xl font-bold leading-snug">
                          {item.textAr}
                        </p>
                        <p className="mt-1 text-xs tabular-nums text-[#655B47] dark:text-[#AEA48E]">
                          اليوم: {todayItem.toLocaleString('ar-EG')} · الإجمالي: {lifeItem.toLocaleString('ar-EG')}
                        </p>
                      </button>

                      <button
                        type="button"
                        aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                        onClick={() => persist(toggleTasbihFavorite(state, item.id))}
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border cursor-pointer ${
                          isFav
                            ? 'border-[#C89B2D] bg-[#D4AF37]/20 text-[#966F15] dark:text-[#F3D88B]'
                            : 'border-[#E2D6B4] text-[#8E826A] hover:border-[#C89B2D] dark:border-[#302A1E]'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE2C8] pt-3 dark:border-[#242016]">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => persist(moveTasbihItem(state, item.id, 'up'))}
                          aria-label="نقل لأعلى"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2D6B4] text-xs cursor-pointer disabled:opacity-35 dark:border-[#302A1E]"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderedPhrases.length - 1}
                          onClick={() => persist(moveTasbihItem(state, item.id, 'down'))}
                          aria-label="نقل لأسفل"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2D6B4] text-xs cursor-pointer disabled:opacity-35 dark:border-[#302A1E]"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {item.isCustom && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPhraseId(item.id);
                                setNewPhraseText(item.textAr);
                                setNewPhraseNote(item.noteAr ?? '');
                              }}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E2D6B4] px-2.5 text-xs cursor-pointer dark:border-[#302A1E]"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>تعديل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                persist(deleteCustomTasbihPhrase(state, item.id));
                                showToast('تم حذف الذكر الشخصي المخصص.');
                              }}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-300/70 px-2.5 text-xs text-red-700 cursor-pointer dark:border-red-900/60 dark:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>حذف</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelectPhraseAndCount(item.id, true)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#1A160E] px-3 text-xs font-bold text-[#F3D88B] cursor-pointer dark:bg-[#D4AF37] dark:text-[#14110A]"
                        >
                          <span>افتح بالعداد</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add / Edit Personal Custom Phrase */}
            <form
              onSubmit={handleSaveCustomPhrase}
              className="rounded-2xl border border-[#E5D7B1] bg-white p-5 space-y-3 dark:border-[#2A251A] dark:bg-[#121216]"
            >
              <h4 className="flex items-center gap-2 font-editorial text-lg font-bold">
                <Plus className="h-4 w-4 text-[#C89B2D]" aria-hidden="true" />
                <span>{editingPhraseId ? 'تعديل ذكر شخصي مخصص' : 'إضافة ذكر شخصي مخصص'}</span>
              </h4>
              <p className="text-xs text-[#625947] dark:text-[#B5AC98]">
                العبارات التي تضيفها تبقى خاصة بك ومميزة بعبارة «ذكر شخصي مخصص» ولا تُوسَم كأذكار موثقة.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  maxLength={220}
                  value={newPhraseText}
                  onChange={(e) => setNewPhraseText(e.target.value)}
                  placeholder="اكتب عبارة الذكر أو الدعاء الشخصي..."
                  className="min-h-[44px] rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3.5 text-sm outline-none focus:border-[#C89B2D] dark:border-[#3A3222] dark:bg-[#0D0D10]"
                />
                <input
                  type="text"
                  maxLength={180}
                  value={newPhraseNote}
                  onChange={(e) => setNewPhraseNote(e.target.value)}
                  placeholder="ملاحظة شخصية اختيارية..."
                  className="min-h-[44px] rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3.5 text-sm outline-none focus:border-[#C89B2D] dark:border-[#3A3222] dark:bg-[#0D0D10]"
                />
              </div>
              {phraseError && <p className="text-xs text-red-700 dark:text-red-300">{phraseError}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
                >
                  <span>{editingPhraseId ? 'حفظ التعديل' : 'إضافة إلى قائمتي'}</span>
                </button>
                {editingPhraseId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPhraseId(null);
                      setNewPhraseText('');
                      setNewPhraseNote('');
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-[#D9CAA0] px-4 text-xs cursor-pointer dark:border-[#3A3222]"
                  >
                    إلغاء التعديل
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* ================= 3. HIFZ ROYAL TASBIH (UNIFIED 3-MODE COUNTER) ================= */}
        {screen === 'counter' && selectedPhrase && (
          <div className="mx-auto max-w-2xl space-y-6 text-center">
            {/* 1. Quiet Celebration Banner on Target / Milestone */}
            {celebrationBanner && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-[#D4AF37]/60 bg-gradient-to-l from-[#1D180E] via-[#15120C] to-[#0E0D0A] px-5 py-4 text-right text-[#FBF2DA] shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-editorial text-lg font-bold text-[#F5DA8D]">
                      {celebrationBanner.titleAr}
                    </p>
                    <p className="text-xs leading-6 text-[#D8CEB8]">
                      {celebrationBanner.subtitleAr}
                    </p>
                    <p className="text-[11px] text-[#A89C83]">
                      الأعداد والمحطات أهداف شخصية تحفيزية فقط وليست أعدادًا شرعية ملزمة.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {celebrationBanner.hasBox && state.pendingBoxes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveBoxId(state.pendingBoxes[0].id);
                          setCelebrationBanner(null);
                          setScreen('gift-box');
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3.5 text-xs font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
                      >
                        <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>افتح صندوق الكنز</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCelebrationBanner(null)}
                      className="min-h-[38px] rounded-xl border border-white/20 px-3 text-xs font-semibold text-[#EFE7D2] cursor-pointer hover:bg-white/10"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Phrase Selection Bar (Favorites + Full Switcher) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-2 font-semibold text-[#6B614C] dark:text-[#CEC3AB]">
                  <span>اختر الذكر:</span>
                  <select
                    value={selectedPhrase.id}
                    onChange={(e) => handleSelectPhraseAndCount(e.target.value, false)}
                    className="h-10 max-w-[240px] rounded-xl border border-[#D9CAA0] bg-white px-3 text-xs font-semibold text-[#1C1A15] cursor-pointer dark:border-[#3A3222] dark:bg-[#121216] dark:text-[#F5EFE0]"
                  >
                    {orderedPhrases.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.textAr}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setScreen('select')}
                  className="text-xs font-semibold text-[#8C6A1D] cursor-pointer hover:underline dark:text-[#D4AF37]"
                >
                  إدارة الأذكار ←
                </button>
              </div>

              {favoritePhrases.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1 justify-start sm:justify-center">
                  {favoritePhrases.map((p) => {
                    const active = p.id === selectedPhrase.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPhraseAndCount(p.id, false)}
                        className={`shrink-0 min-h-[38px] rounded-xl border px-3.5 text-xs font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'border-[#C89B2D] bg-[#16130C] text-[#F4D98D] dark:border-[#D4AF37]'
                            : 'border-[#E5D7B1] bg-white text-[#4A4130] hover:border-[#C89B2D] dark:border-[#2A251A] dark:bg-[#121216] dark:text-[#D9CEB8]'
                        }`}
                      >
                        {p.shortLabelAr}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Current Phrase Heading */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#8C6A1D] dark:text-[#D4AF37]">
                {selectedPhrase.isCustom ? 'ذكر شخصي مخصص' : selectedPhrase.categoryLabelAr}
              </p>
              <h3 className="font-editorial text-2xl font-bold leading-relaxed sm:text-3xl">
                {selectedPhrase.textAr}
              </h3>
            </div>

            {/* 4 & 5. Active Royal Tasbih Stage + Unified Counter */}
            <RoyalTasbihStage
              visualMode={activeVisualMode}
              phraseTextAr={selectedPhrase.textAr}
              phraseCategoryAr={selectedPhrase.isCustom ? 'ذكر مخصص' : selectedPhrase.shortLabelAr}
              todayItemCount={selectedTodayCount}
              lifetimeItemCount={selectedLifetimeCount}
              todayTotal={state.todayTotal}
              dailyGoal={state.goalConfig.dailyGoal}
              goalsEnabled={state.goalConfig.enabled}
              dailyPct={dailyPct}
              tapPulse={tapPulse}
              accentHex={theme.accentHex}
              equipped={equipped}
              reduceMotion={effectiveReduceMotion}
              counterSize={counterSize}
              goldGlowLevel={goldGlowLevel}
              onTap={handleTap}
            />

            {preferredVisualMode === 'royal-3d-beads' && perfFallback.shouldFallback && (
              <p className="text-xs text-[#8C6A1D] dark:text-[#E5C97B]">
                {perfFallback.reasonAr} تم استخدام الشكل الدائري الملكي تلقائيًا للحفاظ على السلاسة.
              </p>
            )}

            {/* 6. Goal & Progress Bar */}
            <div className="rounded-2xl border border-[#E5D7B1] bg-white p-4 text-right space-y-2.5 dark:border-[#2A251A] dark:bg-[#121216]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#5E5646] dark:text-[#C5BBA5]">
                  {state.goalConfig.enabled ? 'تقدم الهدف اليومي الشخصي' : 'الأهداف متوقفة مؤقتًا'}
                </span>
                <span className="font-bold tabular-nums text-[#8C6A1D] dark:text-[#D4AF37]">
                  {state.todayTotal.toLocaleString('ar-EG')}
                  {state.goalConfig.enabled ? ` / ${state.goalConfig.dailyGoal.toLocaleString('ar-EG')} (${dailyPct}%)` : ''}
                </span>
              </div>
              {state.goalConfig.enabled && (
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFE7D2] dark:bg-[#232018]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-l from-[#F4D98D] via-[#D4AF37] to-[#9E7519] ${
                      effectiveReduceMotion ? '' : 'transition-[width] duration-200'
                    }`}
                    style={{ width: `${dailyPct}%` }}
                  />
                </div>
              )}
              <p className="text-[11px] tabular-nums text-[#756C59] dark:text-[#A89E89]">
                المحطة القادمة: {nextMilestone.target.toLocaleString('ar-EG')} تسبيحة · متبقٍ {nextMilestone.remaining.toLocaleString('ar-EG')}
              </p>
            </div>

            {/* 7, 8, 9. Core Controls: Undo, Reset (confirmed), Choose Tasbih Style */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={state.undoStack.length === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D9CAA0] bg-white px-4 text-xs font-semibold cursor-pointer disabled:opacity-40 dark:border-[#3A3222] dark:bg-[#121216]"
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                <span>تراجع</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmModal({ kind: 'reset-item', phraseLabel: selectedPhrase.textAr })}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-300/70 bg-white px-4 text-xs font-semibold text-red-700 cursor-pointer dark:border-red-900/60 dark:bg-[#121216] dark:text-red-300"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>تصفير عداد اليوم</span>
              </button>

              <button
                type="button"
                onClick={() => setStylePickerOpen((prev) => !prev)}
                aria-expanded={stylePickerOpen}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C89B2D] bg-[#16130C] px-4 text-xs font-bold text-[#F4D98D] cursor-pointer hover:bg-[#262015] dark:border-[#D4AF37]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>اختر شكل مسبحتك</span>
              </button>
            </div>

            {/* «اختر شكل مسبحتك» Clean Expandable Panel */}
            {stylePickerOpen && (
              <div className="rounded-2xl border border-[#D4AF37]/50 bg-white p-4 text-right space-y-3 dark:bg-[#121216]">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-editorial text-lg font-bold">اختر شكل مسبحتك المفضل</h4>
                  <button
                    type="button"
                    onClick={() => setStylePickerOpen(false)}
                    className="text-xs font-semibold text-[#6B614C] cursor-pointer dark:text-[#B5AC98]"
                  >
                    إغلاق
                  </button>
                </div>
                <p className="text-[11px] text-[#756C59] dark:text-[#A49B87]">
                  تغيير الشكل يغيّر العرض البصري فقط ولا يغيّر العداد أو الذكر أو الأهداف أو السجل أو الكنوز.
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {TASBIH_VISUAL_MODES.map((mode) => {
                    const selected = preferredVisualMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => handleSelectVisualMode(mode.id)}
                        className={`rounded-xl border p-3.5 text-right cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#C89B2D] bg-[#16130C] text-[#FAF1DC] dark:border-[#D4AF37]'
                            : 'border-[#E5D7B1] bg-[#FCFAF4] hover:border-[#C89B2D] dark:border-[#2A251A] dark:bg-[#0D0D10]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className={selected ? 'text-[#F0D58B] font-semibold' : 'text-[#8C6A1D] dark:text-[#D4AF37]'}>
                            {mode.badgeAr}
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 text-[#F0D58B]" aria-hidden="true" />}
                        </div>
                        <p className="mt-1.5 text-sm font-bold">{mode.labelAr}</p>
                        <p className={`mt-1 text-[11px] leading-5 ${selected ? 'text-[#D6CBB3]' : 'text-[#625947] dark:text-[#A99F8A]'}`}>
                          {mode.shortDescAr}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 10. Quick Sound, Vibration, Motion, Size & Glow Settings */}
            <div className="rounded-2xl border border-[#E5D7B1] bg-white p-4 text-right space-y-3 dark:border-[#2A251A] dark:bg-[#121216]">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => persist(updateTasbihSettings(state, { soundEnabled: !state.settings.soundEnabled }))}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold cursor-pointer ${
                    state.settings.soundEnabled
                      ? 'border-[#C89B2D] bg-[#D4AF37]/15 text-[#7A5A12] dark:text-[#F4D98D]'
                      : 'border-[#D9CAA0] dark:border-[#3A3222]'
                  }`}
                >
                  {state.settings.soundEnabled ? (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{state.settings.soundEnabled ? 'الصوت مفعّل' : 'الصوت صامت'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => persist(updateTasbihSettings(state, { vibrationEnabled: !state.settings.vibrationEnabled }))}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold cursor-pointer ${
                    state.settings.vibrationEnabled
                      ? 'border-[#C89B2D] bg-[#D4AF37]/15 text-[#7A5A12] dark:text-[#F4D98D]'
                      : 'border-[#D9CAA0] dark:border-[#3A3222]'
                  }`}
                >
                  <span>{state.settings.vibrationEnabled ? 'الاهتزاز مفعّل' : 'الاهتزاز متوقف'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => persist(updateTasbihSettings(state, { reduceMotion: !state.settings.reduceMotion }))}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold cursor-pointer ${
                    state.settings.reduceMotion
                      ? 'border-[#C89B2D] bg-[#D4AF37]/15 text-[#7A5A12] dark:text-[#F4D98D]'
                      : 'border-[#D9CAA0] dark:border-[#3A3222]'
                  }`}
                >
                  <span>{state.settings.reduceMotion ? 'الحركة مخفّفة' : 'الحركة طبيعية'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 border-t border-[#ECE2C8] pt-3 text-xs dark:border-[#242016]">
                <label className="inline-flex items-center gap-2">
                  <span className="text-[#625947] dark:text-[#B5AC98]">حجم العداد:</span>
                  <select
                    value={counterSize}
                    onChange={(e) => persist(updateTasbihSettings(state, { counterSize: e.target.value as TasbihCounterSize }))}
                    className="h-9 rounded-lg border border-[#D9CAA0] bg-[#FCFAF4] px-2.5 text-xs cursor-pointer dark:border-[#3A3222] dark:bg-[#0D0D10]"
                  >
                    {(Object.entries(COUNTER_SIZE_LABELS_AR) as Array<[TasbihCounterSize, string]>).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-2">
                  <span className="text-[#625947] dark:text-[#B5AC98]">الإضاءة الذهبية:</span>
                  <select
                    value={goldGlowLevel}
                    onChange={(e) => persist(updateTasbihSettings(state, { goldGlowLevel: e.target.value as TasbihGoldGlowLevel }))}
                    className="h-9 rounded-lg border border-[#D9CAA0] bg-[#FCFAF4] px-2.5 text-xs cursor-pointer dark:border-[#3A3222] dark:bg-[#0D0D10]"
                  >
                    {(Object.entries(GOLD_GLOW_LABELS_AR) as Array<[TasbihGoldGlowLevel, string]>).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* 11. Direct Treasure Vault Access */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setScreen('cabinet')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>فتح خزانة الكنوز ({state.cabinet.length})</span>
              </button>
              {state.pendingBoxes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveBoxId(state.pendingBoxes[0].id);
                    setScreen('gift-box');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C89B2D] bg-[#16130C] px-5 text-xs font-bold text-[#F4D98D] cursor-pointer hover:bg-[#262015]"
                >
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  <span>صندوق كنز جاهز ({state.pendingBoxes.length})</span>
                </button>
              )}
            </div>

            {/* 12. Daily Achievement Summary */}
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-[#E5D7B1] bg-white p-3 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-[11px] text-[#6B614C] dark:text-[#AEA48E]">اليوم</p>
                <p className="mt-0.5 font-editorial text-xl font-bold tabular-nums">
                  {state.todayTotal.toLocaleString('ar-EG')}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5D7B1] bg-white p-3 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-[11px] text-[#6B614C] dark:text-[#AEA48E]">الإجمالي الكلي</p>
                <p className="mt-0.5 font-editorial text-xl font-bold tabular-nums text-[#8C6A1D] dark:text-[#D4AF37]">
                  {state.totalLifetime.toLocaleString('ar-EG')}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5D7B1] bg-white p-3 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-[11px] text-[#6B614C] dark:text-[#AEA48E]">الكنوز</p>
                <p className="mt-0.5 font-editorial text-xl font-bold tabular-nums">
                  {state.cabinet.length.toLocaleString('ar-EG')}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ================= 4. DAILY GOALS ================= */}
        {screen === 'goals' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-editorial text-2xl font-bold">الأهداف الشخصية اليومية</h3>
                <p className="mt-1 text-xs text-[#625947] dark:text-[#B5AC98]">
                  هذه أهداف شخصية تحفيزية فقط لتنظيم الاستمرار وليست أعدادًا شرعية ملزمة. يمكنك إيقافها مؤقتًا في أي وقت.
                </p>
              </div>
              <button
                type="button"
                onClick={() => persist(toggleGoalsEnabled(state, !state.goalConfig.enabled))}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-bold cursor-pointer ${
                  state.goalConfig.enabled
                    ? 'border-[#C89B2D] bg-[#D4AF37]/15 text-[#7A5A12] dark:text-[#F3D88B]'
                    : 'border-[#D9CAA0] bg-white text-[#5D5443] dark:border-[#3A3222] dark:bg-[#121216] dark:text-[#BFB5A0]'
                }`}
              >
                {state.goalConfig.enabled ? (
                  <>
                    <PauseCircle className="h-4 w-4" aria-hidden="true" />
                    <span>إيقاف الأهداف مؤقتًا</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="h-4 w-4" aria-hidden="true" />
                    <span>إعادة تفعيل الأهداف</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {GOAL_PRESETS.map((preset) => {
                const active = state.goalConfig.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      const next = setGoalPreset(state, preset.id);
                      persist(next);
                      setCustomDailyInput(String(next.goalConfig.dailyGoal));
                      setCustomMilestonesInput(next.goalConfig.milestones.join(', '));
                      showToast(`تم اختيار نمط «${preset.labelAr}».`);
                    }}
                    className={`rounded-2xl border p-4 text-right cursor-pointer transition-colors ${
                      active
                        ? 'border-[#C89B2D] bg-[#16130C] text-[#FAF1DC] dark:border-[#D4AF37]'
                        : 'border-[#E5D7B1] bg-white hover:border-[#C89B2D] dark:border-[#2A251A] dark:bg-[#121216]'
                    }`}
                  >
                    <p className="font-editorial text-lg font-bold">{preset.labelAr}</p>
                    <p className={`mt-1 text-xs leading-6 ${active ? 'text-[#D6CBB3]' : 'text-[#635A48] dark:text-[#B1A792]'}`}>
                      {preset.descriptionAr}
                    </p>
                    <p className={`mt-3 text-xs font-bold tabular-nums ${active ? 'text-[#F0D58B]' : 'text-[#8C6A1D] dark:text-[#D4AF37]'}`}>
                      المحطات: {preset.milestones.join(' / ')}
                    </p>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleSaveCustomGoals}
              className="rounded-2xl border border-[#E5D7B1] bg-white p-5 space-y-4 dark:border-[#2A251A] dark:bg-[#121216]"
            >
              <h4 className="font-editorial text-lg font-bold">تخصيص الهدف والمحطات</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-xs font-semibold">
                  <span>الهدف اليومي الشخصي</span>
                  <input
                    type="number"
                    min={1}
                    max={1000000}
                    value={customDailyInput}
                    onChange={(e) => setCustomDailyInput(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3.5 text-sm tabular-nums dark:border-[#3A3222] dark:bg-[#0D0D10]"
                  />
                </label>
                <label className="block space-y-1.5 text-xs font-semibold">
                  <span>المحطات المتصاعدة (مفصولة بفاصلة)</span>
                  <input
                    type="text"
                    value={customMilestonesInput}
                    onChange={(e) => setCustomMilestonesInput(e.target.value)}
                    placeholder="مثال: 33, 66, 99, 150"
                    className="h-11 w-full rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3.5 text-sm tabular-nums dark:border-[#3A3222] dark:bg-[#0D0D10]"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>حفظ الأهداف المخصصة</span>
              </button>
            </form>
          </div>
        )}

        {/* ================= 5. MILESTONES & CHALLENGES ================= */}
        {screen === 'milestones' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-editorial text-2xl font-bold">خريطة المحطات القادمة</h3>
              <p className="mt-1 text-xs text-[#625947] dark:text-[#B5AC98]">
                كل محطة تُنجزها تفتح لك صندوق هدية ذهبيًا تختار فيه هديتك بنفسك دون تكرار. التوقف لا يُفقدك أي إنجاز سابق.
              </p>
            </div>

            <div
              className={
                equipped.milestone_style === 'minimal-timeline'
                  ? 'divide-y divide-[#E5D7B1] rounded-2xl border border-[#E5D7B1] bg-white dark:divide-[#2A251A] dark:border-[#2A251A] dark:bg-[#121216]'
                  : 'grid gap-3 sm:grid-cols-3 lg:grid-cols-4'
              }
            >
              {adaptiveMilestones.map((m) => {
                const done = state.totalLifetime >= m || state.achievedMilestones.includes(m);
                const isNext = m === nextMilestone.target;
                if (equipped.milestone_style === 'minimal-timeline') {
                  return (
                    <div key={m} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                      <span className="font-editorial text-lg font-bold tabular-nums">
                        {m.toLocaleString('ar-EG')}
                      </span>
                      <span className="text-[#5E5646] dark:text-[#B9B09C]">
                        {done ? 'مكتملة' : isNext ? `متبقٍ ${Math.max(0, m - state.totalLifetime).toLocaleString('ar-EG')}` : 'محطة قادمة'}
                      </span>
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                      ) : (
                        <Gift className={`h-4 w-4 ${isNext ? 'text-[#C89B2D]' : 'text-[#A0947A]'}`} aria-hidden="true" />
                      )}
                    </div>
                  );
                }
                return (
                  <div
                    key={m}
                    className={`border p-4 ${
                      equipped.milestone_style === 'royal-seals' ? 'rounded-full text-center aspect-square flex flex-col items-center justify-center' : 'rounded-2xl'
                    } ${
                      done
                        ? 'border-[#12694D]/40 bg-[#EFF7F3] dark:border-[#5CC4A0]/35 dark:bg-[#10221C]'
                        : isNext
                          ? 'border-[#C89B2D] bg-[#FAF2DD] dark:border-[#D4AF37] dark:bg-[#1C180E]'
                          : 'border-[#E5D7B1] bg-white dark:border-[#2A251A] dark:bg-[#121216]'
                    }`}
                  >
                    <div className={`flex items-center gap-2 ${equipped.milestone_style === 'royal-seals' ? 'flex-col' : 'justify-between'}`}>
                      <span className="font-editorial text-2xl font-bold tabular-nums">
                        {m.toLocaleString('ar-EG')}
                      </span>
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                      ) : (
                        <Gift className={`h-5 w-5 ${isNext ? 'text-[#C89B2D]' : 'text-[#A0947A]'}`} aria-hidden="true" />
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-[#5E5646] dark:text-[#B9B09C]">
                      {done ? 'مكتملة' : isNext ? `متبقٍ ${Math.max(0, m - state.totalLifetime).toLocaleString('ar-EG')}` : 'محطة قادمة'}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Optional Personal Challenges (Day / Week / Month) */}
            <section className="space-y-4 rounded-2xl border border-[#E5D7B1] bg-white p-5 dark:border-[#2A251A] dark:bg-[#121216]">
              <h4 className="font-editorial text-xl font-bold">تحديات شخصية اختيارية (يوم / أسبوع / شهر)</h4>
              <p className="text-xs text-[#625947] dark:text-[#B5AC98]">
                دون ضغط أو خسارة للتقدم السابق عند الغياب أو الانشغال.
              </p>

              <form onSubmit={handleAddChallenge} className="grid gap-3 sm:grid-cols-4">
                <select
                  value={challengePeriod}
                  onChange={(e) => setChallengePeriod(e.target.value as DhikrChallengePeriod)}
                  className="h-11 rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3 text-xs font-semibold dark:border-[#3A3222] dark:bg-[#0D0D10]"
                >
                  <option value="day">تحدي يوم</option>
                  <option value="week">تحدي أسبوع</option>
                  <option value="month">تحدي شهر</option>
                </select>
                <input
                  type="text"
                  maxLength={80}
                  value={challengeTitle}
                  onChange={(e) => setChallengeTitle(e.target.value)}
                  placeholder="اسم التحدي الشخصي"
                  className="h-11 rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3 text-xs dark:border-[#3A3222] dark:bg-[#0D0D10]"
                />
                <input
                  type="number"
                  min={10}
                  max={1000000}
                  value={challengeTarget}
                  onChange={(e) => setChallengeTarget(e.target.value)}
                  placeholder="الهدف الرقمي"
                  className="h-11 rounded-xl border border-[#D9CAA0] bg-[#FCFAF4] px-3 text-xs tabular-nums dark:border-[#3A3222] dark:bg-[#0D0D10]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-[#D4AF37] px-4 text-xs font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
                >
                  إضافة تحدٍ
                </button>
              </form>

              {state.challenges.length === 0 ? (
                <p className="text-xs text-[#6B614C] dark:text-[#AFA692]">لا توجد تحديات شخصية نشطة حاليًا.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {state.challenges.map((ch) => {
                    const current = getPeriodProgressForChallenge(state, ch.period);
                    const pct = Math.min(100, Math.round((current / Math.max(1, ch.targetCount)) * 100));
                    const periodLabel = ch.period === 'day' ? 'يومي' : ch.period === 'week' ? 'أسبوعي' : 'شهري';
                    return (
                      <div key={ch.id} className="rounded-xl border border-[#E5D7B1] p-4 dark:border-[#2A251A]">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold text-[#8C6A1D] dark:text-[#D4AF37]">تحدٍ {periodLabel}</p>
                            <p className="font-bold text-sm">{ch.titleAr}</p>
                          </div>
                          <button
                            type="button"
                            aria-label="حذف التحدي"
                            onClick={() => persist(removePersonalChallenge(state, ch.id))}
                            className="text-xs text-[#8A7F6A] cursor-pointer hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EFE7D2] dark:bg-[#232018]">
                          <div className="h-full rounded-full bg-[#D4AF37]" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="mt-1.5 text-xs tabular-nums text-[#625947] dark:text-[#B5AC98]">
                          {ch.completedAtIso ? 'مكتمل بحمد الله' : `${current.toLocaleString('ar-EG')} / ${ch.targetCount.toLocaleString('ar-EG')} (${pct}%)`}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ================= 6. FIVE MYSTERY TREASURE BOXES (with graceful fallback to classic chest) ================= */}
        {screen === 'gift-box' && (
          mysteryConfig.enabled ? (
            <MysteryTreasureBoxes
              state={state}
              activeBox={activeBox}
              catalog={catalog}
              config={mysteryConfig}
              defaultRecipientName={defaultCertName}
              soundEnabled={state.settings.soundEnabled}
              skipAnimationDefault={Boolean(state.settings.skipBoxAnimation)}
              reduceMotion={Boolean(state.settings.reduceMotion) || osReducedMotion}
              nextMilestoneRemaining={nextMilestone.remaining}
              nextMilestoneTarget={nextMilestone.target}
              onToggleSound={(enabled) => persist(updateTasbihSettings(state, { soundEnabled: enabled }))}
              onToggleSkipAnimation={(skip) => persist(updateTasbihSettings(state, { skipBoxAnimation: skip }))}
              onToggleReduceMotion={(reduce) => persist(updateTasbihSettings(state, { reduceMotion: reduce }))}
              onLockAndDraw={handleLockAndDrawMysteryBox}
              onMarkRevealed={handleMarkMysteryBoxRevealed}
              onAddGiftToCabinet={handleCommitMysteryBoxGift}
              onStartNewCycle={handleStartNewCycle}
              onGoCabinet={() => setScreen('cabinet')}
              onGoCounter={() => setScreen('counter')}
            />
          ) : (
            <TreasureVaultChest
              milestoneCount={activeBox?.milestoneCount ?? nextMilestone.target}
              pendingCount={state.pendingBoxes.length}
              previewTier={cycleStats.choices[0]?.tier ?? 'royal'}
              soundEnabled={state.settings.soundEnabled}
              skipAnimationDefault={Boolean(state.settings.skipBoxAnimation)}
              nextMilestoneRemaining={nextMilestone.remaining}
              nextMilestoneTarget={nextMilestone.target}
              onToggleSkipAnimation={(skip) => persist(updateTasbihSettings(state, { skipBoxAnimation: skip }))}
              onOpenComplete={() => activeBox && handleOpenBoxNow(activeBox.id)}
              onGoCounter={() => setScreen('counter')}
            />
          )
        )}

        {/* ================= 7. GIFT PICK WITH FULL PRE-PICK PREVIEW ================= */}
        {screen === 'gift-pick' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-2xl font-bold">اختر كنزك من الصندوق</h3>
                <p className="mt-1 text-xs text-[#625947] dark:text-[#B5AC98]">
                  الدورة الحالية: {state.currentCycle} · المتبقي قبل اكتمال الدورة: {cycleStats.remainingInCycle} كنز · يمكنك المعاينة الكاملة قبل الاختيار
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScreen('gift-box')}
                className="text-xs font-semibold text-[#8C6A1D] cursor-pointer dark:text-[#D4AF37]"
              >
                ← العودة للصندوق
              </button>
            </div>

            {cycleExhausted || offeredChoices.length === 0 ? (
              <div className="rounded-2xl border border-[#D4AF37]/40 bg-white p-7 text-center space-y-4 dark:bg-[#121216]">
                <Award className="mx-auto h-10 w-10 text-[#C89B2D]" aria-hidden="true" />
                <h4 className="font-editorial text-2xl font-bold">اكتملت جميع كنوز الدورة الحالية</h4>
                <p className="mx-auto max-w-md text-xs leading-6 text-[#625947] dark:text-[#B5AC98]">
                  جمعت كل الهدايا المنشورة في الدورة رقم {state.currentCycle}. عند بدء دورة جديدة تبقى جميع مقتنياتك السابقة محفوظة بالكامل في «كنوزي».
                </p>
                <button
                  type="button"
                  onClick={handleStartNewCycle}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#D4AF37] px-6 text-sm font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>بدء دورة كنوز جديدة</span>
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {offeredChoices.map((gift) => {
                  const Icon = getTreasureTypeIcon(gift.type);
                  const tierMeta = TREASURE_TIERS[gift.tier ?? 'daily'] ?? TREASURE_TIERS.daily;
                  const ownedBefore = isGiftPreviouslyOwned(state, gift.id);
                  return (
                    <div
                      key={gift.id}
                      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition-colors hover:border-[#C89B2D] dark:bg-[#121216] dark:hover:border-[#D4AF37] ${tierMeta.borderClass}`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className={`inline-flex items-center gap-1.5 font-semibold ${tierMeta.textClass}`}>
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            <span>{tierMeta.labelAr}</span>
                          </span>
                          <span className="text-[11px] font-semibold text-[#7A715F] dark:text-[#A39A87]">
                            {ownedBefore ? 'مقتنى سابقًا' : 'هدية جديدة'}
                          </span>
                        </div>
                        <h4 className="mt-3 font-editorial text-xl font-bold">{gift.titleAr}</h4>
                        <p className="mt-1 text-[11px] font-medium text-[#8C6A1D] dark:text-[#D4AF37]">
                          {GIFT_TYPE_LABELS_AR[gift.type]} · {gift.collectionNameAr ?? gift.categoryAr}
                        </p>
                        <p className="mt-1.5 text-xs leading-6 text-[#5E5646] dark:text-[#B9B09C]">
                          {gift.descriptionAr}
                        </p>
                        <p className="mt-2 text-[11px] text-[#7D7461] dark:text-[#9F9684]">
                          المصدر: {gift.sourceLabelAr}
                        </p>
                      </div>

                      <div className="mt-5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setPrePickPreviewGift(gift)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/60 px-3 text-xs font-bold text-[#7A5A12] cursor-pointer hover:bg-[#FAF2DD] dark:text-[#F3D88B] dark:hover:bg-[#1B1810]"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                          <span>معاينة قبل الاختيار</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClaimGift(gift.id)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#18150E] px-3 text-xs font-bold text-[#F3D88B] cursor-pointer hover:bg-[#2B2416] dark:bg-[#D4AF37] dark:text-[#14110A] dark:hover:bg-[#E7C86B]"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>اعتماد الهدية</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= 8. CABINET (خزانة «كنوزي») ================= */}
        {screen === 'cabinet' && (
          <TreasureVaultCabinet
            state={state}
            defaultRecipientName={defaultCertName}
            onPersist={persist}
            onOpenUrl={handleOpenGiftLink}
            onNotify={showToast}
            onGoCounter={() => setScreen('counter')}
          />
        )}

        {/* ================= 9. HISTORY ================= */}
        {screen === 'history' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-2xl font-bold">سجل التسبيح</h3>
                <p className="mt-1 text-xs text-[#625947] dark:text-[#B5AC98]">
                  يعرض أحدث {state.history.length} حركة محفوظة على جهازك.
                </p>
              </div>
              {state.history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmModal({ kind: 'clear-history' })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-300/70 px-3.5 text-xs font-semibold text-red-700 cursor-pointer dark:border-red-900/60 dark:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>مسح السجل فقط</span>
                </button>
              )}
            </div>

            {state.history.length === 0 ? (
              <div className="rounded-2xl border border-[#E5D7B1] bg-white p-8 text-center text-xs text-[#625947] dark:border-[#2A251A] dark:bg-[#121216] dark:text-[#B5AC98]">
                لا توجد تسجيلات بعد. ستظهر هنا كل تسبيحة تضغطها من العداد المركزي.
              </div>
            ) : (
              <div className="max-h-[420px] divide-y divide-[#ECE2C8] overflow-y-auto rounded-2xl border border-[#E5D7B1] bg-white dark:divide-[#242016] dark:border-[#2A251A] dark:bg-[#121216]">
                {state.history.map((entry) => (
                  <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-sm">{entry.phraseTextAr}</p>
                      <p className="mt-0.5 text-[#756C59] dark:text-[#A49B87]">
                        {new Date(entry.timestampIso).toLocaleString('ar-EG')}
                      </p>
                    </div>
                    <span className="font-bold tabular-nums text-[#8C6A1D] dark:text-[#D4AF37]">
                      +{entry.delta} · مجموع اليوم: {entry.resultingTodayTotal.toLocaleString('ar-EG')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= 10. STATS ================= */}
        {screen === 'stats' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-editorial text-2xl font-bold">إحصائيات الاستمرار الشخصية</h3>
              <p className="mt-1 text-xs text-[#625947] dark:text-[#B5AC98]">
                مؤشرات كمية للاستمرارية الشخصية فقط — لا تقيس النية ولا الإخلاص ولا الأجر الديني.
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#E5D7B1] bg-white p-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-xs text-[#6B614C] dark:text-[#AEA48E]">اليوم</p>
                <p className="mt-1 font-editorial text-3xl font-bold tabular-nums">{state.todayTotal.toLocaleString('ar-EG')}</p>
              </div>
              <div className="rounded-2xl border border-[#E5D7B1] bg-white p-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-xs text-[#6B614C] dark:text-[#AEA48E]">آخر 7 أيام</p>
                <p className="mt-1 font-editorial text-3xl font-bold tabular-nums">
                  {weeklyStats.reduce((s, d) => s + d.count, 0).toLocaleString('ar-EG')}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5D7B1] bg-white p-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-xs text-[#6B614C] dark:text-[#AEA48E]">آخر 30 يومًا</p>
                <p className="mt-1 font-editorial text-3xl font-bold tabular-nums">{monthlyTotal.toLocaleString('ar-EG')}</p>
              </div>
              <div className="rounded-2xl border border-[#E5D7B1] bg-white p-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <p className="text-xs text-[#6B614C] dark:text-[#AEA48E]">الإجمالي التراكمي</p>
                <p className="mt-1 font-editorial text-3xl font-bold tabular-nums text-[#8C6A1D] dark:text-[#D4AF37]">
                  {state.totalLifetime.toLocaleString('ar-EG')}
                </p>
              </div>
            </div>

            {/* 7-Day Simple Accessible Bar Chart */}
            <section className="rounded-2xl border border-[#E5D7B1] bg-white p-5 dark:border-[#2A251A] dark:bg-[#121216]">
              <h4 className="font-editorial text-lg font-bold">النشاط خلال آخر 7 أيام</h4>
              <div className="mt-5 grid grid-cols-7 items-end gap-2 h-40">
                {(() => {
                  const maxVal = Math.max(1, ...weeklyStats.map((d) => d.count));
                  return weeklyStats.map((day) => {
                    const heightPct = day.count > 0 ? Math.max(10, Math.round((day.count / maxVal) * 100)) : 4;
                    return (
                      <div key={day.dateKey} className="flex h-full flex-col items-center justify-end gap-1.5">
                        <span className="text-[11px] font-bold tabular-nums text-[#625947] dark:text-[#BFB5A0]">
                          {day.count > 0 ? day.count : ''}
                        </span>
                        <div
                          className={`w-full max-w-[38px] rounded-t-lg transition-[height] duration-300 ${
                            day.isToday ? 'bg-[#D4AF37]' : 'bg-[#D8C798] dark:bg-[#4E4226]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                          title={`${day.labelAr}: ${day.count}`}
                        />
                        <span className="text-[11px] text-[#6B614C] dark:text-[#A69C88]">{day.labelAr}</span>
                      </div>
                    );
                  });
                })()}
              </div>
            </section>

            {/* Most Used Phrases */}
            <section className="rounded-2xl border border-[#E5D7B1] bg-white p-5 space-y-3 dark:border-[#2A251A] dark:bg-[#121216]">
              <h4 className="font-editorial text-lg font-bold">أكثر الأذكار استخدامًا</h4>
              {mostUsed.length === 0 ? (
                <p className="text-xs text-[#6B614C] dark:text-[#AFA692]">لم تُسجل بيانات كافية بعد.</p>
              ) : (
                <div className="space-y-3">
                  {mostUsed.map((row) => (
                    <div key={row.phrase.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold">{row.phrase.textAr}</span>
                        <span className="tabular-nums text-[#8C6A1D] dark:text-[#D4AF37]">
                          {row.count.toLocaleString('ar-EG')} ({row.sharePct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE7D2] dark:bg-[#232018]">
                        <div className="h-full rounded-full bg-[#D4AF37]" style={{ width: `${row.sharePct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ================= 11. SETTINGS ================= */}
        {screen === 'settings' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-editorial text-2xl font-bold">إعدادات رحلة الذكر</h3>
              <p className="mt-1 text-xs text-[#625947] dark:text-[#B5AC98]">
                تحكم في الصوت، الاهتزاز، الثيمات المفتوحة، التذكير الاختياري، والمزامنة السحابية.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E5D7B1] bg-white p-5 space-y-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <h4 className="font-editorial text-lg font-bold">التفاعل والصوت</h4>
                <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                  <span>صوت تسبيح ناعم اختياري</span>
                  <input
                    type="checkbox"
                    checked={state.settings.soundEnabled}
                    onChange={(e) => persist(updateTasbihSettings(state, { soundEnabled: e.target.checked }))}
                    className="h-5 w-5 accent-[#D4AF37]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => playSoftTasbihChime()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D9CAA0] px-3 text-xs font-semibold cursor-pointer dark:border-[#3A3222]"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>تجربة النغمة الهادئة</span>
                </button>
                <label className="flex items-center justify-between gap-3 border-t border-[#ECE2C8] pt-3 text-sm cursor-pointer dark:border-[#242016]">
                  <span>اهتزاز لطيف على الهواتف المدعومة</span>
                  <input
                    type="checkbox"
                    checked={state.settings.vibrationEnabled}
                    onChange={(e) => persist(updateTasbihSettings(state, { vibrationEnabled: e.target.checked }))}
                    className="h-5 w-5 accent-[#D4AF37]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 border-t border-[#ECE2C8] pt-3 text-sm cursor-pointer dark:border-[#242016]">
                  <span>تقليل الحركة والتأثيرات</span>
                  <input
                    type="checkbox"
                    checked={Boolean(state.settings.reduceMotion)}
                    onChange={(e) => persist(updateTasbihSettings(state, { reduceMotion: e.target.checked }))}
                    className="h-5 w-5 accent-[#D4AF37]"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3 border-t border-[#ECE2C8] pt-3 text-xs dark:border-[#242016]">
                  <label className="space-y-1">
                    <span className="block font-medium">حجم العداد</span>
                    <select
                      value={counterSize}
                      onChange={(e) => persist(updateTasbihSettings(state, { counterSize: e.target.value as TasbihCounterSize }))}
                      className="h-9 w-full rounded-lg border border-[#D9CAA0] bg-[#FCFAF4] px-2.5 text-xs dark:border-[#3A3222] dark:bg-[#0D0D10]"
                    >
                      {(Object.entries(COUNTER_SIZE_LABELS_AR) as Array<[TasbihCounterSize, string]>).map(([val, label]) => (
                        <option key={val} value={val}>{label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="block font-medium">الإضاءة الذهبية</span>
                    <select
                      value={goldGlowLevel}
                      onChange={(e) => persist(updateTasbihSettings(state, { goldGlowLevel: e.target.value as TasbihGoldGlowLevel }))}
                      className="h-9 w-full rounded-lg border border-[#D9CAA0] bg-[#FCFAF4] px-2.5 text-xs dark:border-[#3A3222] dark:bg-[#0D0D10]"
                    >
                      {(Object.entries(GOLD_GLOW_LABELS_AR) as Array<[TasbihGoldGlowLevel, string]>).map(([val, label]) => (
                        <option key={val} value={val}>{label}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="border-t border-[#ECE2C8] pt-3 text-xs dark:border-[#242016]">
                  <p className="mb-2 font-medium">شكل المسبحة المفضل</p>
                  <div className="flex flex-wrap gap-1.5">
                    {TASBIH_VISUAL_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectVisualMode(m.id)}
                        className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-semibold cursor-pointer ${
                          preferredVisualMode === m.id
                            ? 'border-[#C89B2D] bg-[#16130C] text-[#F4D98D]'
                            : 'border-[#D9CAA0] dark:border-[#3A3222]'
                        }`}
                      >
                        {m.labelAr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5D7B1] bg-white p-5 space-y-4 dark:border-[#2A251A] dark:bg-[#121216]">
                <h4 className="flex items-center gap-2 font-editorial text-lg font-bold">
                  <Bell className="h-4 w-4 text-[#C89B2D]" aria-hidden="true" />
                  <span>تذكير يومي اختياري</span>
                </h4>
                <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                  <span>تفعيل التذكير داخل الجلسة</span>
                  <input
                    type="checkbox"
                    checked={state.settings.reminderEnabled}
                    onChange={(e) => persist(updateTasbihSettings(state, { reminderEnabled: e.target.checked }))}
                    className="h-5 w-5 accent-[#D4AF37]"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="time"
                    value={state.settings.reminderTime}
                    onChange={(e) => persist(updateTasbihSettings(state, { reminderTime: e.target.value }))}
                    className="h-10 rounded-lg border border-[#D9CAA0] bg-[#FCFAF4] px-3 text-xs tabular-nums dark:border-[#3A3222] dark:bg-[#0D0D10]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleRequestNotif()}
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-[#D9CAA0] px-3 text-xs font-semibold cursor-pointer dark:border-[#3A3222]"
                  >
                    طلب إذن المتصفح
                  </button>
                </div>
                <p className="text-[11px] leading-5 text-[#756C59] dark:text-[#A49B87]">
                  إفصاح تقني شفاف: تعمل إشعارات المتصفح المجانية أثناء فتح التطبيق فقط ولا تعتمد على خادم إرسال في الخلفية.
                </p>
              </div>
            </div>

            {/* Cosmetic Unlocked Themes & Titles */}
            <div className="rounded-2xl border border-[#E5D7B1] bg-white p-5 space-y-4 dark:border-[#2A251A] dark:bg-[#121216]">
              <h4 className="font-editorial text-lg font-bold">مظاهر رحلة الذكر والألقاب التحفيزية</h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.values(DHIKR_THEMES).map((t) => {
                  const unlocked = state.settings.unlockedThemeIds.includes(t.id);
                  const active = state.settings.themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => persist(applyUnlockedTheme(state, t.id))}
                      className={`rounded-xl border p-3.5 text-right transition-colors ${
                        active
                          ? 'border-[#C89B2D] bg-[#FAF2DD] dark:border-[#D4AF37] dark:bg-[#1C180E]'
                          : unlocked
                            ? 'border-[#E5D7B1] cursor-pointer hover:border-[#C89B2D] dark:border-[#2A251A]'
                            : 'border-[#E5D7B1]/60 opacity-55 cursor-not-allowed dark:border-[#2A251A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="h-4 w-4 rounded-full border border-black/20" style={{ backgroundColor: t.accentHex }} />
                        {!unlocked && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                        {active && <CheckCircle2 className="h-4 w-4 text-[#8C6A1D] dark:text-[#D4AF37]" aria-hidden="true" />}
                      </div>
                      <p className="mt-2 text-sm font-bold">{t.nameAr}</p>
                      <p className="mt-0.5 text-[11px] text-[#6B614C] dark:text-[#AEA48E]">{unlocked ? t.descAr : 'يُفتح عبر صناديق الهدايا'}</p>
                    </button>
                  );
                })}
              </div>
              {state.settings.unlockedTitlesAr.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[#ECE2C8] pt-3 dark:border-[#242016]">
                  <span className="text-xs font-semibold">اللقب النشط:</span>
                  <button
                    type="button"
                    onClick={() => persist(applyUnlockedTitle(state, ''))}
                    className={`min-h-[34px] rounded-lg border px-3 text-xs cursor-pointer ${
                      !state.settings.activeTitleAr ? 'border-[#C89B2D] bg-[#D4AF37]/15 font-bold' : 'border-[#D9CAA0] dark:border-[#3A3222]'
                    }`}
                  >
                    بدون لقب
                  </button>
                  {state.settings.unlockedTitlesAr.map((title) => (
                    <button
                      key={title}
                      type="button"
                      onClick={() => persist(applyUnlockedTitle(state, title))}
                      className={`min-h-[34px] rounded-lg border px-3 text-xs cursor-pointer ${
                        state.settings.activeTitleAr === title ? 'border-[#C89B2D] bg-[#D4AF37]/15 font-bold' : 'border-[#D9CAA0] dark:border-[#3A3222]'
                      }`}
                    >
                      {title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cloud Sync & Safe Reset */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E5D7B1] bg-white p-5 space-y-3 dark:border-[#2A251A] dark:bg-[#121216]">
                <h4 className="flex items-center gap-2 font-editorial text-lg font-bold">
                  <Cloud className="h-4 w-4 text-[#C89B2D]" aria-hidden="true" />
                  <span>المزامنة السحابية الاختيارية</span>
                </h4>
                <p className="text-xs leading-6 text-[#625947] dark:text-[#B5AC98]">
                  {syncMessage}
                </p>
                <p className="text-[11px] text-[#7A715F] dark:text-[#A39A87]">
                  مصدر كتالوج الهدايا: {catalogSource === 'cloud_merged' ? 'السحابة + الكتالوج المدمج' : 'الكتالوج المحلي المجاني المدمج'}
                </p>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void handleManualSync()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#18150E] px-4 text-xs font-bold text-[#F3D88B] cursor-pointer disabled:opacity-60 dark:bg-[#D4AF37] dark:text-[#14110A]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{syncing ? 'جارٍ المزامنة...' : 'مزامنة الآن'}</span>
                </button>
              </div>

              <div className="rounded-2xl border border-red-300/60 bg-white p-5 space-y-3 dark:border-red-900/50 dark:bg-[#121216]">
                <h4 className="font-editorial text-lg font-bold text-red-800 dark:text-red-300">
                  إعادة تعيين عدادات التسبيح فقط
                </h4>
                <p className="text-xs leading-6 text-[#625947] dark:text-[#B5AC98]">
                  لا يؤثر هذا الإجراء مطلقًا على المصحف الشريف أو حفظك أو الأذكار اليومية الموثقة أو خزانة هداياك.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmModal({ kind: 'reset-today' })}
                    className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D9CAA0] px-3.5 text-xs font-semibold cursor-pointer dark:border-[#3A3222]"
                  >
                    تصفير اليوم فقط
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmModal({ kind: 'reset-all' })}
                    className="inline-flex min-h-[40px] items-center rounded-xl border border-red-400/80 px-3.5 text-xs font-semibold text-red-700 cursor-pointer dark:border-red-900/60 dark:text-red-300"
                  >
                    تصفير جميع عدادات التسبيح
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal (no window.confirm) */}
      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/40 bg-white p-6 text-right shadow-xl dark:bg-[#121216] dark:text-[#F5EFE0]">
            <h4 className="font-editorial text-xl font-bold">تأكيد الإجراء</h4>
            <p className="mt-2 text-sm leading-7 text-[#5E5646] dark:text-[#B9B09C]">
              {confirmModal.kind === 'reset-item' &&
                `هل تريد تصفير عداد اليوم لعبارة «${confirmModal.phraseLabel}»؟ سيبقى الإجمالي التراكمي محفوظًا.`}
              {confirmModal.kind === 'reset-today' &&
                'هل تريد تصفير جميع عدادات اليوم فقط؟ لن يتأثر سجل المصحف ولا الإجمالي التراكمي ولا الهدايا.'}
              {confirmModal.kind === 'reset-all' &&
                'هل تريد تصفير عدادات وسجل التسبيح فقط؟ ستبقى خزانة هداياك وأذكارك الموثقة والمصحف الشريف آمنة تمامًا.'}
              {confirmModal.kind === 'clear-history' &&
                'هل تريد مسح قائمة السجل التاريخي للضغطات فقط؟ لن تتغير الإحصائيات الحالية.'}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="min-h-[42px] rounded-xl border border-[#D9CAA0] px-4 text-xs font-semibold cursor-pointer dark:border-[#3A3222]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                className="min-h-[42px] rounded-xl bg-red-700 px-5 text-xs font-bold text-white cursor-pointer hover:bg-red-800"
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Pick Full Gift Preview Modal */}
      {prePickPreviewGift && (
        <TreasurePreviewModal
          item={prePickPreviewGift}
          state={state}
          defaultRecipientName={defaultCertName}
          mode="pre_pick"
          onClose={() => setPrePickPreviewGift(null)}
          onConfirmPick={() => handleClaimGift(prePickPreviewGift.id)}
          onOpenUrl={handleOpenGiftLink}
          onNotify={showToast}
        />
      )}

      {/* Subtle Bottom Footer Note */}
      <div className="border-t border-[#ECE2C8] bg-[#F7F1E2] px-5 py-3 text-[11px] text-[#665C48] flex flex-wrap items-center justify-between gap-2 dark:border-[#242016] dark:bg-[#0D0D10] dark:text-[#A19885]">
        <span className="inline-flex items-center gap-1.5">
          <ListChecks className="h-3.5 w-3.5 text-[#8C6A1D] dark:text-[#D4AF37]" aria-hidden="true" />
          <span>يعمل بالكامل دون إنترنت · مجاني بدون إعلانات أو اشتراكات</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-[#8C6A1D] dark:text-[#D4AF37]" aria-hidden="true" />
          <span>الهدايا محفوظة في خزانة هداياك ولا تتكرر ضمن الدورة الواحدة</span>
        </span>
      </div>
    </div>
  );
}
