import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  addCustomTasbihPhrase,
  applyUnlockedTheme,
  applyUnlockedTitle,
  claimGiftForBox,
  createDefaultTasbihState,
  DEFAULT_DHIKR_GIFTS_CATALOG,
  DEFAULT_TASBIH_PHRASES,
  deleteCustomTasbihPhrase,
  equipVaultCollectible,
  generateCertificateSvg,
  generateGiftWallpaperSvg,
  getAdaptiveMilestones,
  getGiftChoicesForBox,
  getMonthlyTotal,
  getMostUsedPhrases,
  getNextMilestone,
  getOrderedTasbihPhrases,
  getTasbihStorageKey,
  getWeeklyStats,
  isDuplicateTasbihTapEvent,
  isGiftPreviouslyOwned,
  isGiftPublishedAndActive,
  isSafeGiftUrl,
  markCabinetGiftUsed,
  mergeGiftCatalogs,
  moveTasbihItem,
  normalizeStateForDate,
  openPendingGiftBox,
  resetAllTasbihProgress,
  resetTasbihItem,
  resetTodayTasbihCounters,
  resetVaultVisualsToDefault,
  sanitizeTasbihState,
  saveGiftCustomization,
  searchCabinetGifts,
  setCustomGoalConfig,
  setGoalPreset,
  shouldFallbackToCircularTasbih,
  startNewGiftCycle,
  tapTasbihCounter,
  toggleGoalsEnabled,
  toggleTasbihFavorite,
  undoLastTasbihTap,
  unequipVaultCollectible,
  updateCustomTasbihPhrase,
  updateTasbihSettings,
  upsertPersonalChallenge,
  type DhikrGiftCatalogItem,
} from '../src/lib/dhikr-tasbih-engine';
import {
  BACKUP_ALLOWED_KEY_PREFIXES,
  USER_SCOPED_KEY_PREFIXES,
} from '../src/lib/local-data-isolation';
import {
  DEFAULT_VAULT_EQUIPPED,
  generateCustomVaultCertificateSvg,
  generateSeerahStudyCardSvg,
  generateVaultArtworkSvg,
  generateVerifiedDhikrCardSvg,
  resolveLibraryBookPayload,
  resolveSeerahLessonPayload,
  resolveVerifiedDhikrPayload,
  TREASURE_TIERS,
} from '../src/lib/treasure-vault-assets';
import {
  getTreasureCatalogCounts,
  TREASURE_VAULT_CATALOG,
} from '../src/lib/treasure-vault-catalog';
import {
  buildMysteryRewardId,
  commitMysteryBoxGiftToCabinet,
  createDefaultMysteryBoxConfig,
  DEFAULT_MYSTERY_BOX_DESIGNS,
  getEligibleGiftsForMysteryBox,
  lockMysteryBoxSelection,
  markMysteryBoxRevealed,
  sanitizeMysteryBoxConfig,
  selectFairRandomIndex,
} from '../src/lib/mystery-boxes';

function main() {
  const fixedNow = new Date('2027-01-15T10:00:00.000Z');
  const nextDay = new Date('2027-01-16T10:00:00.000Z');

  // 1. Exact 8 built-in phrases requested & undeletable
  assert.equal(DEFAULT_TASBIH_PHRASES.length, 8, 'Must contain exactly 8 built-in phrases');
  const expectedPhrases = [
    'سبحان الله',
    'الحمد لله',
    'لا إله إلا الله',
    'الله أكبر',
    'أستغفر الله',
    'سبحان الله وبحمده',
    'سبحان الله العظيم',
    'اللهم صلِّ وسلم على نبينا محمد',
  ];
  assert.deepEqual(
    DEFAULT_TASBIH_PHRASES.map((p) => p.textAr),
    expectedPhrases,
    'Built-in phrases must match exact requested Arabic texts',
  );

  let state = createDefaultTasbihState(fixedNow);
  const afterAttemptDeleteBuiltIn = deleteCustomTasbihPhrase(state, 'subhanallah', fixedNow);
  assert.equal(getOrderedTasbihPhrases(afterAttemptDeleteBuiltIn).length, 8, 'Built-in phrases must never be deleted');

  // 2. Custom phrase add / edit / delete + separation
  const added = addCustomTasbihPhrase(state, { textAr: 'اللهم إني أسألك علماً نافعاً', noteAr: 'دعاء شخصي' }, fixedNow);
  assert.ok(added.created && added.created.isCustom, 'Custom phrase must be marked isCustom: true');
  assert.equal(added.created.categoryLabelAr, 'ذكر شخصي مخصص');
  const edited = updateCustomTasbihPhrase(added.state, added.created.id, { textAr: 'رب اشرح لي صدري' }, fixedNow);
  assert.ok(edited.customPhrases.some((p) => p.textAr === 'رب اشرح لي صدري'), 'Custom phrase edit must persist');
  const deleted = deleteCustomTasbihPhrase(edited, added.created.id, fixedNow);
  assert.equal(deleted.customPhrases.length, 0, 'Custom phrase delete must remove only custom item');
  assert.equal(getOrderedTasbihPhrases(deleted).length, 8, 'Deleting custom phrase preserves 8 built-ins');

  // 3. Favorites & ordering
  state = createDefaultTasbihState(fixedNow);
  state = toggleTasbihFavorite(state, 'astaghfirullah', fixedNow);
  assert.ok(state.favoriteIds.includes('astaghfirullah'), 'Favorite toggle must add phrase');
  state = toggleTasbihFavorite(state, 'astaghfirullah', fixedNow);
  assert.ok(!state.favoriteIds.includes('astaghfirullah'), 'Favorite toggle must remove phrase');
  state = moveTasbihItem(state, 'alhamdulillah', 'up', fixedNow);
  assert.equal(getOrderedTasbihPhrases(state)[0].id, 'alhamdulillah', 'Reordering must move item up');

  // 4. Counter increment, undo, reset, date rollover, large numbers
  state = createDefaultTasbihState(fixedNow);
  const t1 = tapTasbihCounter(state, 'subhanallah', fixedNow);
  const t2 = tapTasbihCounter(t1.state, 'subhanallah', fixedNow);
  const t3 = tapTasbihCounter(t2.state, 'alhamdulillah', fixedNow);
  assert.equal(t3.state.todayTotal, 3);
  assert.equal(t3.state.totalLifetime, 3);
  assert.equal(t3.state.todayCounts.subhanallah, 2);
  assert.equal(t3.state.todayCounts.alhamdulillah, 1);
  assert.equal(t3.state.history.length, 3);

  const undone = undoLastTasbihTap(t3.state, fixedNow);
  assert.ok(undone.undone);
  assert.equal(undone.state.todayTotal, 2);
  assert.equal(undone.state.todayCounts.alhamdulillah, 0);
  assert.equal(undone.state.history.length, 2);

  // Day rollover clears ONLY today's ephemeral counts, preserves lifetime & history
  const rolled = normalizeStateForDate(t3.state, nextDay);
  assert.equal(rolled.todayTotal, 0);
  assert.equal(rolled.totalLifetime, 3);
  assert.equal(rolled.history.length, 3);

  // Per-item & today reset leave lifetime intact
  const resetOne = resetTasbihItem(t3.state, 'subhanallah', {}, fixedNow);
  assert.equal(resetOne.todayCounts.subhanallah, 0);
  assert.equal(resetOne.todayTotal, 1);
  assert.equal(resetOne.totalLifetime, 3);
  const resetDay = resetTodayTasbihCounters(t3.state, fixedNow);
  assert.equal(resetDay.todayTotal, 0);
  assert.equal(resetDay.totalLifetime, 3);

  // Very large safe number handling
  const bigBase = sanitizeTasbihState({ ...createDefaultTasbihState(fixedNow), totalLifetime: 1_000_000, todayTotal: 500 }, fixedNow);
  const bigTap = tapTasbihCounter(bigBase, 'subhanallah', fixedNow);
  assert.equal(bigTap.state.totalLifetime, 1_000_001);

  // 5. Goals presets, pause/disable, adaptive milestones & optional challenges
  let gState = setGoalPreset(createDefaultTasbihState(fixedNow), 'intermediate', fixedNow);
  assert.deepEqual(gState.goalConfig.milestones, [100, 250, 500]);
  gState = setGoalPreset(gState, 'advanced', fixedNow);
  assert.deepEqual(gState.goalConfig.milestones, [500, 1000, 2000]);
  gState = setCustomGoalConfig(gState, 40, [15, 30], fixedNow);
  assert.equal(gState.goalConfig.presetId, 'custom');
  const adaptive = getAdaptiveMilestones(gState.goalConfig, 100);
  assert.ok(adaptive.some((m) => m > 30), 'Adaptive milestones must continue beyond custom list');

  // Pausing goals suppresses new gift boxes
  let paused = toggleGoalsEnabled(setCustomGoalConfig(createDefaultTasbihState(fixedNow), 5, [2], fixedNow), false, fixedNow);
  for (let i = 0; i < 3; i += 1) {
    paused = tapTasbihCounter(paused, 'subhanallah', fixedNow).state;
  }
  assert.equal(paused.pendingBoxes.length, 0, 'Paused goals must not trigger milestone gift boxes');

  // Optional day challenge completes cleanly
  let chState = upsertPersonalChallenge(createDefaultTasbihState(fixedNow), { period: 'day', titleAr: 'تحدٍ تجريبي', targetCount: 10 }, fixedNow);
  let completedNow = 0;
  for (let i = 0; i < 10; i += 1) {
    const step = tapTasbihCounter(chState, 'subhanallah', fixedNow);
    chState = step.state;
    completedNow += step.completedChallenges.length;
  }
  assert.equal(completedNow, 1, 'Optional challenge must complete when target reached');

  // 6. Milestone unlock -> gift box -> diverse non-repeating choices -> claim -> cabinet -> cycle completion -> new cycle
  let rState = setGoalPreset(createDefaultTasbihState(fixedNow), 'beginner', fixedNow);
  for (let i = 0; i < 20; i += 1) {
    rState = tapTasbihCounter(rState, 'subhanallah', fixedNow).state;
  }
  assert.equal(rState.pendingBoxes.length, 1, 'Reaching 20 must queue 1 closed gift box');
  assert.equal(rState.pendingBoxes[0].status, 'closed');
  assert.equal(getNextMilestone(rState).target, 50);

  const fullCatalog = [...DEFAULT_DHIKR_GIFTS_CATALOG];
  const open1 = openPendingGiftBox(rState, rState.pendingBoxes[0].id, fullCatalog, fixedNow);
  assert.equal(open1.choices.length, 4, 'Gift box should offer 4 choices when available');
  const uniqueTypes = new Set(open1.choices.map((c) => c.type));
  assert.equal(uniqueTypes.size, 4, 'First gift box should diversify across all 4 gift categories');

  const chosenGift = open1.choices.find((g) => g.unlockThemeId) ?? open1.choices[0];
  const claim1 = claimGiftForBox(open1.state, open1.state.pendingBoxes[0].id, chosenGift.id, fullCatalog, fixedNow);
  assert.ok(claim1.claimed, 'Gift claim must succeed');
  assert.equal(claim1.state.cabinet.length, 1);
  assert.equal(claim1.state.pendingBoxes.length, 0);
  assert.ok(claim1.state.claimedIdsInCycle.includes(chosenGift.id));

  // Verify double-claiming same gift in currentCycle is strictly blocked
  const syntheticBox = { id: 'box_extra', milestoneCount: 50, unlockedAtIso: fixedNow.toISOString(), status: 'closed' as const, offeredGiftIds: [] };
  const withExtraBox = { ...claim1.state, pendingBoxes: [syntheticBox] };
  const doubleClaim = claimGiftForBox(withExtraBox, 'box_extra', chosenGift.id, fullCatalog, fixedNow);
  assert.equal(doubleClaim.claimed, null, 'Must block claiming an already-claimed gift in the same cycle');

  // Theme & title unlock helpers
  const themeGift = fullCatalog.find((g) => g.id === 'gift_mot_theme_ivory')!;
  const unlockedThemeState = claimGiftForBox(
    { ...claim1.state, claimedIdsInCycle: claim1.state.claimedIdsInCycle.filter((id) => id !== themeGift.id), pendingBoxes: [syntheticBox] },
    'box_extra',
    themeGift.id,
    fullCatalog,
    fixedNow,
  ).state;
  const appliedTheme = applyUnlockedTheme(unlockedThemeState, 'ivory-dawn', fixedNow);
  assert.equal(appliedTheme.settings.themeId, 'ivory-dawn');
  const appliedTitle = applyUnlockedTitle(unlockedThemeState, 'رفيق السكينة', fixedNow);
  assert.equal(appliedTitle.settings.activeTitleAr, 'رفيق السكينة');

  // Exhaust entire cycle using a 2-gift catalog & verify honest cycleCompleted + new cycle preserves cabinet
  const miniCatalog: DhikrGiftCatalogItem[] = [
    { ...DEFAULT_DHIKR_GIFTS_CATALOG[0] },
    { ...DEFAULT_DHIKR_GIFTS_CATALOG[4] },
  ];
  let miniState = createDefaultTasbihState(fixedNow);
  miniState = { ...miniState, pendingBoxes: [{ id: 'b1', milestoneCount: 20, unlockedAtIso: fixedNow.toISOString(), status: 'closed', offeredGiftIds: [] }] };
  const c1 = claimGiftForBox(openPendingGiftBox(miniState, 'b1', miniCatalog, fixedNow).state, 'b1', miniCatalog[0].id, miniCatalog, fixedNow).state;
  const c2Prep = { ...c1, pendingBoxes: [{ id: 'b2', milestoneCount: 50, unlockedAtIso: fixedNow.toISOString(), status: 'closed' as const, offeredGiftIds: [] }] };
  const c2 = claimGiftForBox(openPendingGiftBox(c2Prep, 'b2', miniCatalog, fixedNow).state, 'b2', miniCatalog[1].id, miniCatalog, fixedNow).state;
  const exhausted = getGiftChoicesForBox(c2, miniCatalog, 4);
  assert.equal(exhausted.cycleCompleted, true, 'Must report cycleCompleted when all active gifts claimed');
  assert.equal(exhausted.choices.length, 0);

  const newCycle = startNewGiftCycle(c2, fixedNow);
  assert.equal(newCycle.currentCycle, 2);
  assert.equal(newCycle.claimedIdsInCycle.length, 0);
  assert.equal(newCycle.cabinet.length, 2, 'Starting a new cycle must preserve 100% of prior cabinet history');
  assert.equal(getGiftChoicesForBox(newCycle, miniCatalog, 4).choices.length, 2);

  // Full tasbih reset preserves cabinet & never deletes built-in phrases
  const afterResetAll = resetAllTasbihProgress(newCycle, { preserveCabinet: true }, fixedNow);
  assert.equal(afterResetAll.totalLifetime, 0);
  assert.equal(afterResetAll.cabinet.length, 2, 'Tasbih reset with preserveCabinet must keep cabinet intact');

  // Hidden gifts excluded by mergeGiftCatalogs
  const mergedWithHidden = mergeGiftCatalogs([{ ...DEFAULT_DHIKR_GIFTS_CATALOG[0], active: false }]);
  assert.equal(mergedWithHidden.find((g) => g.id === DEFAULT_DHIKR_GIFTS_CATALOG[0].id)?.active, false);

  // 7. Stats helpers
  const weekly = getWeeklyStats(rState, fixedNow);
  assert.equal(weekly.length, 7);
  assert.equal(weekly[6].count, 20);
  assert.equal(getMonthlyTotal(rState, fixedNow), 20);
  const top = getMostUsedPhrases(t3.state, 3);
  assert.equal(top[0].phrase.id, 'subhanallah');
  assert.equal(top[0].count, 2);

  // 8. Safe URL validator
  assert.equal(isSafeGiftUrl(''), true);
  assert.equal(isSafeGiftUrl('#/library'), true);
  assert.equal(isSafeGiftUrl('/seerah'), true);
  assert.equal(isSafeGiftUrl('https://sunnah.com/muslim'), true);
  assert.equal(isSafeGiftUrl('javascript:alert(1)'), false);
  assert.equal(isSafeGiftUrl('data:text/html,<script>x</script>'), false);
  assert.equal(isSafeGiftUrl('http://insecure.example.com'), false);
  assert.equal(isSafeGiftUrl('//evil.example.com'), false);
  assert.equal(isSafeGiftUrl('#/unknown-route'), false);

  // 9. SVG generation escapes XML safely
  const wp = generateGiftWallpaperSvg({ titleAr: 'Test <script>&"quote"', wallpaperStyle: 'royal-arch' }, 'mobile');
  assert.ok(!wp.includes('<script>'), 'Wallpaper SVG must escape XML tags');
  const cert = generateCertificateSvg({ recipientName: 'A & B <C>', titleAr: 'المثابر', milestoneCount: 100, issuedDateIso: fixedNow.toISOString() });
  assert.ok(cert.includes('A &amp; B &lt;C&gt;'), 'Certificate SVG must escape recipient name');

  // 10. User isolation & backup contract
  assert.notEqual(getTasbihStorageKey('user_a'), getTasbihStorageKey('user_b'));
  assert.equal(getTasbihStorageKey(null), 'hifz_dhikr_tasbih_v1:guest');
  assert.ok(USER_SCOPED_KEY_PREFIXES.includes('hifz_dhikr_tasbih_v1:'), 'USER_SCOPED_KEY_PREFIXES must include tasbih prefix');
  assert.ok(BACKUP_ALLOWED_KEY_PREFIXES.includes('hifz_dhikr_tasbih_v1:'), 'BACKUP_ALLOWED_KEY_PREFIXES must include tasbih prefix');

  // 11. Static firestore.rules contract for new collections & Treasure Vault fields
  const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.ok(rulesSrc.includes('match /dhikr_gifts_catalog/{giftId}'), 'firestore.rules must define dhikr_gifts_catalog');
  assert.ok(rulesSrc.includes('allow create, update: if isAdmin() && isValidId(giftId)'), 'Only admins can write dhikr_gifts_catalog');
  assert.ok(rulesSrc.includes('match /dhikr_tasbih_state/{uid}'), 'firestore.rules must define dhikr_tasbih_state');
  assert.ok(rulesSrc.includes('isValidDhikrTasbihState(incoming(), uid)'), 'dhikr_tasbih_state must validate owner-only schema');
  assert.ok(rulesSrc.includes("'obsidian-rose'"), 'firestore.rules must allow obsidian-rose theme');
  assert.ok(rulesSrc.includes("'imperial-mashrabiya'"), 'firestore.rules must allow imperial-mashrabiya style');
  assert.ok(rulesSrc.includes("'in_review'"), 'firestore.rules must allow in_review status');
  assert.ok(rulesSrc.includes("'equipSlot'"), 'firestore.rules must validate equipSlot');

  // 12. Treasure Vault 52-item catalog integrity, uniqueness, tiers, and groups
  const counts = getTreasureCatalogCounts();
  assert.equal(counts.total, 52, 'TREASURE_VAULT_CATALOG must contain 52 curated treasures');
  assert.equal(counts.downloadableOrUsable, 29, 'Must contain 29 downloadable/usable treasures');
  assert.equal(counts.collectibles, 23, 'Must contain 23 in-app equipable collectibles');
  const uniqueIds = new Set(TREASURE_VAULT_CATALOG.map((g) => g.id));
  assert.equal(uniqueIds.size, 52, 'Every treasure ID must be unique');
  for (const tierKey of Object.keys(TREASURE_TIERS)) {
    assert.ok(
      TREASURE_VAULT_CATALOG.some((g) => g.tier === tierKey),
      `Tier ${tierKey} must have at least one treasure`,
    );
  }
  const requiredKinds = [
    'wallpaper_mobile',
    'wallpaper_desktop',
    'art_panel',
    'geometry_design',
    'verified_dhikr_card',
    'certificate',
    'library_reference',
    'wallpaper_pack',
    'seerah_card',
    'media_link',
    'collectible',
  ];
  for (const kind of requiredKinds) {
    assert.ok(
      TREASURE_VAULT_CATALOG.some((g) => g.downloadKind === kind),
      `Download/collectible kind ${kind} must be present`,
    );
  }

  // 13. Status workflow (published / hidden / in_review) strictly hides unpublished items
  const hiddenGift: DhikrGiftCatalogItem = { ...TREASURE_VAULT_CATALOG[0], id: 'g_hidden', status: 'hidden', active: true };
  const reviewGift: DhikrGiftCatalogItem = { ...TREASURE_VAULT_CATALOG[1], id: 'g_review', status: 'in_review', active: true };
  const pubGift: DhikrGiftCatalogItem = { ...TREASURE_VAULT_CATALOG[2], id: 'g_pub', status: 'published', active: true };
  assert.equal(isGiftPublishedAndActive(hiddenGift), false);
  assert.equal(isGiftPublishedAndActive(reviewGift), false);
  assert.equal(isGiftPublishedAndActive(pubGift), true);
  const statusChoices = getGiftChoicesForBox(createDefaultTasbihState(fixedNow), [hiddenGift, reviewGift, pubGift], 4);
  assert.deepEqual(statusChoices.choices.map((c) => c.id), ['g_pub']);
  const blockedClaim = claimGiftForBox(
    { ...createDefaultTasbihState(fixedNow), pendingBoxes: [{ id: 'bx', milestoneCount: 20, unlockedAtIso: fixedNow.toISOString(), status: 'closed', offeredGiftIds: [] }] },
    'bx',
    'g_review',
    [reviewGift, pubGift],
    fixedNow,
  );
  assert.equal(blockedClaim.claimed, null, 'Must block claiming an in_review gift');

  // 14. Equip / unequip / reset-to-default live collectibles (blocks unowned, succeeds after claim)
  const blockedEquip = equipVaultCollectible(createDefaultTasbihState(fixedNow), 'counter_shape', 'octagonal-medallion', fixedNow);
  assert.equal(blockedEquip.settings.equipped?.counter_shape, DEFAULT_VAULT_EQUIPPED.counter_shape, 'Must block equipping unowned collectible');

  const shapeGift = TREASURE_VAULT_CATALOG.find((g) => g.equipSlot === 'counter_shape' && g.equipValue === 'octagonal-medallion')!;
  const frameGift = TREASURE_VAULT_CATALOG.find((g) => g.equipSlot === 'counter_frame' && g.equipValue === 'double-filigree')!;
  const coverGift = TREASURE_VAULT_CATALOG.find((g) => g.equipSlot === 'cabinet_cover' && g.equipValue === 'velvet-night')!;
  assert.ok(shapeGift && frameGift && coverGift, 'Target collectible items must exist in catalog');

  let eqState = createDefaultTasbihState(fixedNow);
  for (const [idx, g] of [shapeGift, frameGift, coverGift].entries()) {
    const boxId = `eq_${idx}`;
    eqState = { ...eqState, pendingBoxes: [{ id: boxId, milestoneCount: (idx + 1) * 20, unlockedAtIso: fixedNow.toISOString(), status: 'closed', offeredGiftIds: [] }] };
    const claimedRes = claimGiftForBox(eqState, boxId, g.id, [...TREASURE_VAULT_CATALOG], fixedNow);
    assert.ok(claimedRes.claimed, `Claiming ${g.id} must succeed`);
    eqState = claimedRes.state;
  }
  eqState = equipVaultCollectible(eqState, 'counter_shape', 'octagonal-medallion', fixedNow);
  eqState = equipVaultCollectible(eqState, 'counter_frame', 'double-filigree', fixedNow);
  eqState = equipVaultCollectible(eqState, 'cabinet_cover', 'velvet-night', fixedNow);
  assert.equal(eqState.settings.equipped?.counter_shape, 'octagonal-medallion');
  assert.equal(eqState.settings.equipped?.counter_frame, 'double-filigree');
  assert.equal(eqState.settings.equipped?.cabinet_cover, 'velvet-night');
  eqState = unequipVaultCollectible(eqState, 'counter_shape', fixedNow);
  assert.equal(eqState.settings.equipped?.counter_shape, DEFAULT_VAULT_EQUIPPED.counter_shape);
  eqState = resetVaultVisualsToDefault(eqState, fixedNow);
  assert.deepEqual(eqState.settings.equipped, DEFAULT_VAULT_EQUIPPED);

  // 15. Previous ownership detection across cycles + usage tracking + customization + vault search
  const vCatalog: DhikrGiftCatalogItem[] = [
    TREASURE_VAULT_CATALOG.find((g) => g.downloadKind === 'verified_dhikr_card')!,
    TREASURE_VAULT_CATALOG.find((g) => g.equipSlot === 'counter_shape')!,
  ];
  let vs = createDefaultTasbihState(fixedNow);
  vs = { ...vs, pendingBoxes: [{ id: 'v1', milestoneCount: 20, unlockedAtIso: fixedNow.toISOString(), status: 'closed', offeredGiftIds: [] }] };
  const vClaim1 = claimGiftForBox(vs, 'v1', vCatalog[0].id, vCatalog, fixedNow);
  assert.ok(vClaim1.claimed && vClaim1.claimed.wasPreviouslyOwned === false);
  vs = markCabinetGiftUsed(vClaim1.state, vClaim1.claimed!.claimId, fixedNow);
  vs = saveGiftCustomization(vs, vClaim1.claimed!.claimId, { includeName: true, customName: 'أمير', paletteId: 'royal-gold' }, fixedNow);
  assert.equal(vs.cabinet[0].usedCount, 2);
  assert.equal(vs.cabinet[0].customSnapshot?.customName, 'أمير');
  assert.equal(isGiftPreviouslyOwned(vs, vCatalog[0].id), true);

  vs = startNewGiftCycle(vs, fixedNow);
  assert.equal(vs.currentCycle, 2);
  vs = { ...vs, pendingBoxes: [{ id: 'v2', milestoneCount: 50, unlockedAtIso: fixedNow.toISOString(), status: 'closed', offeredGiftIds: [] }] };
  const vClaim2 = claimGiftForBox(vs, 'v2', vCatalog[0].id, vCatalog, fixedNow);
  assert.ok(vClaim2.claimed && vClaim2.claimed.wasPreviouslyOwned === true, 'Re-claimed gift in new cycle must be flagged wasPreviouslyOwned');
  const prevCycleOnly = searchCabinetGifts(vClaim2.state, { usage: 'previous_cycle' });
  assert.equal(prevCycleOnly.length, 1);
  assert.equal(prevCycleOnly[0].cycleNumber, 1);
  const usedOnly = searchCabinetGifts(vClaim2.state, { usage: 'used' });
  assert.equal(usedOnly.length, 1);

  // 16. Verbatim sourced content resolvers (never invented)
  for (const item of TREASURE_VAULT_CATALOG) {
    if (item.downloadKind === 'verified_dhikr_card') {
      assert.ok(resolveVerifiedDhikrPayload(item.verifiedRefId), `Missing verified Dhikr ref: ${item.verifiedRefId}`);
    }
    if (item.downloadKind === 'seerah_card') {
      assert.ok(resolveSeerahLessonPayload(item.verifiedRefId), `Missing Seerah ref: ${item.verifiedRefId}`);
    }
    if (item.downloadKind === 'library_reference' && item.verifiedRefId) {
      assert.ok(resolveLibraryBookPayload(item.verifiedRefId), `Missing library book ref: ${item.verifiedRefId}`);
    }
  }

  // 17. All 4 Treasure Vault SVG generators safely escape XML input
  const artSvg = generateVaultArtworkSvg({
    titleAr: 'Test <img src=x> & "q"',
    wallpaperStyle: 'imperial-mashrabiya',
    paletteId: 'royal-gold',
    orientation: 'square',
    includeName: true,
    customName: '<script>bad</script>',
  });
  assert.ok(!artSvg.includes('<script>') && !artSvg.includes('<img'));

  const dhikrSvg = generateVerifiedDhikrCardSvg({
    titleAr: 'أذكار <test>',
    dhikrTextAr: 'نص & مرجع',
    sourceRefAr: 'المصدر',
    gradeAr: 'صحيح',
    meaningAr: 'معنى <آمن>',
    paletteId: 'emerald-heritage',
  });
  assert.ok(dhikrSvg.includes('&lt;test&gt;') && dhikrSvg.includes('&amp;'));

  const seerahSvg = generateSeerahStudyCardSvg({
    titleAr: 'سيرة <اختبار>',
    periodLabelAr: 'مكة',
    summaryAr: 'ملخص & فائدة',
    keyLessonAr: 'درس',
    sourcesAr: 'مصدر',
    paletteId: 'sapphire-calm',
  });
  assert.ok(seerahSvg.includes('&lt;اختبار&gt;'));

  const customCertSvg = generateCustomVaultCertificateSvg({
    recipientName: 'User <1> & 2',
    titleAr: 'المثابر',
    milestoneCount: 1000,
    issuedDateIso: fixedNow.toISOString(),
    paletteId: 'rose-obsidian',
    headingAr: 'شهادة <تجربة>',
  });
  assert.ok(customCertSvg.includes('User &lt;1&gt; &amp; 2') && customCertSvg.includes('&lt;تجربة&gt;'));

  // 18. Royal Tasbih unified visual modes preserve counter, phrase, goals, history, and cabinet
  let modeState = createDefaultTasbihState(fixedNow);
  assert.equal(modeState.settings.tasbihVisualMode, 'royal-circular', 'Default visual mode must be royal-circular');
  modeState = tapTasbihCounter(modeState, 'subhanallah', fixedNow).state;
  modeState = tapTasbihCounter(modeState, 'alhamdulillah', fixedNow).state;
  const beforeSwitchSnapshot = {
    todayTotal: modeState.todayTotal,
    totalLifetime: modeState.totalLifetime,
    selectedPhraseId: modeState.selectedPhraseId,
    historyLen: modeState.history.length,
    dailyGoal: modeState.goalConfig.dailyGoal,
    cabinetLen: modeState.cabinet.length,
  };
  for (const nextMode of ['royal-3d-beads', 'royal-watch', 'royal-circular'] as const) {
    modeState = updateTasbihSettings(modeState, { tasbihVisualMode: nextMode }, fixedNow);
    assert.equal(modeState.settings.tasbihVisualMode, nextMode);
    assert.equal(modeState.todayTotal, beforeSwitchSnapshot.todayTotal);
    assert.equal(modeState.totalLifetime, beforeSwitchSnapshot.totalLifetime);
    assert.equal(modeState.selectedPhraseId, beforeSwitchSnapshot.selectedPhraseId);
    assert.equal(modeState.history.length, beforeSwitchSnapshot.historyLen);
    assert.equal(modeState.goalConfig.dailyGoal, beforeSwitchSnapshot.dailyGoal);
    assert.equal(modeState.cabinet.length, beforeSwitchSnapshot.cabinetLen);
  }

  // Backup-style restore preserves visual preferences & legacy state defaults safely
  const customVisualState = updateTasbihSettings(
    modeState,
    {
      tasbihVisualMode: 'royal-watch',
      reduceMotion: true,
      counterSize: 'large',
      goldGlowLevel: 'subtle',
    },
    fixedNow,
  );
  const restoredVisual = sanitizeTasbihState(JSON.parse(JSON.stringify(customVisualState)), fixedNow);
  assert.equal(restoredVisual.settings.tasbihVisualMode, 'royal-watch');
  assert.equal(restoredVisual.settings.reduceMotion, true);
  assert.equal(restoredVisual.settings.counterSize, 'large');
  assert.equal(restoredVisual.settings.goldGlowLevel, 'subtle');

  const legacyRaw = JSON.parse(JSON.stringify(createDefaultTasbihState(fixedNow)));
  delete legacyRaw.settings.tasbihVisualMode;
  delete legacyRaw.settings.counterSize;
  delete legacyRaw.settings.goldGlowLevel;
  const legacySanitized = sanitizeTasbihState(legacyRaw, fixedNow);
  assert.equal(legacySanitized.settings.tasbihVisualMode, 'royal-circular');
  assert.equal(legacySanitized.settings.counterSize, 'standard');
  assert.equal(legacySanitized.settings.goldGlowLevel, 'balanced');

  // 19. Duplicate touch+mouse event protection
  assert.equal(isDuplicateTasbihTapEvent(0, 1000), false);
  assert.equal(isDuplicateTasbihTapEvent(1000, 1020, 60), true, 'Simultaneous synthetic click within 60ms must be blocked');
  assert.equal(isDuplicateTasbihTapEvent(1000, 1060, 60), false, 'Normal tap at >=60ms must be accepted');
  assert.equal(isDuplicateTasbihTapEvent(1000, 1300, 60), false);

  // 20. Graceful performance / reduced-motion fallback for 3D Royal Beads
  assert.equal(shouldFallbackToCircularTasbih({ reduceMotionSetting: true }).shouldFallback, true);
  assert.equal(shouldFallbackToCircularTasbih({ osPrefersReducedMotion: true }).shouldFallback, true);
  assert.equal(shouldFallbackToCircularTasbih({ saveData: true }).shouldFallback, true);
  assert.equal(shouldFallbackToCircularTasbih({ hardwareConcurrency: 2 }).shouldFallback, true);
  assert.equal(shouldFallbackToCircularTasbih({ hardwareConcurrency: 8, reduceMotionSetting: false, osPrefersReducedMotion: false }).shouldFallback, false);

  // 21. HIFZ Mystery Treasure Boxes — exact 5 distinct royal boxes
  assert.equal(DEFAULT_MYSTERY_BOX_DESIGNS.length, 5, 'Must define exactly 5 mystery box designs');
  assert.deepEqual(
    DEFAULT_MYSTERY_BOX_DESIGNS.map((b) => b.englishName),
    [
      'Royal Gold Box',
      'Golden Treasure Box',
      'Mystery Night Box',
      'Imperial Treasure Box',
      'Legendary Secret Box',
    ],
  );
  assert.equal(new Set(DEFAULT_MYSTERY_BOX_DESIGNS.map((b) => b.id)).size, 5, 'All 5 box IDs must be unique');

  // 22. Fair random index stays bounded and independent of box design
  for (let i = 0; i < 40; i++) {
    const idx = selectFairRandomIndex(52);
    assert.ok(idx >= 0 && idx < 52, 'Fair random index must stay within pool bounds');
  }

  // 23. Pre-reveal lock prevents re-rolling or changing box design on reload
  const mConfig = createDefaultMysteryBoxConfig();
  let mbState = createDefaultTasbihState(fixedNow);
  mbState = {
    ...mbState,
    pendingBoxes: [
      {
        id: 'mb_box_1',
        milestoneCount: 20,
        unlockedAtIso: fixedNow.toISOString(),
        status: 'closed',
        offeredGiftIds: [],
      },
    ],
  };
  const lock1 = lockMysteryBoxSelection(
    mbState,
    'mb_box_1',
    'mystery-night-box',
    TREASURE_VAULT_CATALOG,
    mConfig,
    isGiftPublishedAndActive,
    fixedNow,
    () => 3,
  );
  assert.ok(lock1.drawnGift && lock1.lockedBox, 'Lock must pre-draw a gift before reveal');
  assert.equal(lock1.lockedBox.selectedBoxDesignId, 'mystery-night-box');
  assert.equal(lock1.lockedBox.preDrawnGiftId, lock1.drawnGift.id);

  // Simulate page reload serialization + attempt re-roll with a different box design & different random seed
  const reloadedState = sanitizeTasbihState(JSON.parse(JSON.stringify(lock1.state)), fixedNow);
  const lock2 = lockMysteryBoxSelection(
    reloadedState,
    'mb_box_1',
    'legendary-secret-box',
    TREASURE_VAULT_CATALOG,
    mConfig,
    isGiftPublishedAndActive,
    fixedNow,
    () => 19,
  );
  assert.equal(lock2.alreadyLocked, true, 'Reloaded locked box must report alreadyLocked');
  assert.equal(lock2.drawnGift?.id, lock1.drawnGift.id, 'Reloaded locked box must NEVER re-roll');
  assert.equal(lock2.lockedBox?.selectedBoxDesignId, 'mystery-night-box', 'Locked box design must NOT change');

  // 24. Reveal marker + idempotent atomic claim + duplicate block audit entry
  const revealedState = markMysteryBoxRevealed(reloadedState, 'mb_box_1', fixedNow);
  assert.ok(revealedState.pendingBoxes[0].giftRevealedAtIso, 'Reveal timestamp must be recorded');
  const mbClaim1 = commitMysteryBoxGiftToCabinet(
    revealedState,
    'mb_box_1',
    TREASURE_VAULT_CATALOG,
    mConfig,
    isGiftPublishedAndActive,
    isSafeGiftUrl,
    fixedNow,
  );
  assert.ok(mbClaim1.claimed && mbClaim1.historyEntry, 'First claim must add gift to cabinet & history');
  assert.equal(mbClaim1.duplicateBlocked, false);
  assert.equal(mbClaim1.state.cabinet.length, 1);
  assert.equal(mbClaim1.state.mysteryBoxHistory?.length, 1);
  assert.equal(mbClaim1.state.cabinet[0].boxNameAr, 'صندوق ليل الغموض');
  assert.equal(mbClaim1.state.cabinet[0].rewardId, buildMysteryRewardId({ id: 'mb_box_1', milestoneCount: 20 }));

  // Second claim attempt for same boxId must be blocked & audited without duplicating cabinet
  const mbClaim2 = commitMysteryBoxGiftToCabinet(
    mbClaim1.state,
    'mb_box_1',
    TREASURE_VAULT_CATALOG,
    mConfig,
    isGiftPublishedAndActive,
    isSafeGiftUrl,
    fixedNow,
  );
  assert.equal(mbClaim2.claimed, null, 'Duplicate claim must return null');
  assert.equal(mbClaim2.duplicateBlocked, true, 'Duplicate claim must set duplicateBlocked');
  assert.equal(mbClaim2.state.cabinet.length, 1, 'Cabinet must still contain exactly 1 copy');
  assert.equal(mbClaim2.state.mysteryBoxHistory?.length, 1, 'History must still contain exactly 1 entry');
  assert.equal((mbClaim2.state.mysteryBoxDuplicateAttempts ?? []).length, 1, 'Duplicate attempt must be logged');

  // 25. Reset with preserveCabinet: true preserves mystery box history too
  const afterReset = resetAllTasbihProgress(mbClaim2.state, { preserveCabinet: true }, fixedNow);
  assert.equal(afterReset.cabinet.length, 1);
  assert.equal(afterReset.mysteryBoxHistory?.length, 1);

  // 26. Non-repeat cycle policy (strict_cycle vs allow_repeat_marked) & milestone whitelist/exclusions
  const tinyCatalog = TREASURE_VAULT_CATALOG.slice(0, 2);
  let exhaustedState = createDefaultTasbihState(fixedNow);
  exhaustedState = { ...exhaustedState, claimedIdsInCycle: tinyCatalog.map((g) => g.id) };
  const strictPool = getEligibleGiftsForMysteryBox(
    exhaustedState,
    tinyCatalog,
    20,
    { ...mConfig, nonRepeatPolicy: 'strict_cycle' },
    isGiftPublishedAndActive,
  );
  assert.equal(strictPool.pool.length, 0, 'strict_cycle must return empty pool when cycle exhausted');
  assert.equal(strictPool.cycleCompleted, true);
  const repeatPool = getEligibleGiftsForMysteryBox(
    exhaustedState,
    tinyCatalog,
    20,
    { ...mConfig, nonRepeatPolicy: 'allow_repeat_marked' },
    isGiftPublishedAndActive,
  );
  assert.equal(repeatPool.pool.length, 2, 'allow_repeat_marked must allow transparent repeats');
  assert.equal(repeatPool.isRepeatFallback, true);

  const whitelistedConfig = sanitizeMysteryBoxConfig({
    ...mConfig,
    eligibleGiftIdsByMilestone: { '50': [tinyCatalog[0].id] },
    excludedGiftIds: [tinyCatalog[1].id],
  });
  const wlPool = getEligibleGiftsForMysteryBox(
    createDefaultTasbihState(fixedNow),
    tinyCatalog,
    50,
    whitelistedConfig,
    isGiftPublishedAndActive,
  );
  assert.deepEqual(wlPool.pool.map((g) => g.id), [tinyCatalog[0].id]);

  // 27. Firestore rules contract for dhikr_mystery_boxes_config (admin-only write, public get)
  assert.ok(rulesSrc.includes('match /dhikr_mystery_boxes_config/{docId}'), 'firestore.rules must define dhikr_mystery_boxes_config');
  assert.ok(rulesSrc.includes('isValidMysteryBoxConfig(incoming())'), 'Mystery box config must validate strict schema');
  assert.ok(rulesSrc.includes('allow create, update: if isAdmin() && docId == \'settings\''), 'Only admins can update mystery box config');

  // 28. Confirm legacy 52-treasure catalog untouched
  assert.equal(TREASURE_VAULT_CATALOG.length, 52, 'All 52 existing treasures must remain untouched');

  console.log('✓ All Smart Dhikr Journey, HIFZ Treasure Vault (52 treasures), Royal Tasbih (3 modes) & Five Mystery Treasure Boxes tests passed.');
}

main();
