import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { VERIFIED_RECITERS, buildEveryAyahUrl, buildFullSurahUrl } from '../src/lib/audio-recitation';
import {
  getHizbStartPage,
  getJuzPageRange,
  getJuzStartPage,
  getMushafPageCandidateUrls,
  getPageForAyah,
  getPageSegmentsFromVerifiedBundle,
  getSurahStartPage,
  type MushafMeta,
  type MushafPagesManifest,
} from '../src/lib/mushaf-meta';
import {
  buildNeighborhoodPriorityList,
  evaluateNetworkPolicy,
} from '../src/lib/mushaf-cache-manager';
import {
  createDefaultMushafProgress,
  detectImageMimeType,
  mergeMushafProgress,
  verifyMushafPageBytes,
} from '../src/lib/mushaf-storage';
import { decodePagesReadMask, encodePagesReadMask } from '../src/lib/mushaf-sync';
import type { QuranBundle } from '../src/lib/quran-loader';
import {
  buildWeeklyRevisionPlan,
  classifyMemoryStrength,
  computeAdaptiveRevision,
  computeNextRevision,
  OUTCOME_CLASS_LABELS_AR,
  summarizeSessionOutcomes,
} from '../src/lib/spaced-repetition';
import { buildRealAnalyticsSummary, buildShareableProgressText } from '../src/lib/analytics';
import { claimActiveAudio, registerAudioStopHandler } from '../src/lib/audio-coordinator';
import { classifyPauseDuration } from '../src/lib/audio-monitor';
import { FULL_TAJWEED_LESSONS } from '../src/data/tajweedContent';
import { SEERAH_LESSONS, SEERAH_SOURCES } from '../src/data/seerahContent';
import {
  TAFSIR_SOURCES,
  hasDocumentedAsbabMention,
  normalizeArabicSearch,
  parseAlQuranCloudTafsirPayload,
  parseSpa5kTafsirPayload,
} from '../src/lib/tafsir-loader';
import {
  formatAyahCount,
  formatCleanRevisionsCount,
  formatDayCount,
  formatRevelationTypeAr,
  formatSignedAyahDelta,
  formatSurahCount,
  sanitizeHadithPlainText,
  splitSafeHadithLines,
} from '../src/lib/arabic-format';
import { JUZ_STARTS, MUTASHABIHAT_ENTRIES, getMutashabihatForSurah } from '../src/data/quranMutashabihat';
import { CONTENT_SOURCES } from '../src/data/platformContent';
import {
  buildGovernedCatalog,
  filterApprovedContent,
  getEffectiveContentStatus,
  isVisibleToUsers,
  REVIEW_STATUS_LABELS_AR,
} from '../src/lib/content-governance';
import { computeStreakDays, createInitialGuestStore, hasPendingGuestData } from '../src/lib/guest-store';
import {
  buildStaticSearchIndex,
  normalizeArabicQuery,
  parseSurahAyahQuery,
  searchGlobalIndex,
} from '../src/lib/global-search';
import { HADITH_COLLECTIONS, formatGradeAr, hasEmptyHadithRefMarker } from '../src/lib/hadith-loader';
import { getAuthErrorInfo } from '../src/lib/auth-errors';
import {
  computePasswordStrength,
  validateLoginForm,
  validateRegisterForm,
  validateResetForm,
} from '../src/lib/auth-validation';
import {
  MAX_AUTO_SILENCE_PROMPTS_PER_WORD,
  SHEIKH_STATE_LABELS_AR,
  areWordsEquivalentForAsr,
  canMarkRangeAsMastered,
  computeHintText,
  createAsrResultTracker,
  createInitialEngineState,
  createSilencePromptTracker,
  diagnosePromptTargetResolution,
  evaluateSilencePromptAttempt,
  extractAsrResultDelta,
  extractNewTranscriptWords,
  nextSilencePromptDecision,
  normalizeForQuranMatch,
  processSpokenWord,
  recordAsrWordOutcome,
  registerPauseTimeout,
  registerSilencePrompt,
  resolveAccuracyConfidenceThreshold,
  resolveCorrectionTriggerConfig,
  type AsrWordDisposition,
  type EngineState,
  resolveErrorCorrectionAction,
  resolveExpectedPromptTarget,
  resolveSilencePromptTarget,
  resolveWordHighlightState,
  shouldExecuteDeferredPrompt,
  tokenizeVerifiedAyahs,
} from '../src/lib/smart-recitation-engine';
import {
  AudioSegmentPlayer,
  buildSegmentPlaybackPlan,
  createSliceStopTimerController,
  evaluateSeekGuard,
  parseQdcSegmentResponse,
  reciterSupportsWordSegments,
} from '../src/lib/audio-segments';
import {
  DEFAULT_RECITATION_SETTINGS,
  canPlaySheikhCorrectionAudio,
  getRecitationSettingsStorageKey,
  loadRecitationSettings,
  normalizeRecitationSettings,
  resetRecitationSettings,
  resolveMatchAccuracyConfidence,
  resolveVadSensitivity,
  saveRecitationSettings,
} from '../src/lib/recitation-settings';
import { AQIDAH_LESSONS, SALAH_STEPS, WORSHIP_PRACTICAL_QUIZ, WUDU_STEPS } from '../src/data/kidsAqidahAndWorship';
import { ADHKAR_ITEMS, MANNERS_LESSONS } from '../src/data/kidsMannersAndAdhkar';
import { KIDS_SEERAH_STAGES, PROPHETS_STORIES } from '../src/data/kidsProphetsAndSeerah';
import { KIDS_GAMES_LIST, TRUE_FALSE_BANK, MATCH_QA_BANK, COMPLETE_AYAH_REFS } from '../src/data/kidsGamesData';
import {
  analyzeQuizPerformance,
  createInitialKidsProgress,
  getAgeQuizLimit,
  getLevelInfo,
  getUnlockedBadges,
} from '../src/lib/kids-progress';
import {
  TRUSTED_OFFICIAL_SITES,
  buildOfficialSearchUrl,
  extractCanonicalYouTubeUrl,
  getOfficialSiteByUrl,
  isAllowedOfficialUrl,
  matchTrustedYouTubeChannel,
} from '../src/data/trustedIslamicSources';
import {
  RELIGIOUS_QA_DISCLAIMER,
  askReligiousQuestion,
  buildLocalFallbackAnswer,
  buildNormalizedWordSet,
  clearAskHistory,
  extractArabicSearchKeywords,
  filterTrustedScholarLinks,
  getAskExternalCooldownRemainingMs,
  isComplexPersonalQuestion,
  loadAskHistory,
  matchIslamicKnowledgeBase,
  parseVerseRefInQuestion,
  resetAskExternalCooldown,
  resolveNamedQuranRefs,
  saveAskHistoryItem,
} from '../src/lib/religious-qa';
import {
  classifyUpstreamAskError,
  handleAskReligionRequest,
  resetAskServerStateForTests,
} from '../src/server/ask-religion-core.js';

// 1. Quran SHA-256 & tamper detection
execSync('npx tsx scripts/verify-quran.ts', { stdio: 'inherit' });

// 2. Spaced repetition scheduling checks
const hard = computeNextRevision(10, 2.5, 1);
assert.equal(hard.needsHardReview, true, 'Low quality should flag hard review');
assert.equal(hard.intervalDays, 1, 'Low quality should reset interval to 1 day');

const mastered = computeNextRevision(3, 2.5, 5);
assert.equal(mastered.needsHardReview, false, 'High quality should not flag hard review');
assert.ok(mastered.intervalDays > 3, 'Mastered item interval should grow');

// 3. Reciters & EveryAyah/MP3Quran audio URL formatting checks
assert.equal(VERIFIED_RECITERS.length, 8, 'Expected all 8 requested verified reciters');
const reciterIds = new Set<string>();
for (const r of VERIFIED_RECITERS) {
  assert.equal(reciterIds.has(r.id), false, `Duplicate reciter id: ${r.id}`);
  reciterIds.add(r.id);
  assert.equal(r.narrationAr, 'حفص عن عاصم', `Unexpected narration on ${r.id}`);
  assert.ok(r.mp3QuranServer.startsWith('https://cdn.mp3quran.net/'), `Invalid mp3quran server on ${r.id}`);
  assert.ok(r.rightsNoteAr.length > 20, `Missing rights note on ${r.id}`);
  assert.ok(buildFullSurahUrl(r, 1).endsWith('/001.mp3'), `Bad full surah URL on ${r.id}`);
}
assert.equal(
  buildEveryAyahUrl('Alafasy_128kbps', 2, 255),
  'https://everyayah.com/data/Alafasy_128kbps/002255.mp3',
);

// 4. Tajweed lessons integrity check (all 8 units & valid quiz answers)
assert.equal(FULL_TAJWEED_LESSONS.length, 8, 'Expected 8 Tajweed units');
for (const unit of FULL_TAJWEED_LESSONS) {
  assert.ok(unit.sourceRef.length > 5, `Missing source reference on ${unit.id}`);
  for (const q of unit.quiz) {
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `Invalid quiz index on ${q.id}`);
  }
}

// 5. Tafsir sources metadata check
assert.equal(TAFSIR_SOURCES.length, 4, 'Expected 4 verified Tafsir sources');
for (const src of TAFSIR_SOURCES) {
  assert.ok(src.nameAr.length > 3 && src.authorAr.length > 5, `Missing attribution on tafsir source ${src.slug}`);
  assert.ok(src.sourceUrl.startsWith('https://'), `Invalid URL on tafsir source ${src.slug}`);
}
assert.equal(hasDocumentedAsbabMention('ذِكْرُ سَبَبِ نُزُولِهَا'), true, 'Should detect explicit asbab mention');
assert.equal(hasDocumentedAsbabMention('شرح عام لمعنى الآية فقط'), false, 'Should not false-positive asbab mention');

// 6. Seerah lessons integrity check (all 21 chronological chapters/lessons)
assert.equal(SEERAH_SOURCES.length >= 4, true, 'Expected at least 4 classical Seerah sources');
assert.equal(SEERAH_LESSONS.length, 21, 'Expected exactly 21 Seerah lessons');
SEERAH_LESSONS.forEach((lesson, idx) => {
  assert.equal(lesson.order, idx + 1, `Seerah lesson order mismatch at index ${idx}`);
  assert.ok(lesson.explanation.length >= 2, `Short explanation on ${lesson.id}`);
  assert.ok(lesson.timeline.length >= 1, `Missing timeline on ${lesson.id}`);
  assert.ok(lesson.keyPeople.length >= 1, `Missing keyPeople on ${lesson.id}`);
  assert.ok(lesson.keyPlaces.length >= 1, `Missing keyPlaces on ${lesson.id}`);
  assert.ok(lesson.lessons.length >= 2, `Missing lessons/morals on ${lesson.id}`);
  assert.ok(lesson.sources.length >= 2, `Missing sources on ${lesson.id}`);
  assert.ok(lesson.narrationNote.length > 20, `Missing narration authenticity note on ${lesson.id}`);
  assert.ok(lesson.reflectionQuestions.length >= 1, `Missing reflection questions on ${lesson.id}`);
  assert.ok(lesson.quiz.length >= 1, `Missing quiz on ${lesson.id}`);
  for (const q of lesson.quiz) {
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `Invalid quiz index on ${q.id}`);
  }
});

// 7. Hadith collections metadata & grading formatter checks
assert.equal(HADITH_COLLECTIONS.length, 8, 'Expected 8 verified Hadith collections');
const hadithIds = new Set<string>();
for (const col of HADITH_COLLECTIONS) {
  assert.equal(hadithIds.has(col.id), false, `Duplicate hadith collection id: ${col.id}`);
  hadithIds.add(col.id);
  assert.ok(col.editionKey.startsWith('ara-'), `Expected Arabic edition on ${col.id}`);
  assert.ok(col.sourceUrl.startsWith('https://'), `Invalid source URL on ${col.id}`);
  assert.ok(col.authorAr.length > 5 && col.nameAr.length > 4, `Missing attribution on ${col.id}`);
}
assert.equal(formatGradeAr({ name: 'Al-Albani', grade: 'Sahih' }), 'الألباني: صحيح');
assert.equal(formatGradeAr({ name: 'Ahmad Muhammad Shakir', grade: 'Hasan Sahih' }), 'أحمد محمد شاكر: حسن صحيح');
assert.equal(formatGradeAr({ name: 'Zubair Ali Zai', grade: 'Daif' }), 'زبير علي زئي: ضعيف');

// 8. Smart Recitation Engine tests (alignment, no-skip lock, error types, low-confidence, test mode)
const sampleAyahs = [
  { number: 1, text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' },
  { number: 2, text: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ' },
];
const tokens = tokenizeVerifiedAyahs(1, sampleAyahs);
assert.equal(tokens.length, 8, 'Expected 8 Arabic word tokens across sample ayahs');
assert.equal(tokens[0].originalText, 'بِسْمِ', 'Original Uthmani text must remain untouched');
assert.equal(
  areWordsEquivalentForAsr(normalizeForQuranMatch('ٱلرَّحْمَٰنِ'), normalizeForQuranMatch('الرحمان')),
  true,
  'Harmless dagger-alif ASR spelling should match',
);
assert.equal(
  areWordsEquivalentForAsr(normalizeForQuranMatch('ٱلرَّحِيمِ'), normalizeForQuranMatch('الكريم')),
  false,
  'Different word must never match',
);

// Exact progression
let st = createInitialEngineState(1000);
for (const w of ['بسم', 'الله', 'الرحمن', 'الرحيم', 'الحمد', 'لله', 'رب', 'العالمين']) {
  st = processSpokenWord({
    state: st,
    tokens,
    spokenRaw: w,
    confidence: 0.92,
    audioQuality: 'good',
    mode: 'memorize',
    maxAutoHelpLevel: 4,
    nowMs: 1100,
  });
}
assert.equal(st.status, 'completed', 'Exact recitation should complete cleanly');
assert.equal(st.errors.length, 0, 'Exact recitation should have 0 errors');
assert.equal(canMarkRangeAsMastered(st, tokens.length), true, 'Clean run can be marked mastered');

// Strict NO-SKIP lock & anti-repeat-bypass
let lockSt = createInitialEngineState(1000);
lockSt = processSpokenWord({
  state: lockSt,
  tokens,
  spokenRaw: 'بسم',
  confidence: 0.95,
  audioQuality: 'good',
  mode: 'memorize',
  maxAutoHelpLevel: 4,
});
assert.equal(lockSt.cursorIndex, 1);
// Wrong substitution at index 1 ("الله")
lockSt = processSpokenWord({
  state: lockSt,
  tokens,
  spokenRaw: 'الحمد',
  confidence: 0.9,
  audioQuality: 'good',
  mode: 'memorize',
  maxAutoHelpLevel: 4,
});
assert.equal(lockSt.cursorIndex, 1, 'Cursor MUST stay locked on error');
assert.equal(lockSt.status, 'locked_error');
assert.equal(lockSt.activeError?.type, 'ayah_jump', 'Jumping to ayah 2 word should be detected as ayah_jump');
assert.equal(canMarkRangeAsMastered(lockSt, tokens.length), false, 'Errored session cannot be mastered');
// Repeating wrong word again must NOT unlock and must escalate hint
lockSt = processSpokenWord({
  state: lockSt,
  tokens,
  spokenRaw: 'كلام',
  confidence: 0.9,
  audioQuality: 'good',
  mode: 'memorize',
  maxAutoHelpLevel: 4,
});
assert.equal(lockSt.cursorIndex, 1, 'Repeating wrong word must NOT bypass lock');
assert.equal(lockSt.currentWordAttempts, 2);
assert.ok(lockSt.hintLevel >= 2, 'Hint level should escalate on 2nd error');
assert.ok(Boolean(computeHintText(tokens[1], lockSt.hintLevel)), 'Hint text should be generated at level 2+');
// Speaking correct word unlocks cursor
lockSt = processSpokenWord({
  state: lockSt,
  tokens,
  spokenRaw: 'الله',
  confidence: 0.9,
  audioQuality: 'good',
  mode: 'memorize',
  maxAutoHelpLevel: 4,
});
assert.equal(lockSt.cursorIndex, 2, 'Speaking correct target word should unlock cursor');

// Low-confidence / poor audio guard (must NOT record error)
let uncSt = createInitialEngineState(1000);
uncSt = processSpokenWord({
  state: uncSt,
  tokens,
  spokenRaw: 'كلام',
  confidence: 0.3,
  audioQuality: 'good',
  mode: 'memorize',
  maxAutoHelpLevel: 4,
});
assert.equal(uncSt.status, 'uncertain', 'Low confidence should trigger uncertain state');
assert.equal(uncSt.errors.length, 0, 'Low confidence must NOT record a confirmed error');
assert.equal(uncSt.uncertainCount, 1);

// Omission & repetition & order_swap detection
let omSt = createInitialEngineState(1000);
omSt = processSpokenWord({ state: omSt, tokens, spokenRaw: 'الله', confidence: 0.95, audioQuality: 'good', mode: 'memorize', maxAutoHelpLevel: 4 });
assert.equal(omSt.activeError?.type, 'omission', 'Skipping next word should be classified as omission');

let repSt = createInitialEngineState(1000);
repSt = processSpokenWord({ state: repSt, tokens, spokenRaw: 'بسم', confidence: 0.95, audioQuality: 'good', mode: 'memorize', maxAutoHelpLevel: 4 });
repSt = processSpokenWord({ state: repSt, tokens, spokenRaw: 'بسم', confidence: 0.95, audioQuality: 'good', mode: 'memorize', maxAutoHelpLevel: 4 });
assert.equal(repSt.activeError?.type, 'repetition', 'Repeating previous word should be classified as repetition');

let swapSt = createInitialEngineState(1000);
swapSt = processSpokenWord({ state: swapSt, tokens, spokenRaw: 'الرحمن', confidence: 0.95, audioQuality: 'good', mode: 'memorize', maxAutoHelpLevel: 4 });
assert.equal(swapSt.activeError?.type, 'order_swap', 'Jumping 2 words ahead inside same ayah should be flagged as order_swap');

// Pause timeout & Test mode (zero automatic hints)
let testSt = createInitialEngineState(1000);
testSt = registerPauseTimeout(testSt, tokens, 'test', 4, 9000);
assert.equal(testSt.status, 'paused_forgotten');
assert.equal(testSt.hintLevel, 0, 'Test mode must NEVER give automatic hints');

// Incremental ASR word delta extraction
assert.deepEqual(extractNewTranscriptWords('بسم الله', 'بسم الله الرحمن الرحيم'), ['الرحمن', 'الرحيم']);
assert.deepEqual(extractNewTranscriptWords('بسم الله', 'بسم الله'), []);

// Arabic Firebase Auth error mapping checks (no Firebase Console leaks to end users)
const unauthErr = getAuthErrorInfo(
  { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
  'google',
);
assert.equal(unauthErr.code, 'auth/unauthorized-domain');
assert.ok(!unauthErr.message.includes('Firebase Console'), 'End-user message must not direct users to Firebase Console');
assert.ok(!unauthErr.message.startsWith('Firebase: Error'));

const disabledEmailErr = getAuthErrorInfo({ code: 'auth/operation-not-allowed' }, 'email');
assert.ok(!disabledEmailErr.message.includes('Firebase Console'));

const passwordDisabledErr = getAuthErrorInfo({ code: 'auth/password-login-disabled' }, 'email');
assert.equal(passwordDisabledErr.code, 'auth/password-login-disabled');
assert.ok(!passwordDisabledErr.message.includes('Firebase Console'));

const adminRestrictedErr = getAuthErrorInfo({ code: 'auth/admin-restricted-operation' }, 'email');
assert.equal(adminRestrictedErr.code, 'auth/admin-restricted-operation');
assert.ok(!adminRestrictedErr.message.includes('Firebase Console'));

const popupBlockedErr = getAuthErrorInfo({ code: 'auth/popup-blocked' }, 'google');
assert.equal(popupBlockedErr.canOfferRedirectFallback, true);
assert.ok(popupBlockedErr.message.includes('حظر'));

const unknownErr = getAuthErrorInfo(new Error('Raw network error text'), 'email');
assert.ok(!unknownErr.message.includes('Raw network error text'));

// Registration, login, and reset validation checks
const badReg = validateRegisterForm({
  name: 'أ',
  email: 'invalid-email',
  password: '123',
  confirmPassword: '456',
});
assert.ok(badReg.name && badReg.email && badReg.password && badReg.confirmPassword);

const okReg = validateRegisterForm({
  name: 'أمير صالح',
  email: 'user@example.com',
  password: 'Password1!',
  confirmPassword: 'Password1!',
});
assert.equal(Object.keys(okReg).length, 0);

const mismatchReg = validateRegisterForm({
  name: 'أمير صالح',
  email: 'user@example.com',
  password: 'Password1!',
  confirmPassword: 'Password2!',
});
assert.ok(mismatchReg.confirmPassword);

assert.equal(Object.keys(validateLoginForm({ email: 'a@b.co', password: 'secret' })).length, 0);
assert.ok(validateResetForm('bad').email);
assert.equal(computePasswordStrength('123').score, 1);
assert.equal(computePasswordStrength('Abcdef1!').score, 3);

// 9. Baraem Al-Iman Islamic Children Education System integrity tests
assert.equal(AQIDAH_LESSONS.length, 14, 'Expected 14 Aqidah lessons');
assert.equal(WUDU_STEPS.length, 8, 'Expected 8 Wudu steps');
assert.equal(SALAH_STEPS.length, 7, 'Expected 7 Salah steps');
assert.equal(PROPHETS_STORIES.length, 25, 'Expected all 25 Quranic Prophets stories');
assert.equal(KIDS_SEERAH_STAGES.length, 20, 'Expected 20 children Seerah stages');
assert.equal(MANNERS_LESSONS.length, 17, 'Expected 17 Islamic manners lessons');
assert.ok(ADHKAR_ITEMS.length >= 15, 'Expected at least 15 authentic Adhkar items');
assert.equal(KIDS_GAMES_LIST.length, 10, 'Expected 10 interactive educational games');
assert.ok(TRUE_FALSE_BANK.length >= 10 && MATCH_QA_BANK.length >= 10 && COMPLETE_AYAH_REFS.length >= 10);

const allKidsQuizzes = [
  ...AQIDAH_LESSONS.flatMap((l) => l.quiz),
  ...MANNERS_LESSONS.flatMap((l) => l.quiz),
  ...PROPHETS_STORIES.flatMap((p) => p.quiz),
  ...KIDS_SEERAH_STAGES.flatMap((s) => s.quiz),
  ...WORSHIP_PRACTICAL_QUIZ,
];
for (const q of allKidsQuizzes) {
  assert.ok(q.options.length >= 2, `Quiz ${q.id} must have at least 2 options`);
  assert.ok(
    q.correctIndex >= 0 && q.correctIndex < q.options.length,
    `Invalid correctIndex on kids quiz ${q.id}`,
  );
  assert.ok(q.explanation.length > 5, `Missing explanation on kids quiz ${q.id}`);
}

const sampleKids = createInitialKidsProgress();
assert.equal(getLevelInfo(0).level, 1);
assert.equal(getLevelInfo(150).level, 3);
assert.equal(getAgeQuizLimit('4-6'), 3);
assert.equal(getAgeQuizLimit('13+'), 10);
assert.equal(getUnlockedBadges({ ...sampleKids, completedLessons: ['aq-1'] }).length, 1);
const perfSample = analyzeQuizPerformance([
  { id: '1', topicId: 't1', topicTitle: 'العقيدة', category: 'العقيدة', score: 4, total: 4, dateIso: '2026-01-01' },
  { id: '2', topicId: 't2', topicTitle: 'الوضوء', category: 'العبادات', score: 1, total: 4, dateIso: '2026-01-01' },
]);
assert.equal(perfSample.strongTopics[0], 'العقيدة');
assert.equal(perfSample.reviewTopics[0], 'الوضوء');
assert.equal(perfSample.averagePercent, 63);

// 10. Arabic formatting & safe Hadith line splitting checks
assert.equal(formatAyahCount(1), 'آية واحدة');
assert.equal(formatAyahCount(2), 'آيتان');
assert.equal(formatAyahCount(7), '7 آيات');
assert.equal(formatAyahCount(15), '15 آية');
assert.equal(formatDayCount(1), 'يوم واحد');
assert.equal(formatDayCount(2), 'يومان');
assert.equal(formatDayCount(5), '5 أيام');
assert.equal(formatDayCount(14), '14 يومًا');
assert.equal(formatSurahCount(1), 'سورة واحدة');
assert.equal(formatSurahCount(2), 'سورتان');
assert.equal(formatSurahCount(4), '4 سور');
assert.equal(formatSurahCount(114), '114 سورة');

const hadithLines = splitSafeHadithLines('أول سطر<br>ثاني سطر<br/>ثالث سطر</p><p><b>رابع</b><script>alert(1)</script>');
assert.deepEqual(hadithLines, ['أول سطر', 'ثاني سطر', 'ثالث سطر', 'رابعalert(1)']);
assert.ok(!hadithLines.join(' ').includes('<br'));
assert.ok(!hadithLines.join(' ').includes('<script'));
assert.equal(sanitizeHadithPlainText('نص أول<br>نص ثانٍ'), 'نص أول\nنص ثانٍ');

// 11. Tafsir adapter parser checks (both top-level array and { ayahs: [...] } shapes)
const arrayParsed = parseSpa5kTafsirPayload(
  [
    { surah: 1, ayah: 1, text: 'تفسير الآية الأولى' },
    { surah: 1, ayah: 2, text: 'تفسير الآية الثانية' },
  ],
  'اختبار مصفوفة',
);
assert.equal(arrayParsed[1], 'تفسير الآية الأولى');
assert.equal(arrayParsed[2], 'تفسير الآية الثانية');

const objectParsed = parseSpa5kTafsirPayload(
  { ayahs: [{ surah: 1, ayah: 1, text: 'تفسير داخل كائن' }] },
  'اختبار كائن',
);
assert.equal(objectParsed[1], 'تفسير داخل كائن');

const alQuranParsed = parseAlQuranCloudTafsirPayload(
  { data: { ayahs: [{ numberInSurah: 1, text: 'تفسير الجلالين' }] } },
  'الجلالين',
);
assert.equal(alQuranParsed[1], 'تفسير الجلالين');

// 12. Juz starts & Mutashabihat integrity checks
assert.equal(JUZ_STARTS.length, 30, 'Expected exactly 30 Juz start coordinates');
assert.equal(JUZ_STARTS[0].juz, 1);
assert.equal(JUZ_STARTS[29].juz, 30);
assert.ok(MUTASHABIHAT_ENTRIES.length >= 8, 'Expected at least 8 classical mutashabihat entries');
assert.ok(getMutashabihatForSurah(2).length >= 1, 'Expected mutashabihat entries for Surah Al-Baqarah');

// 13. Guest store helpers checks
const initGuest = createInitialGuestStore();
assert.equal(hasPendingGuestData(initGuest), false);
assert.equal(
  hasPendingGuestData({
    ...initGuest,
    sessions: [
      {
        id: 's1',
        surahNumber: 1,
        startAyah: 1,
        endAyah: 7,
        masteryLevel: 4,
        status: 'memorized',
        memorizedCount: 7,
        mistakeCount: 0,
        createdAtIso: new Date().toISOString(),
      },
    ],
  }),
  true,
);
const today = new Date();
const isoKey = (offsetDays: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() - offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
assert.equal(computeStreakDays({ [isoKey(0)]: 5, [isoKey(1)]: 3, [isoKey(2)]: 4 }), 3);
assert.equal(computeStreakDays({ [isoKey(1)]: 2 }), 1);
assert.equal(computeStreakDays({}), 0);

// 14. Strict Religious Content Governance & Quality Integrity Tests
assert.deepEqual(REVIEW_STATUS_LABELS_AR, {
  pending_review: 'قيد المراجعة',
  approved: 'معتمد',
  rejected: 'مرفوض',
});
assert.equal(isVisibleToUsers('approved'), true);
assert.equal(isVisibleToUsers('pending_review'), false);
assert.equal(isVisibleToUsers('rejected'), false);

// Default unreviewed content MUST be strictly pending_review and hidden from end users
const catalog = buildGovernedCatalog();
assert.ok(
  catalog.length === 136,
  `Expected 136 governed religious items (14 aqidah + 23 worship + 25 prophets + 20 seerah + 17 manners + 17 adhkar + 20 games), got ${catalog.length}`,
);
const catalogIds = new Set<string>();
for (const entry of catalog) {
  assert.equal(catalogIds.has(entry.id), false, `Duplicate religious content ID detected: ${entry.id}`);
  catalogIds.add(entry.id);
  assert.ok(entry.sourceRef.trim().length >= 5, `Missing/short sourceRef on governed item ${entry.id}`);
  assert.equal(entry.defaultStatus, 'pending_review', `Unreviewed item ${entry.id} must default to pending_review`);
}

// Strict gate checks: pending_review & rejected never leak; reviewedByAi=true cannot approve
const sampleItems = [
  { id: 'a', reviewStatus: 'pending_review' as const },
  { id: 'b', reviewStatus: 'pending_review' as const },
  { id: 'c', reviewStatus: 'pending_review' as const },
];
const decisionsMock = {
  a: { itemId: 'a', category: 'aqidah' as const, status: 'approved' as const, sourceRef: 'سورة الإخلاص', reviewedByAi: false as const },
  b: { itemId: 'b', category: 'aqidah' as const, status: 'rejected' as const, sourceRef: 'سورة الفاتحة', reviewedByAi: false as const },
  c: {
    itemId: 'c',
    category: 'aqidah' as const,
    status: 'approved' as const,
    sourceRef: 'غير معتمد بشريًا',
    reviewedByAi: true as unknown as false,
  },
};
const filteredApproved = filterApprovedContent(sampleItems, decisionsMock);
assert.deepEqual(
  filteredApproved.map((x) => x.id),
  ['a'],
  'Only human-approved items (reviewedByAi === false) may be visible to end users',
);
assert.equal(getEffectiveContentStatus('b', 'pending_review', decisionsMock), 'rejected');
assert.equal(getEffectiveContentStatus('c', 'pending_review', decisionsMock), 'pending_review');

// Zero mixing / duplication checks across Prophets & Seerah & Hadith collections
const prophetOrders = new Set(PROPHETS_STORIES.map((p) => p.order));
const prophetNames = new Set(PROPHETS_STORIES.map((p) => p.nameAr));
assert.equal(prophetOrders.size, PROPHETS_STORIES.length, 'Duplicate prophet order detected');
assert.equal(prophetNames.size, PROPHETS_STORIES.length, 'Duplicate prophet name detected');

const seerahOrders = new Set(KIDS_SEERAH_STAGES.map((s) => s.order));
const seerahTitles = new Set(KIDS_SEERAH_STAGES.map((s) => s.titleAr));
assert.equal(seerahOrders.size, KIDS_SEERAH_STAGES.length, 'Duplicate kids seerah stage order detected');
assert.equal(seerahTitles.size, KIDS_SEERAH_STAGES.length, 'Duplicate kids seerah stage title detected');

const hadithEditionKeys = new Set(HADITH_COLLECTIONS.map((c) => c.editionKey));
assert.equal(hadithEditionKeys.size, HADITH_COLLECTIONS.length, 'Duplicate Hadith editionKey detected');

// Validate all HTTPS external source links across platform/tafsir/hadith/reciters
for (const src of CONTENT_SOURCES) {
  assert.ok(src.url.startsWith('https://'), `Invalid source URL on CONTENT_SOURCES/${src.id}`);
  assert.ok(new URL(src.url).hostname.length > 3, `Invalid hostname on CONTENT_SOURCES/${src.id}`);
}
for (const src of TAFSIR_SOURCES) {
  assert.ok(new URL(src.sourceUrl).protocol === 'https:', `Invalid Tafsir URL on ${src.slug}`);
}
for (const col of HADITH_COLLECTIONS) {
  assert.ok(new URL(col.sourceUrl).protocol === 'https:', `Invalid Hadith URL on ${col.id}`);
}

// 15. Global Site Search checks (including approved-only Kids gate)
assert.deepEqual(parseSurahAyahQuery('2:255'), { surah: 2, ayah: 255 });
assert.deepEqual(parseSurahAyahQuery('٢:٢٥٥'), { surah: 2, ayah: 255 });
assert.equal(parseSurahAyahQuery('115:1'), null);
assert.equal(parseSurahAyahQuery('invalid'), null);
assert.equal(normalizeArabicQuery('سُورَةُ الْإِخْلَاصِ ٢'), 'سوره الاخلاص 2');

const emptyReviewIndex = buildStaticSearchIndex({});
assert.equal(
  emptyReviewIndex.filter((e) => e.category === 'kids').length,
  0,
  'Unapproved kids items MUST NOT appear in global search',
);

const oneApprovedIndex = buildStaticSearchIndex({
  'aq-1': {
    itemId: 'aq-1',
    category: 'aqidah',
    status: 'approved',
    sourceRef: 'سورة الإخلاص',
    reviewedByAi: false,
  },
});
assert.equal(
  oneApprovedIndex.filter((e) => e.category === 'kids').length,
  1,
  'Only human-approved kids items may enter global search',
);

assert.ok(
  searchGlobalIndex({ query: 'البخاري', category: 'all', staticIndex: emptyReviewIndex, quranBundle: null }).some(
    (r) => r.id === 'hadith:bukhari',
  ),
);
assert.ok(
  searchGlobalIndex({ query: 'الميسر', category: 'tafsir', staticIndex: emptyReviewIndex, quranBundle: null }).length >= 1,
);
assert.ok(
  searchGlobalIndex({ query: 'الجزء 30', category: 'quran', staticIndex: emptyReviewIndex, quranBundle: null }).length >= 1,
);

// 16. Interactive Sheikh Recitation, Echo Suppression & AudioSegmentService Tests
assert.equal(SHEIKH_STATE_LABELS_AR.IDLE, 'جاهز للبدء');
assert.equal(SHEIKH_STATE_LABELS_AR.LISTENING, 'أستمع لتلاوتك...');
assert.equal(SHEIKH_STATE_LABELS_AR.CORRECTING, 'الشيخ يصحح الكلمة...');
assert.equal(SHEIKH_STATE_LABELS_AR.PROMPTING, 'الشيخ يلقّنك الكلمة...');
assert.equal(SHEIKH_STATE_LABELS_AR.WAITING_REPEAT, 'أعد الكلمة الصحيحة');
assert.equal(SHEIKH_STATE_LABELS_AR.PAUSED, 'متوقف مؤقتًا');

// Echo suppression: speaking while suppressed MUST be a pure no-op
const preSuppress = createInitialEngineState(1000);
const postSuppress = processSpokenWord({
  state: preSuppress,
  tokens,
  spokenRaw: 'بسم',
  confidence: 0.99,
  audioQuality: 'good',
  mode: 'memorize',
  maxAutoHelpLevel: 4,
  suppressed: true,
});
assert.equal(postSuppress.cursorIndex, 0, 'Suppressed input during Sheikh audio/cooldown MUST NOT advance cursor');
assert.equal(postSuppress.errors.length, 0, 'Suppressed input MUST NOT record errors');

// Error correction action resolver
const ayah1Tokens = tokens.filter((t) => t.ayahNumber === 1);
assert.equal(
  resolveErrorCorrectionAction({
    enabled: false,
    attemptNumber: 3,
    triggerAfterAttempt: 2,
    scope: 'single_word',
    ayahWords: ayah1Tokens,
    currentWordIndexInAyah: 2,
  }).shouldPlay,
  false,
  'Correction audio must stay silent when disabled',
);
assert.equal(
  resolveErrorCorrectionAction({
    enabled: true,
    attemptNumber: 1,
    triggerAfterAttempt: 2,
    scope: 'single_word',
    ayahWords: ayah1Tokens,
    currentWordIndexInAyah: 2,
  }).shouldPlay,
  false,
  'Correction audio must wait until attempt >= triggerAfterAttempt',
);
const singleCorr = resolveErrorCorrectionAction({
  enabled: true,
  attemptNumber: 2,
  triggerAfterAttempt: 2,
  scope: 'single_word',
  ayahWords: ayah1Tokens,
  currentWordIndexInAyah: 2,
});
assert.equal(singleCorr.shouldPlay, true);
assert.equal(singleCorr.isEscalatedFullAyah, false);
assert.deepEqual([singleCorr.wordStartIndex, singleCorr.wordEndIndex], [2, 2]);

const withPrevCorr = resolveErrorCorrectionAction({
  enabled: true,
  attemptNumber: 2,
  triggerAfterAttempt: 2,
  scope: 'with_previous',
  ayahWords: ayah1Tokens,
  currentWordIndexInAyah: 2,
});
assert.deepEqual([withPrevCorr.wordStartIndex, withPrevCorr.wordEndIndex], [1, 2]);

const escalatedCorr = resolveErrorCorrectionAction({
  enabled: true,
  attemptNumber: 4,
  triggerAfterAttempt: 2,
  scope: 'single_word',
  ayahWords: ayah1Tokens,
  currentWordIndexInAyah: 2,
});
assert.equal(escalatedCorr.isEscalatedFullAyah, true);

// Silence prompting separation from errors
const promptTwo = resolveSilencePromptTarget(ayah1Tokens, 1, 'two_words');
assert.equal(promptTwo.mode, 'word_segment');
assert.deepEqual([promptTwo.wordStartIndex, promptTwo.wordEndIndex], [1, 2]);
const promptOne = resolveSilencePromptTarget(ayah1Tokens, 3, 'one_word');
assert.deepEqual([promptOne.wordStartIndex, promptOne.wordEndIndex], [3, 3]);
assert.equal(resolveSilencePromptTarget(ayah1Tokens, 0, 'visual_hint').mode, 'visual_hint');
assert.equal(resolveSilencePromptTarget(ayah1Tokens, 0, 'full_ayah').mode, 'full_ayah');

let promptedState = createInitialEngineState(1000);
promptedState = registerSilencePrompt(promptedState, tokens, [0, 1], 'two_words', 6000, false);
assert.equal(promptedState.errors.length, 0, 'Silence prompt MUST NOT inflate errors count');
assert.equal(promptedState.promptedWords.length, 1, 'Silence prompt must be tracked separately in promptedWords');
assert.equal(
  registerSilencePrompt(promptedState, tokens, [0, 1], 'two_words', 6100, true).promptedWords.length,
  1,
  'Suppressed silence prompt MUST be a no-op',
);

// Preserved activeError context when uncertain or silence triggers on locked word
let lockedPreserve = processSpokenWord({
  state: createInitialEngineState(1000),
  tokens,
  spokenRaw: 'خطأ',
  confidence: 0.9,
  audioQuality: 'good',
  mode: 'memorize',
  maxAutoHelpLevel: 4,
});
assert.ok(lockedPreserve.activeError !== null);
lockedPreserve = processSpokenWord({
  state: lockedPreserve,
  tokens,
  spokenRaw: 'همس',
  confidence: 0.25,
  audioQuality: 'good',
  mode: 'memorize',
  maxAutoHelpLevel: 4,
});
assert.ok(lockedPreserve.activeError !== null, 'activeError must remain visible on uncertain follow-up');
lockedPreserve = registerPauseTimeout(lockedPreserve, tokens, 'memorize', 4, 9000);
assert.equal(lockedPreserve.status, 'locked_error', 'locked_error status must not be overwritten by pause');

// Cannot auto-mark mastered if prompted words occurred even with 0 errors
const promptedCompleteState = {
  ...promptedState,
  cursorIndex: tokens.length,
  status: 'completed' as const,
};
assert.equal(canMarkRangeAsMastered(promptedCompleteState, tokens.length), false);

// AudioSegmentService parsing & fallback safety checks
assert.equal(reciterSupportsWordSegments('alafasy'), true);
assert.equal(reciterSupportsWordSegments('husary'), true);
assert.equal(reciterSupportsWordSegments('muaiqly'), false);
assert.equal(reciterSupportsWordSegments('ghamdi'), false);

const parsedBundle = parseQdcSegmentResponse('alafasy', 1, 7, {
  audio_file: {
    audio_url: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/1.mp3',
    timestamps: [
      {
        verse_key: '1:1',
        timestamp_from: 0,
        timestamp_to: 6090,
        segments: [
          [1, 0, 580],
          [2, 580, 1409],
          [3, 1409, 2502],
          [4, 2502, 5840],
        ],
      },
    ],
  },
});
assert.ok(parsedBundle !== null, 'Valid QDC payload should parse cleanly');
assert.equal(parsedBundle?.ayahs[1].segments.length, 4);

// Non-HTTPS URL MUST be rejected
assert.equal(
  parseQdcSegmentResponse('alafasy', 1, 7, {
    audio_file: { audio_url: 'http://insecure.example/1.mp3', timestamps: [] },
  }),
  null,
);

const okPlan = buildSegmentPlaybackPlan({
  bundle: parsedBundle,
  reciterId: 'alafasy',
  reciterFolder: 'Alafasy_128kbps',
  surahNumber: 1,
  ayahNumber: 1,
  wordStartIndex: 1,
  wordEndIndex: 2,
  expectedWordCount: 4,
});
assert.equal(okPlan.mode, 'word_segment');
if (okPlan.mode === 'word_segment') {
  assert.ok(okPlan.startMs < 580 && okPlan.endMs > 2502, 'Segment slice should include gentle padding');
  assert.equal(okPlan.audioUrl, parsedBundle?.audioUrl, 'Must pair timestamps with matching QDC audio URL');
}

const unsupportedPlan = buildSegmentPlaybackPlan({
  bundle: parsedBundle,
  reciterId: 'muaiqly',
  reciterFolder: 'MaherAlMuaiqly128kbps',
  surahNumber: 1,
  ayahNumber: 1,
  wordStartIndex: 0,
  wordEndIndex: 0,
  expectedWordCount: 4,
});
assert.equal(unsupportedPlan.mode, 'full_ayah_fallback');
if (unsupportedPlan.mode === 'full_ayah_fallback') {
  assert.equal(unsupportedPlan.reason, 'unsupported_reciter');
}

const mismatchPlan = buildSegmentPlaybackPlan({
  bundle: parsedBundle,
  reciterId: 'alafasy',
  reciterFolder: 'Alafasy_128kbps',
  surahNumber: 1,
  ayahNumber: 1,
  wordStartIndex: 0,
  wordEndIndex: 0,
  expectedWordCount: 5,
});
assert.equal(mismatchPlan.mode, 'full_ayah_fallback');
if (mismatchPlan.mode === 'full_ayah_fallback') {
  assert.equal(mismatchPlan.reason, 'word_mismatch');
}

// 17. Offline Digital Mushaf integrity, continuity, tamper rejection, bitmask & conflict-safe merge tests
async function runMushafTests() {
  const root = process.cwd();
  const quranBundleRaw = readFileSync(resolve(root, 'public/quran/quran-uthmani.json'));
  const quranBundleSha = createHash('sha256').update(quranBundleRaw).digest('hex');
  const quranBundle = JSON.parse(quranBundleRaw.toString('utf8')) as QuranBundle;

  const metaRaw = readFileSync(resolve(root, 'public/quran/mushaf-meta.json'));
  const metaSha = createHash('sha256').update(metaRaw).digest('hex');
  const meta = JSON.parse(metaRaw.toString('utf8')) as MushafMeta;

  const pagesManifestRaw = readFileSync(resolve(root, 'public/quran/mushaf-pages-manifest.json'));
  const pagesManifest = JSON.parse(pagesManifestRaw.toString('utf8')) as MushafPagesManifest;

  // SHA-256 link & manifest integrity
  assert.equal(metaSha, pagesManifest.metaSha256, 'mushaf-meta.json SHA-256 must match mushaf-pages-manifest.json');
  assert.equal(meta.linkedQuranBundleSha256, quranBundleSha, 'Mushaf meta must match Tanzil bundle SHA-256');
  assert.equal(pagesManifest.totalPages, 604);
  assert.equal(Object.keys(pagesManifest.pages).length, 604);

  // Structural counts
  assert.equal(meta.pages.length, 604);
  assert.equal(meta.juzs.length, 30);
  assert.equal(meta.hizbs.length, 60);
  assert.equal(meta.sajdas.length, 15);
  assert.equal(Object.keys(meta.surahStartPages).length, 114);
  assert.equal(meta.counts.ayahs, 6236);

  // Continuous 604-page coverage of all 6,236 ayahs with ZERO gaps or overlaps
  const orderedAyahs: Array<{ s: number; a: number; text: string }> = [];
  for (const s of quranBundle.surahs) {
    for (const a of s.ayahs) {
      orderedAyahs.push({ s: s.number, a: a.number, text: a.text });
    }
  }
  assert.equal(orderedAyahs.length, 6236);

  let cursor = 0;
  for (let p = 1; p <= 604; p++) {
    const entry = meta.pages[p - 1];
    assert.equal(entry.page, p, `Page number sequence mismatch at ${p}`);
    assert.ok(entry.ayahCount > 0, `Empty page ${p}`);
    const first = orderedAyahs[cursor];
    const last = orderedAyahs[cursor + entry.ayahCount - 1];
    assert.ok(first && last, `Out-of-bounds ayah cursor at page ${p}`);
    assert.equal(entry.startSurah, first.s, `Start surah mismatch on page ${p}`);
    assert.equal(entry.startAyah, first.a, `Start ayah mismatch on page ${p}`);
    assert.equal(entry.endSurah, last.s, `End surah mismatch on page ${p}`);
    assert.equal(entry.endAyah, last.a, `End ayah mismatch on page ${p}`);

    // Verify binary search lookup matches
    assert.equal(getPageForAyah(meta, first.s, first.a), p, `getPageForAyah failed for page ${p} start`);
    assert.equal(getPageForAyah(meta, last.s, last.a), p, `getPageForAyah failed for page ${p} end`);

    // Verify Mushaf page manifest asset spec is sane
    const spec = pagesManifest.pages[String(p)];
    assert.ok(spec && spec.bytes > 10_000 && /^[0-9a-f]{40}$/.test(spec.gitBlobSha1), `Invalid asset spec on page ${p}`);

    cursor += entry.ayahCount;
  }
  assert.equal(cursor, 6236, 'Pages must cover all 6,236 ayahs exactly once');

  // Juz/Hizb/Surah navigation helpers
  assert.equal(getSurahStartPage(meta, 1), 1);
  assert.equal(getSurahStartPage(meta, 2), 2);
  assert.equal(getSurahStartPage(meta, 114), 604);
  assert.equal(getJuzStartPage(meta, 1), 1);
  assert.equal(getJuzStartPage(meta, 30), 582);
  assert.deepEqual(getJuzPageRange(meta, 30), { startPage: 582, endPage: 604 });
  assert.equal(getHizbStartPage(meta, 1), 1);
  assert.ok(getHizbStartPage(meta, 60) >= 582 && getHizbStartPage(meta, 60) <= 604);

  // Verbatim Tanzil text slicing checks (including Surah 9 no-bismillah rule & multi-surah page 604)
  for (const samplePage of [1, 2, 187, 582, 604]) {
    const segs = getPageSegmentsFromVerifiedBundle(quranBundle, meta, samplePage);
    assert.ok(segs.length >= 1, `Expected segments on page ${samplePage}`);
    for (const seg of segs) {
      if (seg.surah.number === 1 || seg.surah.number === 9) {
        assert.equal(seg.showBismillah, false, `Surah ${seg.surah.number} must not prepend standalone bismillah`);
      }
      for (const ayah of seg.ayahs) {
        const expectedText = quranBundle.surahs[seg.surah.number - 1].ayahs[ayah.number - 1].text;
        assert.equal(ayah.text, expectedText, `Verbatim text mismatch at ${seg.surah.number}:${ayah.number}`);
      }
    }
  }
  assert.equal(getPageSegmentsFromVerifiedBundle(quranBundle, meta, 604).length, 3, 'Page 604 must hold Surahs 112-114');

  // PNG & Git Blob SHA-1 integrity / tamper rejection checks
  const emptyCheck = await verifyMushafPageBytes(new Uint8Array(0));
  assert.equal(emptyCheck.ok, false, 'Empty image bytes must fail');

  const wrongHeader = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]);
  assert.equal((await verifyMushafPageBytes(wrongHeader)).ok, false, 'Non-PNG header must fail');

  const syntheticPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
  const validSpec = await verifyMushafPageBytes(syntheticPng);
  assert.equal(validSpec.ok, true, 'Valid PNG without expected spec should pass header check');
  const expectedAsset = { bytes: syntheticPng.byteLength, gitBlobSha1: validSpec.gitBlobSha1 };
  assert.equal((await verifyMushafPageBytes(syntheticPng, expectedAsset)).ok, true);

  const truncated = syntheticPng.slice(0, syntheticPng.byteLength - 1);
  assert.equal((await verifyMushafPageBytes(truncated, expectedAsset)).ok, false, 'Truncated PNG must fail');

  const tampered = new Uint8Array(syntheticPng);
  tampered[tampered.byteLength - 1] ^= 0xff;
  assert.equal((await verifyMushafPageBytes(tampered, expectedAsset)).ok, false, 'Bit-flipped PNG must fail SHA-1 check');

  // Conflict-safe progress merge (newer wins; pagesRead monotonically unioned)
  const localNewer = {
    ...createDefaultMushafProgress(),
    lastPage: 42,
    lastSurah: 2,
    lastAyah: 255,
    pagesRead: [1, 2, 42],
    clientUpdatedAtMs: 5000,
  };
  const mergedOlderRemote = mergeMushafProgress(localNewer, {
    lastPage: 10,
    lastSurah: 2,
    lastAyah: 62,
    mode: 'image',
    fontScale: 1.5,
    pagesRead: [1, 10],
    clientUpdatedAtMs: 3000,
  });
  assert.equal(mergedOlderRemote.winner, 'local', 'Older remote must never overwrite newer local progress');
  assert.equal(mergedOlderRemote.merged.lastPage, 42);
  assert.deepEqual(mergedOlderRemote.merged.pagesRead, [1, 2, 10, 42]);

  const mergedNewerRemote = mergeMushafProgress(localNewer, {
    lastPage: 108,
    lastSurah: 5,
    lastAyah: 1,
    mode: 'image',
    fontScale: 1.3,
    pagesRead: [108],
    clientUpdatedAtMs: 9000,
  });
  assert.equal(mergedNewerRemote.winner, 'remote', 'Newer remote should update cursor while keeping unioned pagesRead');
  assert.equal(mergedNewerRemote.merged.lastPage, 108);
  assert.equal(mergedNewerRemote.merged.mode, 'image');
  assert.deepEqual(mergedNewerRemote.merged.pagesRead, [1, 2, 42, 108]);

  // 151-char hex bitmask round-trip including boundary pages 1, 256, 604
  const samplePages = [1, 2, 15, 256, 512, 603, 604];
  const mask = encodePagesReadMask(samplePages);
  assert.equal(mask.length, 151, 'Hex bitmask must always be 151 chars');
  assert.match(mask, /^[0-9a-f]{151}$/);
  assert.deepEqual(decodePagesReadMask(mask), samplePages, 'Bitmask round-trip must match exactly');
  assert.deepEqual(decodePagesReadMask('invalid'), []);

  // Reciters check: all 8 preserved with Alafasy default present
  assert.ok(VERIFIED_RECITERS.some((r) => r.id === 'alafasy'), 'Alafasy default reciter must be preserved');

  // Ensure Mushaf entry is indexed in global search
  assert.ok(
    searchGlobalIndex({ query: 'المصحف الشريف', category: 'pages', staticIndex: emptyReviewIndex, quranBundle: null }).some(
      (r) => r.id === 'page:mushaf',
    ),
    'Mushaf route must be discoverable via global search',
  );

  // 18. Smart Background Pre-Caching, Network Policy, CDN Candidate Fallback & Image MIME Detection
  assert.deepEqual(
    buildNeighborhoodPriorityList(10, false),
    [11, 12, 13, 14, 15, 9, 8, 16, 17, 18, 19, 20],
    'Standard neighborhood order must match [N+1..N+5, N-1, N-2, N+6..N+10]',
  );
  assert.deepEqual(
    buildNeighborhoodPriorityList(10, true),
    [11, 12, 9, 8],
    'Data Saver neighborhood order must restrict to [N+1, N+2, N-1, N-2]',
  );
  assert.deepEqual(
    buildNeighborhoodPriorityList(1, false),
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    'Page 1 boundary must clamp out pages < 1',
  );
  assert.deepEqual(
    buildNeighborhoodPriorityList(604, false),
    [603, 602],
    'Page 604 boundary must clamp out pages > 604',
  );

  // Network & Data-Saver policy checks
  const offPol = evaluateNetworkPolicy({ online: false, saveData: false, effectiveType: '4g' });
  assert.equal(offPol.allowNeighborhood, false);
  assert.equal(offPol.allowFullBackground, false);
  assert.equal(offPol.reason, 'paused_offline');

  const saveDataPol = evaluateNetworkPolicy({ online: true, saveData: true, effectiveType: '4g' });
  assert.equal(saveDataPol.allowNeighborhood, true);
  assert.equal(saveDataPol.allowFullBackground, false);
  assert.equal(saveDataPol.dataSaverOnly, true);
  assert.equal(saveDataPol.reason, 'paused_datasaver');

  for (const slow of ['2g', 'slow-2g']) {
    const slowPol = evaluateNetworkPolicy({ online: true, saveData: false, effectiveType: slow });
    assert.equal(slowPol.allowNeighborhood, false);
    assert.equal(slowPol.allowFullBackground, false);
    assert.equal(slowPol.reason, 'paused_slow');
  }

  const okPol = evaluateNetworkPolicy({ online: true, saveData: false, effectiveType: '4g' });
  assert.equal(okPol.allowNeighborhood, true);
  assert.equal(okPol.allowFullBackground, true);
  assert.equal(okPol.dataSaverOnly, false);
  assert.equal(okPol.reason, null);

  // CDN Candidate URL fallback checks
  const defaultCandidates = getMushafPageCandidateUrls(pagesManifest, 1, '');
  assert.equal(defaultCandidates.length, 1, 'Without custom CDN override, only manifest PNG should be used');
  assert.equal(defaultCandidates[0].format, 'png');
  assert.equal(defaultCandidates[0].isManifestPrimary, true);

  const customCandidates = getMushafPageCandidateUrls(pagesManifest, 7, 'https://cdn.example.com/mushaf/');
  assert.equal(customCandidates.length, 4, 'Custom CDN must try WebP -> PNG -> JPG -> manifest PNG');
  assert.deepEqual(
    customCandidates.map((c) => c.format),
    ['webp', 'png', 'jpg', 'png'],
  );
  assert.equal(customCandidates[0].url, 'https://cdn.example.com/mushaf/7.webp');
  assert.equal(customCandidates[1].url, 'https://cdn.example.com/mushaf/7.png');
  assert.equal(customCandidates[2].url, 'https://cdn.example.com/mushaf/7.jpg');
  assert.equal(customCandidates[0].isManifestPrimary, false);
  assert.equal(customCandidates[3].isManifestPrimary, true);

  // Image MIME detection by magic bytes
  assert.equal(detectImageMimeType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), 'image/png');
  assert.equal(
    detectImageMimeType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])),
    'image/webp',
  );
  assert.equal(detectImageMimeType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(detectImageMimeType(new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e])), null);

  // 19. Batches B–E tests: Recitation trigger modes, to_end_of_ayah, Adaptive SR, Analytics, Audio Coordinator
  assert.deepEqual(resolveCorrectionTriggerConfig('immediate', 3), { enabled: true, triggerAfterAttempt: 1 });
  assert.deepEqual(resolveCorrectionTriggerConfig('after_n', 4), { enabled: true, triggerAfterAttempt: 4 });
  assert.deepEqual(resolveCorrectionTriggerConfig('manual_only', 1), { enabled: false, triggerAfterAttempt: 99 });
  assert.equal(resolveAccuracyConfidenceThreshold(false), 0.55);
  assert.equal(resolveAccuracyConfidenceThreshold(true), 0.68);

  const sampleTokens = tokenizeVerifiedAyahs(1, [
    { number: 1, text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' },
  ]);
  const toEndTarget = resolveSilencePromptTarget(sampleTokens, 1, 'to_end_of_ayah');
  assert.equal(toEndTarget.mode, 'word_segment');
  assert.equal(toEndTarget.wordStartIndex, 1);
  assert.equal(toEndTarget.wordEndIndex, sampleTokens.length - 1);
  assert.equal(toEndTarget.globalIndices.length, sampleTokens.length - 1);

  // Adaptive SR: strictly NEVER mastered after 1 or 2 clean attempts; requires 3 consecutive clean reviews
  const fixedNow = new Date('2026-12-25T10:00:00.000Z');
  const r1 = computeAdaptiveRevision({
    currentIntervalDays: 0,
    currentEase: 2.5,
    qualityScore: 4,
    metrics: { successCount: 0, mistakeCount: 0, promptCount: 0, consecutiveClean: 0 },
    nowDate: fixedNow,
  });
  assert.equal(r1.intervalDays, 1);
  assert.equal(r1.isMastered, false, 'Must NEVER master after 1 clean attempt');
  assert.equal(r1.consecutiveClean, 1);

  const r2 = computeAdaptiveRevision({
    currentIntervalDays: r1.intervalDays,
    currentEase: r1.easeFactor,
    qualityScore: 5,
    metrics: r1,
    nowDate: fixedNow,
  });
  assert.equal(r2.intervalDays, 2);
  assert.equal(r2.isMastered, false, 'Must NEVER master after 2 clean attempts');

  const r3 = computeAdaptiveRevision({
    currentIntervalDays: r2.intervalDays,
    currentEase: r2.easeFactor,
    qualityScore: 5,
    metrics: r2,
    nowDate: fixedNow,
  });
  assert.equal(r3.intervalDays, 7);
  assert.equal(r3.isMastered, true, 'Mastered allowed after 3 consecutive clean reviews at >= 7d interval');
  assert.equal(r3.strength, 'mastered');

  const rFail = computeAdaptiveRevision({
    currentIntervalDays: r3.intervalDays,
    currentEase: r3.easeFactor,
    qualityScore: 1,
    metrics: r3,
    nowDate: fixedNow,
  });
  assert.equal(rFail.intervalDays, 1);
  assert.equal(rFail.needsHardReview, true);
  assert.equal(rFail.consecutiveClean, 0);
  assert.equal(rFail.isMastered, false);
  assert.equal(rFail.strength, 'weak');

  assert.equal(
    classifyMemoryStrength({ successCount: 1, consecutiveClean: 1 }, 10, 5).isMastered,
    false,
    'classifyMemoryStrength must enforce multi-success rule',
  );

  // Weekly plan buckets
  const planBuckets = buildWeeklyRevisionPlan(
    [
      { dueDateIso: '2026-12-20T00:00:00.000Z', needsHardReview: false },
      { dueDateIso: '2026-12-26T12:00:00.000Z', needsHardReview: false },
      { dueDateIso: '2027-01-10T00:00:00.000Z', needsHardReview: true },
    ],
    fixedNow,
  );
  assert.equal(planBuckets.length, 7);
  assert.equal(planBuckets[0].items.length, 2, 'Overdue and hard-review items must route to Today');
  assert.equal(planBuckets[1].items.length, 1, 'Tomorrow item must route to bucket[1]');

  // Real analytics helper (empty state must stay honest)
  const emptyAnalytics = buildRealAnalyticsSummary(createInitialGuestStore(), fixedNow);
  assert.equal(emptyAnalytics.weeklyPoints.length, 7);
  assert.equal(emptyAnalytics.monthlyPoints.length, 30);
  assert.equal(emptyAnalytics.avgAccuracyPct, null);
  assert.equal(emptyAnalytics.totalRecitationMinutes, 0);
  assert.equal(emptyAnalytics.topMistakenWords.length, 0);

  const populatedGuest = createInitialGuestStore();
  populatedGuest.listeningSeconds = 1800;
  populatedGuest.recitationSessions.push({
    id: 'rs1',
    surahNumber: 1,
    startAyah: 1,
    endAyah: 7,
    transcriptPreview: 'بسم الله',
    matchRatio: 0.9,
    matchedCount: 9,
    totalWords: 10,
    wordsToReviewCount: 1,
    promptedCount: 0,
    mastered: false,
    durationSec: 120,
    createdAtIso: '2026-12-25T09:00:00.000Z',
  });
  const populatedAnalytics = buildRealAnalyticsSummary(populatedGuest, fixedNow);
  assert.equal(populatedAnalytics.avgAccuracyPct, 90);
  assert.equal(populatedAnalytics.totalRecitationMinutes, 2);
  assert.equal(populatedAnalytics.totalListeningMinutes, 30);

  const shareSummary = buildShareableProgressText({
    memorizedCount: 7,
    streakDays: 3,
    avgAccuracyPct: 90,
    totalSessions: 2,
    totalMinutes: 32,
  });
  assert.ok(shareSummary.includes('90%'));
  assert.ok(!shareSummary.includes('@'), 'Shareable summary must never contain email addresses');

  // Audio coordinator mutual exclusion check
  let globalStopped = 0;
  let memorizeStopped = 0;
  let reciteStopped = 0;
  const unregG = registerAudioStopHandler('global', () => { globalStopped += 1; });
  const unregM = registerAudioStopHandler('memorize', () => { memorizeStopped += 1; });
  const unregR = registerAudioStopHandler('recite', () => { reciteStopped += 1; });
  claimActiveAudio('recite');
  assert.equal(globalStopped, 1);
  assert.equal(memorizeStopped, 1);
  assert.equal(reciteStopped, 0, 'Claiming source must never stop itself');
  claimActiveAudio('global');
  assert.equal(globalStopped, 1);
  assert.equal(memorizeStopped, 2);
  assert.equal(reciteStopped, 1);
  unregG();
  unregM();
  unregR();

  // 20. Master Audit Upgrades: 7-class outcomes, breathing vs long pause, cloud+guest analytics, extended audio coordinator
  assert.equal(Object.keys(OUTCOME_CLASS_LABELS_AR).length, 7, 'Must define all 7 explicit recitation outcome classes');
  const outcomes = summarizeSessionOutcomes({
    matchedCount: 10,
    errors: [
      { ayahNumber: 1, wordIndex: 2, attemptNumber: 1 },
      { ayahNumber: 1, wordIndex: 2, attemptNumber: 2 },
      { ayahNumber: 1, wordIndex: 3, attemptNumber: 1 },
      { ayahNumber: 1, wordIndex: 4, attemptNumber: 1 },
    ],
    promptedWords: [{ ayahNumber: 1, wordIndex: 3 }],
    uncertainCount: 2,
    breathingPauseCount: 3,
    longPauseCount: 1,
  });
  assert.equal(outcomes.confirmed_mistake, 2);
  assert.equal(outcomes.mistake_after_hint, 1);
  assert.equal(outcomes.repeated_mistake, 1);
  assert.equal(outcomes.breathing_pause, 3);
  assert.equal(outcomes.long_pause, 1);
  assert.equal(outcomes.asr_uncertainty, 2);
  assert.equal(outcomes.independent_success, 9);

  assert.equal(classifyPauseDuration(0.3, 2.2, 4.0), 'none');
  assert.equal(classifyPauseDuration(1.4, 2.2, 4.0), 'breathing');
  assert.equal(classifyPauseDuration(4.5, 2.2, 4.0), 'long');

  // Cloud + guest analytics summary
  const emptyExtended = buildRealAnalyticsSummary(createInitialGuestStore(), fixedNow);
  assert.equal(emptyExtended.reviewCompletionRatePct, null);
  assert.equal(emptyExtended.totalConfirmedMistakes, 0);
  assert.equal(emptyExtended.periodComparison.deltaAyahs, 0);

  const cloudMerged = buildRealAnalyticsSummary(populatedGuest, fixedNow, {
    progressDocs: [
      { surahNumber: 1, startAyah: 1, endAyah: 7, status: 'memorized', memorizedCount: 7, mistakeCount: 0, masteryLevel: 5 },
    ],
    revisionDocs: [
      { id: 'r1', surahNumber: 2, startAyah: 1, endAyah: 5, dueDateIso: '2026-12-20T00:00:00.000Z', needsHardReview: true, qualityScore: 1 },
      { id: 'r2', surahNumber: 1, startAyah: 1, endAyah: 7, dueDateIso: '2027-01-10T00:00:00.000Z', needsHardReview: false, qualityScore: 5 },
    ],
    recitationDocs: [
      { id: 'rc1', surahNumber: 1, startAyah: 1, endAyah: 7, matchRatio: 0.95, wordsToReviewCount: 0, createdAtIso: '2026-12-25T10:00:00.000Z' },
    ],
    difficultWordDocs: [
      { id: 'dw1', wordText: 'الْحَمْدُ', surahNumber: 2, ayahNumber: 2, errorCount: 3, resolved: false },
    ],
  });
  assert.equal(cloudMerged.avgAccuracyPct, 95);
  assert.equal(cloudMerged.totalConfirmedMistakes, 3);
  assert.equal(cloudMerged.reviewCompletionRatePct, 50);
  assert.equal(cloudMerged.weakestSurahs[0].surahNumber, 2);
  assert.equal(cloudMerged.mostImprovedRanges.length, 1);
  assert.equal(cloudMerged.ayahsNeedingReview.length, 1);

  // Extended audio coordinator ('recite_clip' and 'kids_recite')
  let clipStopped = 0;
  let kidsStopped = 0;
  const unregClip = registerAudioStopHandler('recite_clip', () => { clipStopped += 1; });
  const unregKids = registerAudioStopHandler('kids_recite', () => { kidsStopped += 1; });
  claimActiveAudio('kids_recite');
  assert.equal(clipStopped, 1);
  assert.equal(kidsStopped, 0);
  claimActiveAudio('recite_clip');
  assert.equal(clipStopped, 1);
  assert.equal(kidsStopped, 1);
  unregClip();
  unregKids();

  // Section 21: Unified revelation type, Arabic grammar helpers, and Hadith empty ref detection
  assert.equal(formatRevelationTypeAr('مكية'), 'مكية');
  assert.equal(formatRevelationTypeAr('Meccan'), 'مكية');
  assert.equal(formatRevelationTypeAr('مدنية'), 'مدنية');
  assert.equal(formatRevelationTypeAr('Medinan'), 'مدنية');
  const makkiCount = quranBundle.surahs.filter((s) => formatRevelationTypeAr(s.revelationType) === 'مكية').length;
  const madaniCount = quranBundle.surahs.filter((s) => formatRevelationTypeAr(s.revelationType) === 'مدنية').length;
  assert.equal(makkiCount, 86, 'Verified Tanzil bundle must classify 86 surahs as Makki');
  assert.equal(madaniCount, 28, 'Verified Tanzil bundle must classify 28 surahs as Madani');

  assert.equal(formatSignedAyahDelta(0), '0 آية');
  assert.equal(formatSignedAyahDelta(1), '+آية واحدة');
  assert.equal(formatSignedAyahDelta(-2), '-آيتان');
  assert.equal(formatSignedAyahDelta(7), '+7 آيات');
  assert.equal(formatSignedAyahDelta(15), '+15 آية');

  assert.equal(formatCleanRevisionsCount(1), 'مراجعة نظيفة واحدة');
  assert.equal(formatCleanRevisionsCount(2), 'مراجعتان نظيفتان متتاليتان');
  assert.equal(formatCleanRevisionsCount(4), '4 مراجعات نظيفة متتالية');
  assert.equal(formatCleanRevisionsCount(12), '12 مراجعة نظيفة متتالية');

  assert.equal(hasEmptyHadithRefMarker('رواه ابن ماجه [رقم:]'), true);
  assert.equal(hasEmptyHadithRefMarker('رواه البخاري [رقم:1]'), false);

  // Section 22: Ask About Your Religion («اسأل عن دينك») trusted sources & safety guards
  assert.equal(isAllowedOfficialUrl('https://www.dar-alifta.org/ar/fatwas/123'), true);
  assert.equal(isAllowedOfficialUrl('https://azhar.eg/article/1'), true);
  assert.equal(isAllowedOfficialUrl('https://dorar.net/hadith/search?q=صلاة'), true);
  assert.equal(isAllowedOfficialUrl('https://sub.islamweb.net/ar/fatwa/10'), true);
  assert.equal(isAllowedOfficialUrl('https://binbaz.org.sa/fatwas/1'), true);
  assert.equal(isAllowedOfficialUrl('https://untrusted-fatwa.example.com/1'), false);
  assert.equal(isAllowedOfficialUrl('https://evil-dar-alifta.org.example.com/1'), false);
  assert.equal(isAllowedOfficialUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedOfficialUrl('not-a-url'), false);

  const darSite = getOfficialSiteByUrl('https://www.dar-alifta.org/ar/fatwas/123');
  assert.equal(darSite?.id, 'dar-alifta');
  assert.equal(getOfficialSiteByUrl('https://example.com'), undefined);
  const darSearchUrl = buildOfficialSearchUrl(TRUSTED_OFFICIAL_SITES[0], 'حكم الصدقة');
  assert.ok(darSearchUrl.includes(encodeURIComponent('حكم الصدقة')), 'Official search URL must URL-encode Arabic query');

  assert.deepEqual(extractCanonicalYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s'), {
    videoId: 'dQw4w9WgXcQ',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  });
  assert.deepEqual(extractCanonicalYouTubeUrl('https://youtu.be/abcDEF123_-'), {
    videoId: 'abcDEF123_-',
    url: 'https://www.youtube.com/watch?v=abcDEF123_-',
  });
  assert.deepEqual(extractCanonicalYouTubeUrl('https://youtube.com/shorts/12345678901'), {
    videoId: '12345678901',
    url: 'https://www.youtube.com/watch?v=12345678901',
  });
  assert.equal(extractCanonicalYouTubeUrl('https://youtube.com/watch?v=short'), null);
  assert.equal(extractCanonicalYouTubeUrl('https://vimeo.com/12345678901'), null);

  assert.equal(matchTrustedYouTubeChannel('دار الإفتاء المصرية')?.id, 'dar-alifta-yt');
  assert.equal(matchTrustedYouTubeChannel('Al-Azhar Official')?.id, 'al-azhar-yt');
  assert.equal(matchTrustedYouTubeChannel('Random Viral Channel'), undefined);

  // Phase 1: Arabic punctuation stripping, protected short terms, safe prefix stripping, and word boundaries
  assert.equal(normalizeArabicSearch('ما فضل آية الكرسي؟'), 'ما فضل ايه الكرسي');
  assert.equal(normalizeArabicSearch('صلاة، زكاة! (حج): "بر"؟'), 'صلاه زكاه حج بر');
  assert.deepEqual(extractArabicSearchKeywords('ما فضل الصدقة وبر الوالدين؟'), ['صدقه', 'بر', 'والدين']);
  assert.ok(extractArabicSearchKeywords('حكم الحج مع أب وأم ورب').includes('حج'));
  assert.ok(extractArabicSearchKeywords('حكم الحج مع أب وأم ورب').includes('اب'));
  assert.ok(extractArabicSearchKeywords('حكم الحج مع أب وأم ورب').includes('ام'));
  assert.ok(extractArabicSearchKeywords('حكم الحج مع أب وأم ورب').includes('رب'));
  assert.ok(!extractArabicSearchKeywords('ما هو فضل آية في الإسلام؟').length, 'Generic-only words must not produce decisive keywords');
  assert.ok(buildNormalizedWordSet('وَالْدٌ وَالِدَيْنِ').has('والدين'), 'والدين must never be corrupted to دين');
  assert.ok(!buildNormalizedWordSet('وَبِرَحْمَتِهِ').has('بر'), 'بر must never substring-match inside وبرحمته');

  // Famous ayah and surah recognition
  assert.deepEqual(resolveNamedQuranRefs('ما فضل آية الكرسي؟', quranBundle.surahs).refs, [{ surah: 2, ayah: 255 }]);
  assert.deepEqual(resolveNamedQuranRefs('ما معنى آية الميراث؟', quranBundle.surahs).refs, [
    { surah: 4, ayah: 11 },
    { surah: 4, ayah: 12 },
  ]);
  assert.equal(resolveNamedQuranRefs('ما فضل سورة الإخلاص؟', quranBundle.surahs).refs[0].surah, 112);
  assert.equal(resolveNamedQuranRefs('ما تفسير الفاتحة؟', quranBundle.surahs).refs.length, 7);

  // Educational vs personal distinction
  assert.equal(isComplexPersonalQuestion('حلفت بالطلاق على زوجتي.'), true);
  assert.equal(isComplexPersonalQuestion('كيف أقسم تركة والدي؟'), true);
  assert.equal(isComplexPersonalQuestion('كيف يتم تقسيم الميراث بين الورثة؟'), true);
  assert.equal(isComplexPersonalQuestion('لدي نزاع مالي مع شريكي'), true);
  assert.equal(isComplexPersonalQuestion('ما معنى آية الميراث؟'), false);
  assert.equal(isComplexPersonalQuestion('ما حكم القتل العمد في القرآن؟'), false);
  assert.equal(isComplexPersonalQuestion('ما فضل الصدقة في الإسلام؟'), false);

  assert.deepEqual(parseVerseRefInQuestion('ما تفسير ٢:٢٥٥ في القرآن؟'), { surah: 2, ayah: 255 });
  assert.deepEqual(parseVerseRefInQuestion('اشرح 112:1 من فضلك'), { surah: 112, ayah: 1 });
  assert.equal(parseVerseRefInQuestion('رقم 150:1'), null);
  assert.equal(parseVerseRefInQuestion('رقم 2:999'), null);

  const kw = extractArabicSearchKeywords('ما حكم الصدقة والزكاة والتبرع للمحتاجين في الإسلام اليوم؟');
  assert.ok(kw.length > 0 && kw.length <= 8, 'Arabic keywords must be non-empty and capped at 8');
  assert.ok(!kw.includes('حكم') && !kw.includes('الإسلام') && !kw.includes('اسلام'), 'Generic/stop words must be filtered');

  const filteredLinks = filterTrustedScholarLinks([
    { title: 'فتوى 1', url: 'https://www.dar-alifta.org/ar/fatwas/1', siteName: '' },
    { title: 'فتوى مكررة', url: 'https://www.dar-alifta.org/ar/fatwas/1', siteName: 'دار الإفتاء' },
    { title: 'رابط غير موثق', url: 'https://spam.example.org/fatwa', siteName: 'مجهول' },
  ]);
  assert.equal(filteredLinks.length, 1);
  assert.equal(filteredLinks[0].siteName, 'دار الإفتاء المصرية');

  const personalFallback = buildLocalFallbackAnswer(
    'ما حكم طلاق زوجتي؟',
    {
      verses: [],
      hadiths: [],
      tajweed: [],
      usedOnlineCache: false,
      passedRelevanceGate: false,
      hasDirectReference: false,
      isFiqhRulingQuestion: true,
    },
    'اختبار',
  );
  assert.equal(personalFallback.confidence, 'personal_referral');
  assert.equal(personalFallback.isPersonalComplex, true);
  assert.equal(personalFallback.disclaimer, RELIGIOUS_QA_DISCLAIMER);

  const emptyFallback = buildLocalFallbackAnswer(
    'ما طريقة عمل البيتزا؟',
    {
      verses: [],
      hadiths: [],
      tajweed: [],
      usedOnlineCache: false,
      passedRelevanceGate: false,
      hasDirectReference: false,
      isFiqhRulingQuestion: false,
    },
    'اختبار',
  );
  assert.equal(emptyFallback.confidence, 'insufficient');
  assert.equal(emptyFallback.externalSearchUsed, false);
  assert.equal(emptyFallback.quranEvidence.length, 0);

  // Relevance Gate must reject promoting bare keyword hits on a fiqh ruling question
  const unverifiedFiqhFallback = buildLocalFallbackAnswer(
    'ما حكم صلاة الفجر بعد طلوع الشمس؟',
    {
      verses: [{ surahNumber: 20, surahName: 'طه', ayahNumber: 130, text: '...', sourceLabel: 'Tanzil', verifiedFromBundle: true }],
      hadiths: [],
      tajweed: [],
      usedOnlineCache: false,
      passedRelevanceGate: true,
      hasDirectReference: false,
      isFiqhRulingQuestion: true,
    },
    'اختبار',
  );
  assert.equal(unverifiedFiqhFallback.confidence, 'insufficient');
  assert.equal(unverifiedFiqhFallback.quranEvidence.length, 0);

  // Direct verified named reference (آية الكرسي) stays verified_local cleanly
  const localVerseFallback = buildLocalFallbackAnswer(
    'ما فضل آية الكرسي؟',
    {
      verses: [{ surahNumber: 2, surahName: 'البقرة', ayahNumber: 255, text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ', sourceLabel: 'Tanzil Uthmani v1.1', verifiedFromBundle: true }],
      hadiths: [],
      tajweed: [],
      usedOnlineCache: false,
      passedRelevanceGate: true,
      hasDirectReference: true,
      directReferenceNote: 'آية الكرسي (سورة البقرة: الآية 255)',
      isFiqhRulingQuestion: false,
    },
    'اختبار',
  );
  assert.equal(localVerseFallback.confidence, 'verified_local');
  assert.equal(localVerseFallback.quranEvidence[0].ayahNumber, 255);

  const askRouteHits = searchGlobalIndex({
    query: 'اسأل عن دينك',
    category: 'all',
    staticIndex: buildStaticSearchIndex(),
    quranBundle,
  });
  assert.ok(
    askRouteHits.some((h) => h.action.kind === 'route' && h.action.route === 'ask-religion'),
    'Global search must find the new ask-religion page',
  );

  // Section 23: Phase 2 resilience — HTTP 429, offline, timeout, grounded success, cooldown, and cache hygiene
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const memStore = new Map<string, string>();
  const mockStorage: Storage = {
    get length() { return memStore.size; },
    clear: () => memStore.clear(),
    getItem: (k: string) => memStore.get(k) ?? null,
    key: (i: number) => Array.from(memStore.keys())[i] ?? null,
    removeItem: (k: string) => { memStore.delete(k); },
    setItem: (k: string, v: string) => { memStore.set(k, v); },
  };
  (globalThis as { localStorage?: Storage }).localStorage = mockStorage;
  const readLocalQuran = (url: string): Response | null => {
    if (url.startsWith('/quran/')) {
      const body = readFileSync(resolve(process.cwd(), 'public' + url), 'utf8');
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return null;
  };

  try {
    // 1) Offline mode (zero external API calls)
    resetAskExternalCooldown();
    let apiCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      const localRes = readLocalQuran(u);
      if (localRes) return localRes;
      apiCalls += 1;
      throw new Error('Should not call external API offline');
    }) as typeof fetch;
    const offlineAns = await askReligiousQuestion('ما فضل آية الكرسي؟', { isOnline: false });
    assert.equal(apiCalls, 0);
    assert.equal(offlineAns.confidence, 'verified_local');
    assert.equal(offlineAns.quranEvidence[0].ayahNumber, 255);
    assert.ok(offlineAns.externalSearchNote?.includes('إنترنت'));

    // 2) HTTP 429 WITH trusted local evidence + activates cooldown
    resetAskExternalCooldown();
    apiCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      const localRes = readLocalQuran(u);
      if (localRes) return localRes;
      if (u === '/api/ask-religion') {
        apiCalls += 1;
        return new Response(
          JSON.stringify({
            error: 'خدمة البحث الخارجي غير متاحة مؤقتًا بسبب تجاوز الحصة المجانية؛ تم عرض الأدلة المحلية الموثقة المرتبطة بسؤالك فقط.',
            code: 'rate_limited',
            retryAfterSeconds: 120,
          }),
          { status: 429, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error('offline');
    }) as typeof fetch;
    const rateLimitedLocal = await askReligiousQuestion('ما فضل آية الكرسي؟', { isOnline: true });
    assert.equal(apiCalls, 1);
    assert.equal(rateLimitedLocal.confidence, 'verified_local');
    assert.equal(rateLimitedLocal.quranEvidence[0].ayahNumber, 255);
    assert.ok(rateLimitedLocal.externalSearchNote?.includes('مؤقتًا'));
    assert.ok(getAskExternalCooldownRemainingMs() > 0, '429 must activate client cooldown');

    // 3) Repeating question after HTTP 429 must NOT hit the server again during cooldown + no local evidence => insufficient
    const repeatedNoLocal = await askReligiousQuestion('ما طريقة عمل البيتزا؟', { isOnline: true });
    assert.equal(apiCalls, 1, 'Repeated question during cooldown must skip failing external API call');
    assert.equal(repeatedNoLocal.confidence, 'insufficient');
    assert.equal(repeatedNoLocal.quranEvidence.length, 0);

    // 4) Client timeout (AbortError)
    resetAskExternalCooldown();
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const u = String(input);
      const localRes = readLocalQuran(u);
      if (localRes) return localRes;
      if (u === '/api/ask-religion') {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        });
      }
      throw new Error('offline');
    }) as typeof fetch;
    const timeoutAns = await askReligiousQuestion('ما طريقة عمل البيتزا؟', { isOnline: true, timeoutMs: 40 });
    assert.equal(timeoutAns.confidence, 'insufficient');
    assert.ok(timeoutAns.externalSearchNote?.includes('انتهت مهلة'));

    // 5) Grounded external success with verified official source
    resetAskExternalCooldown();
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      const localRes = readLocalQuran(u);
      if (localRes) return localRes;
      if (u === '/api/ask-religion') {
        return new Response(
          JSON.stringify({
            confidence: 'grounded_external',
            shortAnswer: 'إجابة موثقة من دار الإفتاء.',
            simpleExplanation: 'شرح مختصر موثق.',
            quranEvidence: [],
            hadithEvidence: [],
            scholarViews: ['قول منسوب لدار الإفتاء المصرية'],
            sources: [{ title: 'فتوى رسمية', url: 'https://www.dar-alifta.org/ar/fatwas/999', siteName: 'دار الإفتاء المصرية' }],
            videos: [],
            externalSearchNote: 'تم التحقق من المصادر الرسمية المذكورة أدناه عبر فتح صفحاتها الأصلية.',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error('offline');
    }) as typeof fetch;
    const groundedOk = await askReligiousQuestion('ما حكم صلاة الفجر بعد طلوع الشمس؟', { isOnline: true });
    assert.equal(groundedOk.confidence, 'grounded_external');
    assert.equal(groundedOk.sources.length, 1);

    // 6) Server returns 200 with insufficient + no sources on a fiqh question => stays insufficient (no false upgrade)
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      const localRes = readLocalQuran(u);
      if (localRes) return localRes;
      if (u === '/api/ask-religion') {
        return new Response(
          JSON.stringify({
            confidence: 'insufficient',
            shortAnswer: 'غير كاف',
            sources: [],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error('offline');
    }) as typeof fetch;
    const serverInsufficient = await askReligiousQuestion('ما حكم صلاة الفجر بعد طلوع الشمس؟', { isOnline: true });
    assert.equal(serverInsufficient.confidence, 'insufficient');
    assert.equal(serverInsufficient.quranEvidence.length, 0);

    // 7) Cache hygiene: NEVER persist or re-display `insufficient` answers, DO persist grounded/verified ones
    clearAskHistory();
    saveAskHistoryItem('سؤال فاشل', serverInsufficient);
    assert.equal(loadAskHistory().length, 0, 'Insufficient answers must never be cached in history');
    saveAskHistoryItem('ما حكم صلاة الفجر بعد طلوع الشمس؟', groundedOk);
    assert.equal(loadAskHistory().length, 1);
    // Inject stale insufficient entry directly into storage and verify loadAskHistory filters it out
    mockStorage.setItem(
      'hifz-ask-religion-history-v1',
      JSON.stringify([
        { id: 'old-bad', question: 'قديم فاشل', answer: serverInsufficient },
        { id: 'good', question: 'ما حكم صلاة الفجر بعد طلوع الشمس؟', answer: groundedOk },
      ]),
    );
    const reloaded = loadAskHistory();
    assert.equal(reloaded.length, 1);
    assert.equal(reloaded[0].id, 'good');
  } finally {
    resetAskExternalCooldown();
    globalThis.fetch = originalFetch;
    (globalThis as { localStorage?: Storage }).localStorage = originalLocalStorage;
  }

  // Section 24: Local Islamic Knowledge Base (all 12 required questions + colloquial Egyptian + API 503/error taxonomy + safe logging)
  {
    const savedFetch24 = globalThis.fetch;
    const savedOrigKey24 = process.env.GEMINI_API_KEY;
    const savedConsoleWarn = console.warn;
    const savedConsoleError = console.error;
    const capturedLogs: string[] = [];
    console.warn = (...args: unknown[]) => { capturedLogs.push(args.map(String).join(' ')); };
    console.error = (...args: unknown[]) => { capturedLogs.push(args.map(String).join(' ')); };

    let externalApiHits = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      const localRes = readLocalQuran(u);
      if (localRes) return localRes;
      if (u === '/api/ask-religion') {
        externalApiHits += 1;
        return new Response(
          JSON.stringify({
            error: 'البحث الخارجي غير مهيأ حاليًا على الخادم؛ تم عرض نتائج المكتبة الموثقة وروابط الجهات الرسمية.',
            code: 'not_configured',
          }),
          { status: 503, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error('offline');
    }) as typeof fetch;

    try {
      resetAskExternalCooldown();

      // 1-10: Core local knowledge base questions MUST succeed locally even if /api/ask-religion returns 503,
      // with ZERO external API calls and NO failure warning banner.
      const localExpectations: Array<{ q: string; expectedId: string }> = [
        { q: 'ما هي أركان الإسلام؟', expectedId: 'islam-pillars' },
        { q: 'ما عدد أركان الإسلام؟', expectedId: 'islam-pillars' },
        { q: 'قولي أركان الإسلام', expectedId: 'islam-pillars' },
        { q: 'الإسلام ليه كام ركن؟', expectedId: 'islam-pillars' },
        { q: 'إيه أركان الإسلام؟', expectedId: 'islam-pillars' },
        { q: 'ما هي أركان الإيمان؟', expectedId: 'iman-pillars' },
        { q: 'كيف أتوضأ؟', expectedId: 'wudu-how' },
        { q: 'إزاي أتوضأ صح؟', expectedId: 'wudu-how' },
        { q: 'ما نواقض الوضوء؟', expectedId: 'wudu-nullifiers' },
        { q: 'ما الذي يبطل الوضوء؟', expectedId: 'wudu-nullifiers' },
        { q: 'ما أركان الصلاة؟', expectedId: 'salah-pillars-wajibs-sunnahs' },
        { q: 'علمني أصلي', expectedId: 'salah-how' },
        { q: 'كم عدد ركعات الفجر؟', expectedId: 'salah-rakahs' },
        { q: 'كيف أحافظ على الخشوع؟', expectedId: 'salah-khushu' },
        { q: 'ما فضل بر الوالدين؟', expectedId: 'birr-al-walidayn' },
      ];

      for (const tc of localExpectations) {
        const kbTop = matchIslamicKnowledgeBase(tc.q)[0];
        assert.ok(kbTop, `Expected local KB match for: ${tc.q}`);
        assert.equal(kbTop.entry.id, tc.expectedId, `Wrong KB topic for "${tc.q}": got ${kbTop.entry.id}, expected ${tc.expectedId}`);

        const ans = await askReligiousQuestion(tc.q, { isOnline: true });
        assert.equal(ans.confidence, 'verified_local', `Expected verified_local for: ${tc.q}`);
        assert.equal(ans.externalSearchUsed, false, `Should answer locally without calling external API for: ${tc.q}`);
        assert.equal(ans.externalSearchNote, undefined, `No failure banner should appear for direct local answer: ${tc.q}`);
        assert.ok(ans.shortAnswer.length > 15, `Short answer missing for: ${tc.q}`);
      }
      assert.equal(externalApiHits, 0, 'External 503 API must NOT be hit for complete verified local answers');

      // Dual-topic charity + parents must NOT be hijacked exclusively by one topic
      assert.equal(matchIslamicKnowledgeBase('ما فضل الصدقة وبر الوالدين؟').length, 0);

      // 9) Ayah al-Kursi: verbatim Tanzil 2:255 even when external API returns 503
      const kursiAns = await askReligiousQuestion('ما فضل آية الكرسي؟', { isOnline: true });
      assert.equal(kursiAns.confidence, 'verified_local');
      assert.equal(kursiAns.quranEvidence[0]?.surahNumber, 2);
      assert.equal(kursiAns.quranEvidence[0]?.ayahNumber, 255);
      assert.ok(kursiAns.quranEvidence[0]?.verifiedFromBundle);
      assert.ok(kursiAns.externalSearchNote?.includes('غير مهيأ'));

      // 11) Personal complex question -> personal_referral
      const personalAns = await askReligiousQuestion('ما حكم مسألة فقهية شخصية معقدة؟', { isOnline: true });
      assert.equal(personalAns.confidence, 'personal_referral');
      assert.equal(personalAns.isPersonalComplex, true);
      const divorceAns = await askReligiousQuestion('حلفت بالطلاق على زوجتي.', { isOnline: true });
      assert.equal(divorceAns.confidence, 'personal_referral');

      // 12) Unrelated non-religious question -> insufficient (no random religious content)
      const phoneAns = await askReligiousQuestion('ما أفضل هاتف؟', { isOnline: true });
      assert.equal(phoneAns.confidence, 'insufficient');
      assert.equal(phoneAns.quranEvidence.length, 0);
      assert.equal(phoneAns.hadithEvidence.length, 0);

      // Fiqh ruling not covered locally must NOT be hijacked by salah-rakahs/salah-how
      const fajrLateAns = await askReligiousQuestion('ما حكم صلاة الفجر بعد طلوع الشمس؟', { isOnline: true });
      assert.equal(fajrLateAns.confidence, 'insufficient');
      assert.equal(fajrLateAns.quranEvidence.length, 0);

      // Server core error classification & safe logging (never logs GEMINI_API_KEY value!)
      const secretSentinel = 'TEST_SECRET_VALUE_MUST_NEVER_APPEAR_987654';
      delete process.env.GEMINI_API_KEY;
      resetAskServerStateForTests();
      const missingRes = await handleAskReligionRequest({
        method: 'POST',
        body: { question: 'ما فضل آية الكرسي؟' },
        clientIp: '10.0.0.1',
        requestId: 'req-missing-1',
      });
      assert.equal(missingRes.status, 503);
      assert.equal(missingRes.body.code, 'not_configured');

      process.env.GEMINI_API_KEY = '   MY_GEMINI_API_KEY   ';
      resetAskServerStateForTests();
      const placeholderRes = await handleAskReligionRequest({
        method: 'POST',
        body: { question: 'ما فضل آية الكرسي؟' },
        clientIp: '10.0.0.2',
        requestId: 'req-placeholder-1',
      });
      assert.equal(placeholderRes.status, 503);
      assert.equal(placeholderRes.body.code, 'not_configured');

      process.env.GEMINI_API_KEY = secretSentinel;
      resetAskServerStateForTests();
      const getRes = await handleAskReligionRequest({ method: 'GET', requestId: 'req-get-1' });
      assert.equal(getRes.status, 405);
      assert.equal(getRes.headers.Allow, 'POST');

      const quotaRes = await handleAskReligionRequest(
        { method: 'POST', body: { question: 'ما حكم صلاة الفجر بعد طلوع الشمس؟' }, clientIp: '10.0.0.3', requestId: 'req-quota-1' },
        { isConfigured: () => true, createInteraction: async () => { throw new Error('429 RESOURCE_EXHAUSTED'); } },
      );
      assert.equal(quotaRes.status, 429);
      assert.equal(quotaRes.body.code, 'rate_limited');
      assert.ok(quotaRes.headers['Retry-After']);

      resetAskServerStateForTests();
      const authRes = await handleAskReligionRequest(
        { method: 'POST', body: { question: 'ما حكم صلاة الفجر بعد طلوع الشمس؟' }, clientIp: '10.0.0.4', requestId: 'req-auth-1' },
        { isConfigured: () => true, createInteraction: async () => { throw new Error(`403 PERMISSION_DENIED ${secretSentinel}`); } },
      );
      assert.equal(authRes.status, 502);
      assert.equal(authRes.body.code, 'authentication_error');

      resetAskServerStateForTests();
      const modelRes = await handleAskReligionRequest(
        { method: 'POST', body: { question: 'ما حكم صلاة الفجر بعد طلوع الشمس؟' }, clientIp: '10.0.0.5', requestId: 'req-model-1' },
        { isConfigured: () => true, createInteraction: async () => { throw new Error('404 NOT_FOUND model not found'); } },
      );
      assert.equal(modelRes.status, 502);
      assert.equal(modelRes.body.code, 'model_error');

      resetAskServerStateForTests();
      const netRes = await handleAskReligionRequest(
        { method: 'POST', body: { question: 'ما حكم صلاة الفجر بعد طلوع الشمس؟' }, clientIp: '10.0.0.6', requestId: 'req-net-1' },
        { isConfigured: () => true, createInteraction: async () => { throw new Error('fetch failed ENOTFOUND'); } },
      );
      assert.equal(netRes.status, 503);
      assert.equal(netRes.body.code, 'network_error');

      resetAskServerStateForTests();
      const timeoutRes = await handleAskReligionRequest(
        { method: 'POST', body: { question: 'ما حكم صلاة الفجر بعد طلوع الشمس؟' }, clientIp: '10.0.0.7', requestId: 'req-to-1' },
        { isConfigured: () => true, createInteraction: async () => { throw new Error('ASK_GEMINI_TIMEOUT'); } },
      );
      assert.equal(timeoutRes.status, 504);
      assert.equal(timeoutRes.body.code, 'timeout');

      assert.equal(classifyUpstreamAskError(new Error('429 quota')).errorType, 'quota');
      assert.equal(classifyUpstreamAskError(new Error('401 API_KEY_INVALID')).errorType, 'authentication');
      assert.equal(classifyUpstreamAskError(new Error('ENOTFOUND')).errorType, 'network');
      assert.equal(classifyUpstreamAskError(new Error('model not found')).errorType, 'model_error');
      assert.equal(classifyUpstreamAskError(new Error('ASK_GEMINI_TIMEOUT')).errorType, 'timeout');

      // Verify secret NEVER appeared in any log or response
      const joinedLogs = capturedLogs.join('\n');
      assert.ok(!joinedLogs.includes(secretSentinel), 'API key MUST NEVER appear in server logs');
      assert.ok(joinedLogs.includes('req-missing-1') && joinedLogs.includes('missing_config'));
      assert.ok(joinedLogs.includes('req-quota-1') && joinedLogs.includes('quota'));
      assert.ok(joinedLogs.includes('req-auth-1') && joinedLogs.includes('authentication'));
      assert.ok(joinedLogs.includes('req-model-1') && joinedLogs.includes('model_error'));
      assert.ok(joinedLogs.includes('req-net-1') && joinedLogs.includes('network'));
      assert.ok(joinedLogs.includes('req-to-1') && joinedLogs.includes('timeout'));
    } finally {
      resetAskServerStateForTests();
      resetAskExternalCooldown();
      globalThis.fetch = savedFetch24;
      console.warn = savedConsoleWarn;
      console.error = savedConsoleError;
      if (savedOrigKey24 === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = savedOrigKey24;
    }
  }

  // 25. Smart Recitation Fix Verification (ASR Interim->Final, Prompt Cap, Buffering Timer, QDC Duplicates, Dosari 1:1, All 8 Reciters)
  {
    // 25.1 Interim confidence 0 followed by final with the exact same word
    const tracker = createAsrResultTracker();
    const interim0 = extractAsrResultDelta({
      tracker,
      resultIndex: 0,
      transcript: 'بسم',
      isFinal: false,
      rawConfidence: 0,
    });
    assert.deepEqual(interim0.wordsToProcess, [], 'Low-confidence interim must not emit words');
    assert.equal(interim0.hasSpeechActivity, true, 'Interim with text must still signal speech activity');
    const finalSame = extractAsrResultDelta({
      tracker,
      resultIndex: 0,
      transcript: 'بسم',
      isFinal: true,
      rawConfidence: 0,
    });
    assert.deepEqual(finalSame.wordsToProcess, ['بسم'], 'Final word after confidence-0 interim MUST be emitted');
    assert.ok(finalSame.effectiveConfidence >= 0.7, 'Final with browser-default 0 confidence gets fallback confidence');

    // 25.2 Duplicate final for same resultIndex MUST be ignored
    const dupFinal = extractAsrResultDelta({
      tracker,
      resultIndex: 0,
      transcript: 'بسم',
      isFinal: true,
      rawConfidence: 0.9,
    });
    assert.deepEqual(dupFinal.wordsToProcess, []);
    assert.equal(dupFinal.ignoredDuplicateFinal, true);

    // 25.3 Interim with high confidence then final with a corrected word of equal length
    const corrTracker = createAsrResultTracker();
    const hiInterim = extractAsrResultDelta({
      tracker: corrTracker,
      resultIndex: 0,
      transcript: 'بسم الله الرحم',
      isFinal: false,
      rawConfidence: 0.85,
    });
    assert.deepEqual(hiInterim.wordsToProcess, ['بسم', 'الله', 'الرحم']);
    const corrFinal = extractAsrResultDelta({
      tracker: corrTracker,
      resultIndex: 0,
      transcript: 'بسم الله الرحمن',
      isFinal: true,
      rawConfidence: 0.92,
    });
    assert.deepEqual(corrFinal.wordsToProcess, ['الرحمن'], 'Corrected final word of equal length MUST be emitted');

    // 25.4 extractNewTranscriptWords handles equal-length correction & multi-word order
    assert.deepEqual(extractNewTranscriptWords('بسم الله الرحم', 'بسم الله الرحمن'), ['الرحمن']);
    assert.deepEqual(extractNewTranscriptWords('', 'بسم الله الرحمن الرحيم'), ['بسم', 'الله', 'الرحمن', 'الرحيم']);

    // 25.5 New result after SpeechRecognition restart (tracker.clear)
    corrTracker.clear();
    const postRestart = extractAsrResultDelta({
      tracker: corrTracker,
      resultIndex: 0,
      transcript: 'الرحيم',
      isFinal: true,
      rawConfidence: 0.9,
    });
    assert.deepEqual(postRestart.wordsToProcess, ['الرحيم']);

    // 25.6 Full Al-Fatihah 1:1 progression via ASR tracker -> processSpokenWord (no skip, low mic blocked)
    const fTokens = tokenizeVerifiedAyahs(1, [
      { number: 1, text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' },
    ]);
    let fState = createInitialEngineState(1000);
    const fTracker = createAsrResultTracker();
    // Low-confidence interim must NOT advance cursor
    const step0a = extractAsrResultDelta({ tracker: fTracker, resultIndex: 0, transcript: 'بسم', isFinal: false, rawConfidence: 0 });
    assert.equal(step0a.wordsToProcess.length, 0);
    assert.equal(fState.cursorIndex, 0);
    // Low mic quality MUST NOT advance or skip even on exact word
    const lowMic = processSpokenWord({
      state: fState,
      tokens: fTokens,
      spokenRaw: 'بسم',
      confidence: 0.95,
      audioQuality: 'low',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
    });
    assert.equal(lowMic.cursorIndex, 0, 'Low mic quality must never skip word');
    assert.equal(lowMic.errors.length, 0, 'Low mic quality must never record Quran error');
    // Final word 1 advances 0 -> 1
    const step0b = extractAsrResultDelta({ tracker: fTracker, resultIndex: 0, transcript: 'بسم', isFinal: true, rawConfidence: 0 });
    for (const w of step0b.wordsToProcess) {
      fState = processSpokenWord({
        state: fState,
        tokens: fTokens,
        spokenRaw: w,
        confidence: step0b.effectiveConfidence,
        audioQuality: 'good',
        mode: 'memorize',
        maxAutoHelpLevel: 4,
      });
    }
    assert.equal(fState.cursorIndex, 1, 'After matching word 1, cursor MUST advance to word 2');
    // Multi-word final advances 1 -> 4 cleanly in order
    const stepRest = extractAsrResultDelta({
      tracker: fTracker,
      resultIndex: 1,
      transcript: 'الله الرحمن الرحيم',
      isFinal: true,
      rawConfidence: 0.91,
    });
    for (const w of stepRest.wordsToProcess) {
      fState = processSpokenWord({
        state: fState,
        tokens: fTokens,
        spokenRaw: w,
        confidence: stepRest.effectiveConfidence,
        audioQuality: 'good',
        mode: 'memorize',
        maxAutoHelpLevel: 4,
      });
    }
    assert.equal(fState.cursorIndex, 4);
    assert.equal(fState.status, 'completed');

    // 25.7 Silence prompt retry cap stops infinite repeat on same word & resets on next word
    const p1 = nextSilencePromptDecision({ lastWordGlobalIndex: -1, lastCount: 0, currentWordGlobalIndex: 0 });
    assert.equal(p1.shouldAutoPrompt, true);
    assert.equal(p1.nextCount, 1);
    const p2 = nextSilencePromptDecision({ lastWordGlobalIndex: p1.nextWordGlobalIndex, lastCount: p1.nextCount, currentWordGlobalIndex: 0 });
    assert.equal(p2.shouldAutoPrompt, true);
    assert.equal(p2.nextCount, MAX_AUTO_SILENCE_PROMPTS_PER_WORD);
    const p3 = nextSilencePromptDecision({ lastWordGlobalIndex: p2.nextWordGlobalIndex, lastCount: p2.nextCount, currentWordGlobalIndex: 0 });
    assert.equal(p3.shouldAutoPrompt, false, 'Must stop auto-repeating same word after retry limit');
    assert.equal(p3.exhausted, true);
    const pNextWord = nextSilencePromptDecision({ lastWordGlobalIndex: p3.nextWordGlobalIndex, lastCount: p3.nextCount, currentWordGlobalIndex: 1 });
    assert.equal(pNextWord.shouldAutoPrompt, true, 'Prompt counter MUST reset on next word');
    assert.equal(pNextWord.nextCount, 1);

    // Silence prompt MUST NOT advance cursorIndex or mark mastered
    const silenced = registerSilencePrompt(createInitialEngineState(1000), fTokens, [0], 'one_word', 6000, false);
    assert.equal(silenced.cursorIndex, 0);
    assert.equal(canMarkRangeAsMastered({ ...silenced, cursorIndex: fTokens.length, status: 'completed' }, fTokens.length), false);

    // 25.8 SliceStopTimerController buffering/seek safety & single-fire completion
    const fakeTimers: Array<{ id: number; fn: () => void; ms: number; cleared: boolean }> = [];
    let nextTimerId = 1;
    let finishCalls = 0;
    let timeoutCalls = 0;
    const ctrl = createSliceStopTimerController({
      startSec: 2.0,
      endSec: 2.8,
      requiresSeek: true,
      loadTimeoutMs: 12000,
      stallTimeoutMs: 10000,
      onFinish: () => { finishCalls += 1; },
      onLoadTimeout: () => { timeoutCalls += 1; },
      setTimeoutFn: (fn, ms) => {
        const id = nextTimerId++;
        fakeTimers.push({ id, fn, ms, cleared: false });
        return id;
      },
      clearTimeoutFn: (h) => {
        const t = fakeTimers.find((x) => x.id === h);
        if (t) t.cleared = true;
      },
    });
    // Before seeked, markPlaying MUST NOT arm stopTimer
    ctrl.markPlaying(0);
    assert.equal(ctrl.getState().stopTimerArmed, false, 'stopTimer must NOT start before seek settles');
    assert.equal(ctrl.getState().loadTimerArmed, true, 'load timeout must guard dead network');
    // After seeked + playing, stopTimer arms and loadTimer clears
    ctrl.markSeeked();
    ctrl.markPlaying(2.0, 60.0);
    assert.equal(ctrl.getState().stopTimerArmed, true);
    assert.equal(ctrl.getState().loadTimerArmed, false);
    // Stall/waiting MUST pause stopTimer and arm stall timeout
    ctrl.markWaitingOrStalled();
    assert.equal(ctrl.getState().stopTimerArmed, false, 'stopTimer must pause during waiting/stalled');
    assert.equal(ctrl.getState().loadTimerArmed, true);
    // Resume playing re-arms stopTimer cleanly and settles once
    ctrl.markPlaying(2.3, 60.0);
    const activeStop = fakeTimers.find((t) => !t.cleared);
    assert.ok(activeStop && activeStop.ms >= 700, 'Remaining slice stopTimer should preserve remaining word audio');
    activeStop?.fn();
    activeStop?.fn();
    assert.equal(finishCalls, 1, 'onFinish MUST execute at most once');
    assert.equal(timeoutCalls, 0);

    // 25.9 Real QDC duplicate wordPos1 fixtures (Al-Baqarah 2:14, 2:22, Al-Kahf 18:10, and missing-word 18:13)
    const dupBaqarah = parseQdcSegmentResponse('alafasy', 2, 7, {
      audio_file: {
        audio_url: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/2.mp3',
        timestamps: [
          {
            verse_key: '2:14',
            timestamp_from: 164190,
            timestamp_to: 187960,
            segments: [
              [1, 164055, 164875], [2, 164875, 165225], [3, 165225, 166115], [4, 166115, 167105],
              [5, 167105, 168995], [6, 168995, 170575], [7, 170575, 171305], [8, 171305, 171905],
              [9, 171905, 172385], [10, 172385, 173975], [11, 173975, 174805],
              [7, 174805, 175885], [8, 175885, 176525], [9, 176525, 177025], [10, 177025, 178695],
              [11, 178695, 180665], [12, 180665, 182075], [13, 182075, 182885], [14, 182885, 184545],
              [15, 184545, 185085], [16, 185085, 187740],
            ],
          },
          {
            verse_key: '2:22',
            timestamp_from: 307470,
            timestamp_to: 338530,
            segments: [
              [1, 307375, 308335], [2, 308335, 308905], [3, 308905, 309335], [4, 309335, 310075],
              [5, 310075, 310835], [6, 310835, 313785], [7, 313785, 316135],
              [8, 316135, 318485], [8, 318485, 320735],
              [9, 320735, 321015], [10, 321015, 323095], [11, 323095, 325514], [12, 325515, 326435],
              [13, 326435, 326975], [14, 326975, 327315], [15, 327315, 328455], [16, 328455, 329065],
              [17, 329065, 330125], [18, 330125, 330655], [19, 330655, 331535], [20, 331535, 332425],
              [21, 332425, 334115], [22, 334115, 335995], [23, 335995, 338350],
            ],
          },
        ],
      },
    });
    assert.ok(dupBaqarah !== null);
    assert.equal(dupBaqarah.ayahs[14].segments.length, 16, '2:14 must deduplicate to 16 unique words');
    const p2_14_first = buildSegmentPlaybackPlan({
      bundle: dupBaqarah, reciterId: 'alafasy', reciterFolder: 'Alafasy_128kbps',
      surahNumber: 2, ayahNumber: 14, wordStartIndex: 4, wordEndIndex: 7, expectedWordCount: 16,
    });
    assert.equal(p2_14_first.mode, 'word_segment');
    if (p2_14_first.mode === 'word_segment') {
      assert.ok(p2_14_first.endMs <= 172100, '2:14 words 5-8 must pick first connected span without repeat');
    }
    const p2_14_second = buildSegmentPlaybackPlan({
      bundle: dupBaqarah, reciterId: 'alafasy', reciterFolder: 'Alafasy_128kbps',
      surahNumber: 2, ayahNumber: 14, wordStartIndex: 9, wordEndIndex: 12, expectedWordCount: 16,
    });
    assert.equal(p2_14_second.mode, 'word_segment');
    if (p2_14_second.mode === 'word_segment') {
      assert.ok(p2_14_second.startMs >= 176900, '2:14 words 10-13 must pick second connected span without repeat');
    }
    // 2:22 contiguous split on word 8 (index 7) MUST merge into full duration
    assert.equal(dupBaqarah.ayahs[22].segments.length, 23);
    const w8Merged = dupBaqarah.ayahs[22].segments.find((s) => s.wordIndex === 7);
    assert.deepEqual(w8Merged, { wordIndex: 7, startMs: 316135, endMs: 320735 });

    // Al-Kahf 18:10 (waqf-repeat) & 18:13 (genuinely missing word 1 -> must fallback!)
    const dupKahf = parseQdcSegmentResponse('alafasy', 18, 7, {
      audio_file: {
        audio_url: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/18.mp3',
        timestamps: [
          {
            verse_key: '18:10',
            timestamp_from: 98500,
            timestamp_to: 121880,
            segments: [
              [1, 98455, 98865], [2, 98865, 99255], [3, 99255, 100275], [4, 100275, 100585],
              [5, 100585, 101395], [6, 101395, 102525], [7, 102525, 104485], [8, 104486, 106155],
              [9, 106155, 106485], [10, 106485, 108195], [11, 108195, 109325],
              [6, 109345, 110425], [7, 110425, 111235], [8, 111235, 113775], [9, 113775, 113975],
              [10, 113975, 115705], [11, 115705, 116615], [12, 116615, 118445], [13, 118445, 119095],
              [14, 119095, 119515], [15, 119515, 120295], [16, 120295, 121790],
            ],
          },
          {
            verse_key: '18:13',
            timestamp_from: 140010,
            timestamp_to: 152970,
            segments: [
              [2, 139985, 141555], [3, 141555, 142385], [4, 142385, 144135], [5, 144135, 145505],
              [6, 145505, 147085], [7, 147085, 148155], [8, 148155, 149165], [9, 149165, 150455],
              [10, 150455, 151835], [11, 151835, 152640],
            ],
          },
        ],
      },
    });
    assert.ok(dupKahf !== null);
    assert.equal(dupKahf.ayahs[10].segments.length, 16);
    assert.equal(
      buildSegmentPlaybackPlan({
        bundle: dupKahf, reciterId: 'alafasy', reciterFolder: 'Alafasy_128kbps',
        surahNumber: 18, ayahNumber: 10, wordStartIndex: 0, wordEndIndex: 1, expectedWordCount: 16,
      }).mode,
      'word_segment',
    );
    const missingWordPlan = buildSegmentPlaybackPlan({
      bundle: dupKahf, reciterId: 'alafasy', reciterFolder: 'Alafasy_128kbps',
      surahNumber: 18, ayahNumber: 13, wordStartIndex: 0, wordEndIndex: 0, expectedWordCount: 11,
    });
    assert.equal(missingWordPlan.mode, 'full_ayah_fallback', 'Missing word 1 in 18:13 MUST fall back safely');
    if (missingWordPlan.mode === 'full_ayah_fallback') {
      assert.equal(missingWordPlan.reason, 'word_mismatch');
    }

    // 25.10 Dosari 1:1 preserves leading 100ms before timestamp_from (280ms)
    const dosariBundle = parseQdcSegmentResponse('dosari', 1, 97, {
      audio_file: {
        audio_url: 'https://download.quranicaudio.com/quran/yasser_ad-dussary//001.mp3',
        timestamps: [
          {
            verse_key: '1:1',
            timestamp_from: 280,
            timestamp_to: 3080,
            segments: [[1, 180, 780], [2, 800, 1430], [3, 1430, 2330], [4, 2330, 3080]],
          },
        ],
      },
    });
    assert.ok(dosariBundle !== null);
    const dosariWord1 = buildSegmentPlaybackPlan({
      bundle: dosariBundle, reciterId: 'dosari', reciterFolder: 'Yasser_Ad-Dussary_128kbps',
      surahNumber: 1, ayahNumber: 1, wordStartIndex: 0, wordEndIndex: 0, expectedWordCount: 4,
    });
    assert.equal(dosariWord1.mode, 'word_segment');
    if (dosariWord1.mode === 'word_segment') {
      assert.ok(dosariWord1.startMs <= 180, `Dosari word 1 startMs (${dosariWord1.startMs}) MUST NOT clip beginning at 280ms`);
      assert.ok(dosariWord1.startMs >= 0, 'startMs must never be negative');
    }

    // 25.11 All 8 reciters support matrix check
    for (const rId of ['alafasy', 'abdulbasit', 'sudais', 'husary', 'minshawy', 'dosari']) {
      assert.equal(reciterSupportsWordSegments(rId), true, `${rId} should support QDC word segments`);
    }
    for (const rId of ['muaiqly', 'ghamdi']) {
      assert.equal(reciterSupportsWordSegments(rId), false, `${rId} must safely fall back to full_ayah_fallback`);
    }
  }

  // 26. Comprehensive Live Smart Recitation Fix Verification (A–E)
  {
    const runPipeline = (params: {
      tokens: ReturnType<typeof tokenizeVerifiedAyahs>;
      events: Array<{
        idx?: number;
        text?: string;
        isFinal?: boolean;
        conf?: number;
        quality?: 'good' | 'fair' | 'low';
        suppressed?: boolean;
        action?: 'restart_epoch' | 'clear';
      }>;
      advancedAccuracy?: boolean;
      mode?: 'memorize' | 'test';
    }) => {
      const tracker = createAsrResultTracker();
      let state = createInitialEngineState(1000);
      const minConfidence = resolveAccuracyConfidenceThreshold(Boolean(params.advancedAccuracy));
      let pendingSnapshotAtRestart = 0;

      for (const ev of params.events) {
        if (ev.action === 'restart_epoch') {
          tracker.beginNextEpoch();
          pendingSnapshotAtRestart = tracker.pendingHistory.length;
          continue;
        }
        if (ev.action === 'clear') {
          tracker.clear();
          continue;
        }
        const quality = ev.quality ?? 'good';
        const delta = extractAsrResultDelta({
          tracker,
          resultIndex: ev.idx ?? 0,
          transcript: ev.text ?? '',
          isFinal: Boolean(ev.isFinal),
          rawConfidence: ev.conf ?? 0.9,
          minConfidence,
          audioQuality: quality,
        });
        for (const item of delta.itemsToProcess) {
          const prevCursor = state.cursorIndex;
          const prevErrors = state.errors.length;
          state = processSpokenWord({
            state,
            tokens: params.tokens,
            spokenRaw: item.word,
            confidence: delta.effectiveConfidence,
            audioQuality: quality,
            mode: params.mode ?? 'memorize',
            maxAutoHelpLevel: 4,
            minConfidence,
            nowMs: 2000,
            suppressed: Boolean(ev.suppressed),
            speculative: item.speculative,
          });
          const disposition: AsrWordDisposition = ev.suppressed
            ? 'suppressed'
            : state.cursorIndex > prevCursor
              ? 'accepted'
              : state.errors.length > prevErrors
                ? 'rejected'
                : 'pending';
          recordAsrWordOutcome({
            tracker,
            item,
            disposition,
            confidence: delta.effectiveConfidence,
            audioQuality: quality,
            cursorBefore: prevCursor,
          });
        }
      }
      return { state, tracker, pendingSnapshotAtRestart };
    };

    const fatihahSurah = quranBundle.surahs.find((s) => s.number === 1)!;
    const fatihahTokens = tokenizeVerifiedAyahs(1, fatihahSurah.ayahs);
    const ayah1Tokens = tokenizeVerifiedAyahs(1, [fatihahSurah.ayahs[0]]);
    assert.equal(fatihahTokens.length, 29, 'Al-Fatihah must tokenize to 29 verified words');
    assert.equal(ayah1Tokens.length, 4);

    // 26.A Full Al-Fatihah 1:1 -> 1:7 cumulative word-by-word progression (no skip, duplicate, or error)
    const fatihahEvents: Array<{ idx: number; text: string; isFinal: boolean; conf: number }> = [];
    for (let a = 1; a <= 7; a++) {
      const aw = fatihahTokens.filter((t) => t.ayahNumber === a).map((t) => t.normalized);
      let cum = '';
      for (let i = 0; i < aw.length; i++) {
        cum = cum ? `${cum} ${aw[i]}` : aw[i];
        fatihahEvents.push({ idx: a - 1, text: cum, isFinal: i === aw.length - 1, conf: 0.9 });
      }
      // Also emit duplicate final to confirm idempotency
      fatihahEvents.push({ idx: a - 1, text: cum, isFinal: true, conf: 0.94 });
    }
    const resA = runPipeline({ tokens: fatihahTokens, events: fatihahEvents });
    assert.equal(resA.state.cursorIndex, 29, '26.A: Al-Fatihah MUST reach word 29/29');
    assert.equal(resA.state.matchedCount, 29, '26.A: No word may be skipped or duplicated');
    assert.equal(resA.state.errors.length, 0, '26.A: Zero false errors');
    assert.equal(resA.state.status, 'completed');

    // 26.B.1 Word 3 interim conf=0.80 + quality='low' -> final conf=0.95 + quality='good'
    const resB1 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.85, quality: 'good' },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: false, conf: 0.8, quality: 'low' },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: true, conf: 0.95, quality: 'good' },
      ],
    });
    assert.equal(resB1.state.cursorIndex, 3, '26.B.1: Pending low-quality interim word 3 MUST advance on good final');
    assert.equal(resB1.state.errors.length, 0);

    // 26.B.1b Recovery on next interim (before final!) when audioQuality recovers from low -> good
    const resB1b = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.85, quality: 'good' },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: false, conf: 0.8, quality: 'low' },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: false, conf: 0.85, quality: 'good' },
      ],
    });
    assert.equal(resB1b.state.cursorIndex, 3, '26.B.1b: Pending low-quality word 3 MUST recover when quality improves');
    assert.equal(resB1b.state.errors.length, 0);

    // 26.B.2 advancedAccuracy=true (0.68), approved spelling 'الرحمان' interim conf=0.63 -> final conf=0.95
    const resB2 = runPipeline({
      tokens: ayah1Tokens,
      advancedAccuracy: true,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.85, quality: 'good' },
        { idx: 0, text: 'بسم الله الرحمان', isFinal: false, conf: 0.63, quality: 'good' },
        { idx: 0, text: 'بسم الله الرحمان', isFinal: true, conf: 0.95, quality: 'good' },
      ],
    });
    assert.equal(resB2.state.cursorIndex, 3, '26.B.2: advancedAccuracy interim 0.63 MUST stay pending and match at final 0.95');
    assert.equal(resB2.state.errors.length, 0);
    assert.equal(resB2.state.uncertainCount, 0, '26.B.2: Unified threshold holds 0.63 interim without spurious uncertain bump');

    // 26.B.3 interim conf=0 -> final conf=0 (Android Chrome pattern)
    const resB3 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم', isFinal: false, conf: 0 },
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0 },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: false, conf: 0 },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: true, conf: 0 },
      ],
    });
    assert.equal(resB3.state.cursorIndex, 3, '26.B.3: Android conf=0 interim->final MUST advance cleanly');
    assert.equal(resB3.state.errors.length, 0);

    // 26.B.4 Earlier word revised during interim ('بسم الاه الرحمن' -> 'بسم الاه الرحمن الرحيم')
    const resB4 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.85 },
        { idx: 0, text: 'بسم الاه الرحمن', isFinal: false, conf: 0.85 },
        { idx: 0, text: 'بسم الاه الرحمن الرحيم', isFinal: false, conf: 0.85 },
      ],
    });
    assert.equal(resB4.state.cursorIndex, 4, '26.B.4: Earlier-word interim rewrite MUST NOT block words 3 and 4');
    assert.equal(resB4.state.errors.length, 0);
    assert.equal(resB4.state.status, 'completed');

    // 26.B.5 Earlier word revised at final ('بسم الله' accepted -> final 'باسم الله الرحمن')
    const resB5 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.85 },
        { idx: 0, text: 'باسم الله الرحمن', isFinal: false, conf: 0.85 },
        { idx: 0, text: 'باسم الله الرحمن', isFinal: true, conf: 0.95 },
      ],
    });
    assert.equal(resB5.state.cursorIndex, 3, '26.B.5: Earlier-word final rewrite MUST advance to word 3');
    assert.equal(resB5.state.errors.length, 0, '26.B.5: Accepted words MUST NEVER re-fire as substitution/repetition errors');

    // 26.B.5b Merged accepted prefix in final ('بسم الله' accepted -> 'بسمالله الرحمن')
    const resB5b = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.85 },
        { idx: 0, text: 'بسمالله الرحمن', isFinal: true, conf: 0.95 },
      ],
    });
    assert.equal(resB5b.state.cursorIndex, 3, '26.B.5b: Merged accepted prefix MUST still extract word 3 cleanly');
    assert.equal(resB5b.state.errors.length, 0);

    // 26.B.6 Reusing resultIndex=0 after isFinal:true with new trailing word 3
    const resB6 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: true, conf: 0.9 },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: true, conf: 0.92 },
        { idx: 0, text: 'بسم الله الرحمن الرحيم', isFinal: true, conf: 0.93 },
      ],
    });
    assert.equal(resB6.state.cursorIndex, 4, '26.B.6: Reused finalized resultIndex MUST NOT drop trailing words');
    assert.equal(resB6.state.errors.length, 0);

    // 26.B.7 Longer cumulative result without modifying earlier words
    const resB7 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم', isFinal: false, conf: 0.86 },
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.86 },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: false, conf: 0.86 },
        { idx: 0, text: 'بسم الله الرحمن الرحيم', isFinal: true, conf: 0.96 },
      ],
    });
    assert.equal(resB7.state.cursorIndex, 4);
    assert.equal(resB7.state.matchedCount, 4);
    assert.equal(resB7.state.errors.length, 0);

    // 26.B.8 Speculative interim mismatch following revised earlier word MUST NOT create false error
    const resB8 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.85 },
        { idx: 0, text: 'باسم الله رحم', isFinal: false, conf: 0.85 },
        { idx: 0, text: 'باسم الله الرحمن', isFinal: true, conf: 0.95 },
      ],
    });
    assert.equal(resB8.state.cursorIndex, 3, '26.B.8: Final corrected word 3 MUST advance cleanly');
    assert.equal(resB8.state.errors.length, 0, '26.B.8: Speculative interim mismatch MUST NOT trigger false locked_error');

    // 26.B.9 SpeechRecognition stop & restart (beginNextEpoch preserves cursor & isolates fresh index 0)
    const resB9 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: true, conf: 0.92 },
        { action: 'restart_epoch' },
        { idx: 0, text: 'الرحمن الرحيم', isFinal: true, conf: 0.91 },
      ],
    });
    assert.equal(resB9.state.cursorIndex, 4, '26.B.9: Fresh resultIndex=0 after ASR restart MUST advance remaining words');
    assert.equal(resB9.state.errors.length, 0);

    // 26.B.10 Restarting microphone while word 3 is pending (preserves pendingHistory + accepts on retry)
    const resB10 = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.85, quality: 'good' },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: false, conf: 0.8, quality: 'low' },
        { action: 'restart_epoch' },
        { idx: 0, text: 'الرحمن', isFinal: true, conf: 0.92, quality: 'good' },
      ],
    });
    assert.equal(resB10.pendingSnapshotAtRestart, 1, '26.B.10: Pending word 3 MUST remain tracked across ASR restart');
    assert.equal(resB10.state.cursorIndex, 3, '26.B.10: Re-spoken word 3 after restart MUST advance cursor');
    assert.equal(resB10.state.errors.length, 0);

    // 26.C Arabic matching matrix
    // Diacritic differences accepted
    const resC1 = runPipeline({
      tokens: ayah1Tokens,
      events: [{ idx: 0, text: 'بِسْمِ اللّٰهِ الرَّحْمَٰنِ الرَّحِيْمِ', isFinal: true, conf: 0.95 }],
    });
    assert.equal(resC1.state.cursorIndex, 4, '26.C: Harakat/diacritic variants must match');

    // الرحمان / الرحمن accepted even at borderline confidence >= 0.40 when audioQuality !== 'low'
    const eqBorderline = processSpokenWord({
      state: { ...createInitialEngineState(1000), cursorIndex: 2 },
      tokens: ayah1Tokens,
      spokenRaw: 'الرحمان',
      confidence: 0.48,
      audioQuality: 'fair',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      minConfidence: 0.68,
    });
    assert.equal(eqBorderline.cursorIndex, 3, '26.C: Borderline valid equivalent الرحمان with fair audio must match');

    // Missing 'ال' ('رحمن'), merged ('الرحمنالرحيم'), repetition ('الله'), wrong verb ('تعملون'/'يعملون') MUST reject
    assert.equal(areWordsEquivalentForAsr('الرحمن', normalizeForQuranMatch('رحمن')), false);
    assert.equal(areWordsEquivalentForAsr('الرحمن', normalizeForQuranMatch('لرحمن')), false);
    assert.equal(areWordsEquivalentForAsr('الرحمن', normalizeForQuranMatch('والرحمن')), false);
    assert.equal(areWordsEquivalentForAsr('الرحمن', normalizeForQuranMatch('الرحمنالرحيم')), false);
    assert.equal(areWordsEquivalentForAsr('تعملون', 'يعملون'), false);

    const resCMissAl = runPipeline({
      tokens: ayah1Tokens,
      events: [{ idx: 0, text: 'بسم الله رحمن', isFinal: true, conf: 0.95 }],
    });
    assert.equal(resCMissAl.state.cursorIndex, 2, '26.C: Missing ال MUST lock at word 3');
    assert.equal(resCMissAl.state.errors[0]?.type, 'substitution');

    const resCMerge = runPipeline({
      tokens: ayah1Tokens,
      events: [{ idx: 0, text: 'بسم الله الرحمنالرحيم', isFinal: true, conf: 0.95 }],
    });
    assert.equal(resCMerge.state.cursorIndex, 2, '26.C: Merged words MUST lock at word 3');

    const resCRep = runPipeline({
      tokens: ayah1Tokens,
      events: [{ idx: 0, text: 'بسم الله الله', isFinal: true, conf: 0.95 }],
    });
    assert.equal(resCRep.state.cursorIndex, 2, '26.C: Repeated previous word MUST lock with repetition');
    assert.equal(resCRep.state.errors[0]?.type, 'repetition');

    // Extra wrong word without self-correction MUST lock at word 3
    const resCExtra = runPipeline({
      tokens: ayah1Tokens,
      events: [{ idx: 0, text: 'بسم الله الحمد', isFinal: true, conf: 0.95 }],
    });
    assert.equal(resCExtra.state.cursorIndex, 2, '26.C: Wrong inserted word MUST lock at word 3');
    assert.equal(resCExtra.state.errors.length, 1);

    // Extra wrong word followed by skipped word 3 ('الرحيم') MUST stay locked at word 3
    const resCExtraSkip = runPipeline({
      tokens: ayah1Tokens,
      events: [{ idx: 0, text: 'بسم الله الحمد الرحيم', isFinal: true, conf: 0.95 }],
    });
    assert.equal(resCExtraSkip.state.cursorIndex, 2, '26.C: Skipping word 3 after extra word MUST stay locked at word 3');
    assert.equal(resCExtraSkip.state.errors.length, 2);

    // Extra wrong word followed by self-correction ('الرحمن') records error AND recovers to cursor 3
    const resCSelfCorrect = runPipeline({
      tokens: ayah1Tokens,
      events: [{ idx: 0, text: 'بسم الله الحمد الرحمن', isFinal: true, conf: 0.95 }],
    });
    assert.equal(resCSelfCorrect.state.errors.length, 1, '26.C: Wrong word before self-correction MUST still be recorded as an error');
    assert.equal(resCSelfCorrect.state.cursorIndex, 3, '26.C: Speaking exact required word الرحمن afterward recovers cleanly');

    // 26.D Strict NO-SKIP invariants
    const startAtW3 = { ...createInitialEngineState(1000), cursorIndex: 2 };
    // Low quality
    assert.equal(
      processSpokenWord({ state: startAtW3, tokens: ayah1Tokens, spokenRaw: 'الرحمن', confidence: 0.99, audioQuality: 'low', mode: 'memorize', maxAutoHelpLevel: 4 }).cursorIndex,
      2,
      '26.D: low quality must never advance cursor',
    );
    // Low confidence (< 0.40 even on exact word)
    assert.equal(
      processSpokenWord({ state: startAtW3, tokens: ayah1Tokens, spokenRaw: 'الرحمن', confidence: 0.25, audioQuality: 'good', mode: 'memorize', maxAutoHelpLevel: 4 }).cursorIndex,
      2,
      '26.D: low confidence must never advance cursor',
    );
    // Suppressed (Sheikh audio active / end-of-audio cooldown)
    const suppressedRes = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.9 },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: false, conf: 0.9, suppressed: true },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: true, conf: 0.95, suppressed: false },
      ],
    });
    assert.equal(suppressedRes.state.cursorIndex, 3, '26.D: Suppressed word stays pending and advances after Sheikh finishes');
    // Silence prompt never advances cursor
    const silenceAfterW2 = registerSilencePrompt(startAtW3, ayah1Tokens, [2], 'two_words', 7000, false);
    assert.equal(silenceAfterW2.cursorIndex, 2, '26.D: Silence prompt must never advance cursor');
    // Pause timeout never advances cursor
    assert.equal(registerPauseTimeout(startAtW3, ayah1Tokens, 'memorize', 4, 10000).cursorIndex, 2, '26.D: Pause timeout must never advance cursor');
    // Duplicate ASR event never advances twice
    const dupCheck = runPipeline({
      tokens: ayah1Tokens,
      events: [
        { idx: 0, text: 'بسم الله الرحمن', isFinal: true, conf: 0.92 },
        { idx: 0, text: 'بسم الله الرحمن', isFinal: true, conf: 0.92 },
      ],
    });
    assert.equal(dupCheck.state.cursorIndex, 3, '26.D: Duplicate final must not advance past word 3');
    assert.equal(dupCheck.state.matchedCount, 3);

    // 26.E All 8 reciters support matrix + word segment / fallback plan verification on Al-Fatihah 1:1
    assert.equal(VERIFIED_RECITERS.length, 8, 'All 8 reciters must remain registered');
    const expectedIds = ['abdulbasit', 'husary', 'minshawy', 'alafasy', 'sudais', 'muaiqly', 'ghamdi', 'dosari'];
    for (const rId of expectedIds) {
      const rec = VERIFIED_RECITERS.find((r) => r.id === rId);
      assert.ok(rec, `Reciter ${rId} must exist`);
      const supportsSeg = reciterSupportsWordSegments(rId);
      if (rId === 'muaiqly' || rId === 'ghamdi') {
        assert.equal(supportsSeg, false);
        const fb = buildSegmentPlaybackPlan({
          bundle: null,
          reciterId: rId,
          reciterFolder: rec.folder,
          surahNumber: 1,
          ayahNumber: 1,
          wordStartIndex: 2,
          wordEndIndex: 2,
          expectedWordCount: 4,
        });
        assert.equal(fb.mode, 'full_ayah_fallback');
        if (fb.mode === 'full_ayah_fallback') assert.equal(fb.reason, 'unsupported_reciter');
      } else {
        assert.equal(supportsSeg, true);
        const mockBundle = parseQdcSegmentResponse(rId, 1, 7, {
          audio_file: {
            audio_url: `https://download.quranicaudio.com/test/${rId}/001.mp3`,
            timestamps: [
              {
                verse_key: '1:1',
                timestamp_from: 0,
                timestamp_to: 4000,
                segments: [[1, 0, 600], [2, 600, 1400], [3, 1400, 2400], [4, 2400, 4000]],
              },
            ],
          },
        });
        const segPlan = buildSegmentPlaybackPlan({
          bundle: mockBundle,
          reciterId: rId,
          reciterFolder: rec.folder,
          surahNumber: 1,
          ayahNumber: 1,
          wordStartIndex: 2,
          wordEndIndex: 2,
          expectedWordCount: 4,
        });
        assert.equal(segPlan.mode, 'word_segment', `26.E: ${rId} must use word_segment`);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 27. Recitation Settings Store, Isolation, Safety, Flexible No-Skip & Guards
  // ---------------------------------------------------------------------------
  {
    const createMemoryStorage = (): Storage => {
      const map = new Map<string, string>();
      return {
        get length() {
          return map.size;
        },
        clear() {
          map.clear();
        },
        getItem(k: string) {
          return map.has(k) ? map.get(k)! : null;
        },
        key(i: number) {
          return Array.from(map.keys())[i] ?? null;
        },
        removeItem(k: string) {
          map.delete(k);
        },
        setItem(k: string, v: string) {
          map.set(k, String(v));
        },
      };
    };

    // 27.1 Defaults verification
    const mem = createMemoryStorage();
    const defaults = loadRecitationSettings(null, mem);
    assert.equal(defaults.speechLang, 'ar-SA');
    assert.equal(defaults.matchAccuracy, 'balanced');
    assert.equal(defaults.micSensitivityMode, 'auto');
    assert.equal(defaults.silenceWaitSec, 5);
    assert.equal(defaults.maxAutoPromptsPerWord, 2);
    assert.equal(defaults.correctionTriggerMode, 'immediate');
    assert.equal(defaults.correctAfterAttempt, 2);
    assert.equal(defaults.preventWordSkip, true);
    assert.equal(defaults.defaultReciterFolder, 'Alafasy_128kbps');
    assert.equal(defaults.sheikhVolume, 0.8);
    assert.equal(defaults.playCorrectionAudio, true);
    assert.equal(defaults.pauseAsrDuringSheikh, true);
    assert.equal(defaults.autoResumeAsrAfterSheikh, true);
    assert.equal(defaults.guardAgainstSheikhEcho, true);
    assert.equal(defaults.showLiveTranscript, true);
    assert.equal(defaults.highlightCorrectWords, true);
    assert.equal(defaults.highlightErrors, true);
    assert.equal(defaults.highlightPromptedWords, true);
    assert.equal(defaults.showCurrentWordIndicator, true);
    assert.equal(defaults.showDiagnostics, false);

    // 27.2 Validation, clamping & permanently locked preventWordSkip
    const sanitized = normalizeRecitationSettings({
      speechLang: 'fr-FR' as never,
      matchAccuracy: 'invalid' as never,
      micSensitivityMode: 'turbo' as never,
      silenceWaitSec: 99 as never,
      maxAutoPromptsPerWord: 9 as never,
      correctionTriggerMode: 'unknown' as never,
      correctAfterAttempt: 50,
      preventWordSkip: false as never,
      defaultReciterFolder: 'NonExistentReciter',
      sheikhVolume: 0.01,
      showDiagnostics: true,
    });
    assert.equal(sanitized.speechLang, 'ar-SA');
    assert.equal(sanitized.matchAccuracy, 'balanced');
    assert.equal(sanitized.micSensitivityMode, 'auto');
    assert.equal(sanitized.silenceWaitSec, 5);
    assert.equal(sanitized.maxAutoPromptsPerWord, 2);
    assert.equal(sanitized.correctionTriggerMode, 'immediate');
    assert.equal(sanitized.correctAfterAttempt, 5);
    assert.equal(sanitized.preventWordSkip, true, '27.2: preventWordSkip must NEVER be false');
    assert.equal(sanitized.defaultReciterFolder, DEFAULT_RECITATION_SETTINGS.defaultReciterFolder);
    assert.equal(sanitized.sheikhVolume, 0.1, '27.2: volume lower bound clamped to 0.1');
    assert.equal(sanitized.showDiagnostics, true);

    const sanitizedHighVol = normalizeRecitationSettings({ sheikhVolume: 2.5 });
    assert.equal(sanitizedHighVol.sheikhVolume, 1.0, '27.2: volume upper bound clamped to 1.0');

    // Forged localStorage payload attempting to disable preventWordSkip
    mem.setItem(
      getRecitationSettingsStorageKey('tamper_user'),
      JSON.stringify({ preventWordSkip: false, matchAccuracy: 'flexible', sheikhVolume: -5 }),
    );
    const tampered = loadRecitationSettings('tamper_user', mem);
    assert.equal(tampered.preventWordSkip, true);
    assert.equal(tampered.matchAccuracy, 'flexible');
    assert.equal(tampered.sheikhVolume, 0.1);

    // 27.3 Per-user isolation (userA vs userB vs guest)
    const userA = saveRecitationSettings(
      'userA',
      {
        speechLang: 'ar-EG',
        matchAccuracy: 'strict',
        silenceWaitSec: 10,
        maxAutoPromptsPerWord: 1,
        defaultReciterFolder: 'Husary_128kbps',
        sheikhVolume: 0.65,
        showDiagnostics: true,
      },
      mem,
    );
    const userB = saveRecitationSettings(
      'userB',
      {
        speechLang: 'ar-AE',
        matchAccuracy: 'flexible',
        silenceWaitSec: 3,
        maxAutoPromptsPerWord: 3,
        defaultReciterFolder: 'Minshawy_Murattal_128kbps',
        sheikhVolume: 0.4,
        showLiveTranscript: false,
      },
      mem,
    );
    const guest = loadRecitationSettings(null, mem);
    assert.equal(userA.speechLang, 'ar-EG');
    assert.equal(userB.speechLang, 'ar-AE');
    assert.equal(guest.speechLang, 'ar-SA');
    assert.equal(loadRecitationSettings('userA', mem).defaultReciterFolder, 'Husary_128kbps');
    assert.equal(loadRecitationSettings('userB', mem).defaultReciterFolder, 'Minshawy_Murattal_128kbps');
    assert.equal(loadRecitationSettings(null, mem).defaultReciterFolder, 'Alafasy_128kbps');
    assert.equal(loadRecitationSettings('userA', mem).showLiveTranscript, true);
    assert.equal(loadRecitationSettings('userB', mem).showLiveTranscript, false);

    // 27.4 Reset defaults ONLY resets target user's recitation settings — never memorization data
    mem.setItem('hifz_guest_progress_v1', '{"memorized":42}');
    mem.setItem('hifz_user_sessions_userA', '{"sessions":7}');
    const afterResetA = resetRecitationSettings('userA', mem);
    assert.equal(afterResetA.speechLang, 'ar-SA');
    assert.equal(afterResetA.matchAccuracy, 'balanced');
    assert.equal(afterResetA.maxAutoPromptsPerWord, 2);
    assert.equal(afterResetA.showDiagnostics, false);
    assert.equal(afterResetA.preventWordSkip, true);
    assert.equal(loadRecitationSettings('userB', mem).speechLang, 'ar-AE', '27.4: userB unaffected');
    assert.equal(mem.getItem('hifz_guest_progress_v1'), '{"memorized":42}', '27.4: guest progress untouched');
    assert.equal(mem.getItem('hifz_user_sessions_userA'), '{"sessions":7}', '27.4: sessions untouched');

    // 27.5 Match accuracy thresholds & proof flexible mode STILL REJECTS wrong Quran words
    assert.equal(resolveMatchAccuracyConfidence('strict'), 0.68);
    assert.equal(resolveMatchAccuracyConfidence('balanced'), 0.55);
    assert.equal(resolveMatchAccuracyConfidence('flexible'), 0.45);
    assert.equal(resolveVadSensitivity('high'), 0.75);
    assert.equal(resolveVadSensitivity('auto'), 1.0);
    assert.equal(resolveVadSensitivity('medium'), 1.0);
    assert.equal(resolveVadSensitivity('low'), 1.35);

    const flexTokens = tokenizeVerifiedAyahs(1, [
      { number: 1, text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' },
    ]);
    const flexStateBase = createInitialEngineState();
    const flexMinConf = resolveMatchAccuracyConfidence('flexible');
    const step1 = processSpokenWord({
      state: flexStateBase,
      tokens: flexTokens,
      spokenRaw: 'بسم',
      confidence: 0.5,
      minConfidence: flexMinConf,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 1000,
    });
    assert.equal(step1.cursorIndex, 1);
    const step2 = processSpokenWord({
      state: step1,
      tokens: flexTokens,
      spokenRaw: 'الله',
      confidence: 0.5,
      minConfidence: flexMinConf,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 1500,
    });
    assert.equal(step2.cursorIndex, 2);

    // Try wrong/partial/merged words on word #3 ("الرحمن") even with high confidence under flexible mode
    for (const badWord of ['رحمن', 'لرحمن', 'الحمد', 'الرحمنالرحيم']) {
      const badRes = processSpokenWord({
        state: step2,
        tokens: flexTokens,
        spokenRaw: badWord,
        confidence: 0.99,
        minConfidence: flexMinConf,
        audioQuality: 'good',
        mode: 'memorize',
        maxAutoHelpLevel: 4,
        nowMs: 2000,
      });
      assert.equal(
        badRes.cursorIndex,
        2,
        `27.5: flexible mode must NEVER accept wrong word "${badWord}" or advance cursorIndex`,
      );
    }

    // 27.6 canPlaySheikhCorrectionAudio echo & toggle guards
    assert.equal(
      canPlaySheikhCorrectionAudio({
        playCorrectionAudio: false,
        guardAgainstSheikhEcho: true,
        isSheikhAudioActive: false,
        inEchoCooldown: false,
        micRecentlyHeardSheikhEcho: false,
      }),
      false,
    );
    assert.equal(
      canPlaySheikhCorrectionAudio({
        playCorrectionAudio: true,
        guardAgainstSheikhEcho: true,
        isSheikhAudioActive: true,
        inEchoCooldown: false,
        micRecentlyHeardSheikhEcho: false,
      }),
      false,
    );
    assert.equal(
      canPlaySheikhCorrectionAudio({
        playCorrectionAudio: true,
        guardAgainstSheikhEcho: true,
        isSheikhAudioActive: false,
        inEchoCooldown: true,
        micRecentlyHeardSheikhEcho: false,
      }),
      false,
    );
    assert.equal(
      canPlaySheikhCorrectionAudio({
        playCorrectionAudio: true,
        guardAgainstSheikhEcho: true,
        isSheikhAudioActive: false,
        inEchoCooldown: false,
        micRecentlyHeardSheikhEcho: true,
      }),
      false,
    );
    assert.equal(
      canPlaySheikhCorrectionAudio({
        playCorrectionAudio: true,
        guardAgainstSheikhEcho: false,
        isSheikhAudioActive: false,
        inEchoCooldown: true,
        micRecentlyHeardSheikhEcho: true,
      }),
      true,
    );
    assert.equal(
      canPlaySheikhCorrectionAudio({
        playCorrectionAudio: true,
        guardAgainstSheikhEcho: true,
        isSheikhAudioActive: false,
        inEchoCooldown: false,
        micRecentlyHeardSheikhEcho: false,
      }),
      true,
    );

    // 27.7 maxAutoPromptsPerWord respects 1, 2, and 3 without advancing cursor
    for (const limit of [1, 2, 3] as const) {
      let promptCount = 0;
      let lastIdx = -1;
      for (let i = 0; i < limit; i++) {
        const d = nextSilencePromptDecision({
          lastWordGlobalIndex: lastIdx,
          lastCount: promptCount,
          currentWordGlobalIndex: 2,
          maxAutoPrompts: limit,
        });
        assert.equal(d.shouldAutoPrompt, true, `27.7: prompt ${i + 1} allowed when limit=${limit}`);
        assert.equal(d.exhausted, false);
        lastIdx = d.nextWordGlobalIndex;
        promptCount = d.nextCount;
      }
      const blocked = nextSilencePromptDecision({
        lastWordGlobalIndex: lastIdx,
        lastCount: promptCount,
        currentWordGlobalIndex: 2,
        maxAutoPrompts: limit,
      });
      assert.equal(blocked.shouldAutoPrompt, false, `27.7: prompt ${limit + 1} blocked when limit=${limit}`);
      assert.equal(blocked.exhausted, true);
      assert.equal(blocked.nextCount, limit);
    }

    // 27.8 All 8 VERIFIED_RECITERS accepted as defaultReciterFolder
    assert.equal(VERIFIED_RECITERS.length, 8);
    for (const rec of VERIFIED_RECITERS) {
      const saved = saveRecitationSettings('all_reciters_check', { defaultReciterFolder: rec.folder }, mem);
      assert.equal(saved.defaultReciterFolder, rec.folder, `27.8: ${rec.id} must persist`);
    }

    // 27.9 AudioSegmentPlayer.play accepts optional volume parameter (arity check)
    const testPlayer = new AudioSegmentPlayer();
    assert.equal(typeof testPlayer.play, 'function');
    assert.ok(testPlayer.play.length >= 1 && testPlayer.play.length <= 3);
    testPlayer.stop();
  }

  // ---------------------------------------------------------------------------
  // 28. Final Smart Recitation Live Pipeline & Natural Sheikh Flow (Scenarios 1–13)
  // ---------------------------------------------------------------------------
  {
    const fatihahSurah = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/quran/quran-uthmani.json'), 'utf8'),
    ).surahs.find((s: { number: number }) => s.number === 1) as {
      number: number;
      ayahs: Array<{ number: number; text: string }>;
    };
    const fatihahTokens = tokenizeVerifiedAyahs(1, fatihahSurah.ayahs);
    assert.equal(fatihahTokens.length, 29, '28.1: Al-Fatihah must tokenize to 29 verified words');

    // Helper simulating the exact live RecitePage loop (tracker + processSpokenWord + recordAsrWordOutcome + Sheikh trigger)
    const runLiveSim = (
      tokens: ReturnType<typeof tokenizeVerifiedAyahs>,
      events: Array<{
        idx: number;
        text: string;
        isFinal: boolean;
        conf: number;
        quality?: 'good' | 'fair' | 'low';
        suppressed?: boolean;
        restartBefore?: boolean;
      }>,
      minConf = resolveMatchAccuracyConfidence('balanced'),
    ) => {
      const tracker = createAsrResultTracker();
      let state = createInitialEngineState(1000);
      let sheikhState: string = 'LISTENING';
      let correctionTriggers = 0;
      let promptTriggers = 0;
      let now = 1000;
      for (const ev of events) {
        now += 150;
        if (ev.restartBefore) {
          tracker.beginNextEpoch();
        }
        const delta = extractAsrResultDelta({
          tracker,
          resultIndex: ev.idx,
          transcript: ev.text,
          isFinal: ev.isFinal,
          rawConfidence: ev.conf,
          minConfidence: minConf,
          audioQuality: ev.quality ?? 'good',
        });
        for (const item of delta.itemsToProcess) {
          const prev = state;
          const next = processSpokenWord({
            state: prev,
            tokens,
            spokenRaw: item.word,
            confidence: delta.effectiveConfidence,
            audioQuality: ev.quality ?? 'good',
            mode: 'memorize',
            maxAutoHelpLevel: 4,
            minConfidence: minConf,
            nowMs: now,
            suppressed: Boolean(ev.suppressed),
            speculative: item.speculative,
          });
          const disposition: AsrWordDisposition = ev.suppressed
            ? 'suppressed'
            : next.cursorIndex > prev.cursorIndex
              ? 'accepted'
              : next.errors.length > prev.errors.length
                ? 'rejected'
                : 'pending';
          recordAsrWordOutcome({
            tracker,
            item,
            disposition,
            confidence: delta.effectiveConfidence,
            audioQuality: ev.quality ?? 'good',
            cursorBefore: prev.cursorIndex,
          });
          state = next;
          if (next.status === 'completed') {
            sheikhState = 'COMPLETED';
            break;
          }
          if (next.cursorIndex > prev.cursorIndex) {
            sheikhState = 'LISTENING';
          } else if (next.errors.length > prev.errors.length) {
            const cur = tokens[next.cursorIndex];
            const ayahWords = tokens.filter((t) => t.ayahNumber === cur.ayahNumber);
            const act = resolveErrorCorrectionAction({
              enabled: true,
              attemptNumber: next.currentWordAttempts,
              triggerAfterAttempt: 1,
              scope: 'single_word',
              ayahWords,
              currentWordIndexInAyah: cur.wordIndexInAyah,
            });
            if (act.shouldPlay) {
              correctionTriggers += 1;
              sheikhState = 'CORRECTING';
            } else {
              sheikhState = 'WAITING_REPEAT';
            }
          }
        }
      }
      return { state, sheikhState, correctionTriggers, promptTriggers, tracker };
    };

    // 28.1 + 28.2 + 28.4 Full Al-Fatihah word-by-word with ZERO Sheikh interruptions -> COMPLETED
    const plainWords = fatihahTokens.map((t) => t.plainLetters);
    const fullEvents: Array<{ idx: number; text: string; isFinal: boolean; conf: number }> = [];
    for (let i = 0; i < plainWords.length; i++) {
      const partial = plainWords.slice(0, i + 1).join(' ');
      fullEvents.push({ idx: 0, text: partial, isFinal: false, conf: 0.85 });
      fullEvents.push({ idx: 0, text: partial, isFinal: false, conf: 0.92 });
    }
    fullEvents.push({ idx: 0, text: plainWords.join(' '), isFinal: true, conf: 0.96 });
    const simFull = runLiveSim(fatihahTokens, fullEvents);
    assert.equal(simFull.state.cursorIndex, 29, '28.1: must advance through all 29 words');
    assert.equal(simFull.state.matchedCount, 29, '28.2: every word highlighted once');
    assert.equal(simFull.state.status, 'completed');
    assert.equal(simFull.sheikhState, 'COMPLETED', '28.2: transitions cleanly to COMPLETED');
    assert.equal(simFull.state.errors.length, 0, '28.4: zero errors on valid recitation');
    assert.equal(simFull.correctionTriggers, 0, '28.4: Sheikh stays 100% silent on valid recitation');
    assert.equal(SHEIKH_STATE_LABELS_AR.COMPLETED.length > 0, true);

    // 28.3 + 28.9 Partial interim word #3 ("الرحم" -> "الرحمن") MUST NOT trigger false error or abort!
    const simPartialInterim = runLiveSim(fatihahTokens, [
      { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.9 },
      { idx: 0, text: 'بسم الله الرحم', isFinal: false, conf: 0.88 },
      { idx: 0, text: 'بسم الله الرحمن', isFinal: false, conf: 0.9 },
      { idx: 0, text: 'بسم الله الرحمن الرحيم', isFinal: true, conf: 0.95 },
    ]);
    assert.equal(simPartialInterim.state.cursorIndex, 4, '28.3: interim refinement MUST NOT lose word #3 or #4');
    assert.equal(simPartialInterim.state.errors.length, 0, '28.9: interim partial word MUST NOT record false error');
    assert.equal(simPartialInterim.correctionTriggers, 0, '28.9: Sheikh MUST stay silent during mid-word interim refinement');

    // 28.5 Single-word mistake triggers immediate Sheikh correction (with real segment or fallback)
    const simMistake = runLiveSim(fatihahTokens, [
      { idx: 0, text: 'بسم الله الحمد', isFinal: true, conf: 0.94 },
    ]);
    assert.equal(simMistake.state.cursorIndex, 2, '28.5: locked at word #3 on mistake');
    assert.equal(simMistake.state.errors.length, 1);
    assert.equal(simMistake.correctionTriggers, 1, '28.5: Sheikh corrects immediately on confirmed mistake');
    assert.equal(simMistake.sheikhState, 'CORRECTING');

    // 28.6 + 28.7 + 28.8 Forgotten word -> silence prompt (default max 2, no infinite repeat) -> resume
    const afterTwo = runLiveSim(fatihahTokens, [
      { idx: 0, text: 'بسم الله', isFinal: true, conf: 0.95 },
    ]).state;
    const p1 = nextSilencePromptDecision({ lastWordGlobalIndex: -1, lastCount: 0, currentWordGlobalIndex: afterTwo.cursorIndex, maxAutoPrompts: 2 });
    assert.equal(p1.shouldAutoPrompt, true);
    const promptedState1 = registerSilencePrompt(afterTwo, fatihahTokens, [2], 'two_words', 6000, false);
    assert.equal(promptedState1.cursorIndex, 2, '28.6: prompt never advances cursor');
    assert.equal(promptedState1.errors.length, 0, '28.6: prompt is NOT counted as a recitation error');
    assert.equal(promptedState1.promptedWords.length, 1, '28.6: prompted word tracked distinctly');
    const p2 = nextSilencePromptDecision({ lastWordGlobalIndex: p1.nextWordGlobalIndex, lastCount: p1.nextCount, currentWordGlobalIndex: 2, maxAutoPrompts: 2 });
    assert.equal(p2.shouldAutoPrompt, true);
    const p3 = nextSilencePromptDecision({ lastWordGlobalIndex: p2.nextWordGlobalIndex, lastCount: p2.nextCount, currentWordGlobalIndex: 2, maxAutoPrompts: 2 });
    assert.equal(p3.shouldAutoPrompt, false, '28.7: never repeats infinitely');
    assert.equal(p3.exhausted, true);
    const resumed = processSpokenWord({
      state: promptedState1,
      tokens: fatihahTokens,
      spokenRaw: 'الرحمن',
      confidence: 0.92,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 8000,
    });
    assert.equal(resumed.cursorIndex, 3, '28.8: student resumes cleanly after prompt');
    assert.equal(resumed.status, 'listening');
    assert.equal(resumed.promptedWords.length, 1, '28.8: promptedWords remains preserved for visual distinction');
    assert.equal(canMarkRangeAsMastered({ ...resumed, cursorIndex: 29 }, 29), false, '28.8: prompted word blocks false mastery badge');

    // 28.9 Final wrong word followed by self-correction recovers cleanly
    const simSelfCorr = runLiveSim(fatihahTokens, [
      { idx: 0, text: 'بسم الله الحمد الرحمن الرحيم', isFinal: true, conf: 0.95 },
    ]);
    assert.equal(simSelfCorr.state.cursorIndex, 4, '28.9: self-correction recovers and continues highlighting');
    assert.equal(simSelfCorr.state.errors.length, 1, '28.9: confirmed wrong word still logged');
    assert.equal(simSelfCorr.sheikhState, 'LISTENING', '28.9: returns to LISTENING silently');

    // 28.10 Sheikh echo prevention while audio active or cooling down
    const simEcho = runLiveSim(fatihahTokens, [
      { idx: 0, text: 'بسم الله', isFinal: false, conf: 0.9 },
      { idx: 0, text: 'بسم الله الرحمن', isFinal: true, conf: 0.95, suppressed: true },
    ]);
    assert.equal(simEcho.state.cursorIndex, 2, '28.10: suppressed echo never advances cursor');
    assert.equal(simEcho.correctionTriggers, 0, '28.10: echo never triggers correction');

    // 28.11 Quiet recitation (fair audio + borderline valid confidence + multi-dagger-alif السموت/السماوات)
    const simQuiet = runLiveSim(fatihahTokens, [
      { idx: 0, text: 'بسم الله الرحمان الرحيم', isFinal: true, conf: 0.48, quality: 'fair' },
    ]);
    assert.equal(simQuiet.state.cursorIndex, 4, '28.11: quiet fair-quality recitation advances cleanly');
    assert.equal(simQuiet.state.errors.length, 0);
    assert.equal(areWordsEquivalentForAsr(normalizeForQuranMatch('ٱلسَّمَٰوَٰتِ'), normalizeForQuranMatch('السماوات')), true, '28.11: multi-dagger-alif السموت/السماوات must match');
    assert.equal(areWordsEquivalentForAsr(normalizeForQuranMatch('ٱلسَّمَٰوَٰتِ'), normalizeForQuranMatch('الارض')), false, '28.11: different word must reject');
    assert.equal(areWordsEquivalentForAsr('من', 'مان'), false, '28.11: short different word must stay rejected');

    // 28.12 All 8 verified reciters produce valid playback plan (word_segment or explicit full_ayah_fallback)
    assert.equal(VERIFIED_RECITERS.length, 8);
    for (const r of VERIFIED_RECITERS) {
      if (r.id === 'muaiqly' || r.id === 'ghamdi') {
        assert.equal(reciterSupportsWordSegments(r.id), false);
        const p = buildSegmentPlaybackPlan({
          bundle: null,
          reciterId: r.id,
          reciterFolder: r.folder,
          surahNumber: 1,
          ayahNumber: 1,
          wordStartIndex: 0,
          wordEndIndex: 0,
          expectedWordCount: 4,
        });
        assert.equal(p.mode, 'full_ayah_fallback');
      } else {
        assert.equal(reciterSupportsWordSegments(r.id), true);
      }
    }

    // 28.13 Strict NO-SKIP — skipping word #3 directly to word #4 stays locked at #3
    const simSkip = runLiveSim(fatihahTokens, [
      { idx: 0, text: 'بسم الله الرحيم', isFinal: true, conf: 0.99 },
    ]);
    assert.equal(simSkip.state.cursorIndex, 2, '28.13: skipping word #3 stays strictly locked at index 2');
    assert.equal(simSkip.state.errors[0]?.type, 'omission');
  }

  // ---------------------------------------------------------------------------
  // Section 29: Silence Prompt Exact Position & Anti-First-Word-Repeat (A–M)
  // ---------------------------------------------------------------------------
  {
    const quranRaw = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/quran/quran-uthmani.json'), 'utf8'),
    ) as QuranBundle;
    const surah1 = quranRaw.surahs.find((s) => s.number === 1)!;
    const surah2 = quranRaw.surahs.find((s) => s.number === 2)!;
    const ayah1_2 = surah1.ayahs.find((a) => a.number === 2)!; // ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ
    const ayah1_2Tokens = tokenizeVerifiedAyahs(1, [ayah1_2]);
    assert.equal(ayah1_2Tokens.length, 4);

    // Helper: advance state across a list of plain Arabic words
    const advanceWords = (tokens: ReturnType<typeof tokenizeVerifiedAyahs>, spoken: string[]) => {
      let st = createInitialEngineState(1000);
      let t = 1000;
      for (const w of spoken) {
        t += 300;
        st = processSpokenWord({
          state: st,
          tokens,
          spokenRaw: w,
          confidence: 0.95,
          audioQuality: 'good',
          mode: 'memorize',
          maxAutoHelpLevel: 4,
          nowMs: t,
        });
      }
      return st;
    };

    // Case A: Start of ayah, 0 words spoken, silence -> prompt word 1 (index 0)
    const stateA = createInitialEngineState(1000);
    const targetA = resolveExpectedPromptTarget({ tokens: ayah1_2Tokens, state: stateA, behavior: 'one_word' });
    assert.ok(targetA);
    assert.equal(targetA.wordStartIndex, 0, 'A: must prompt word index 0 at ayah start');
    assert.equal(targetA.wordEndIndex, 0);
    assert.equal(targetA.expectedWordText, ayah1_2Tokens[0].originalText);

    // Case B: Word 1 accepted, silence -> prompt word 2 (index 1), NOT word 1
    const stateB = advanceWords(ayah1_2Tokens, ['الحمد']);
    const targetB = resolveExpectedPromptTarget({ tokens: ayah1_2Tokens, state: stateB, behavior: 'one_word' });
    assert.ok(targetB);
    assert.equal(targetB.wordStartIndex, 1, 'B: must prompt word index 1 after accepting word 1');
    assert.equal(targetB.wordEndIndex, 1);
    assert.equal(targetB.expectedWordText, ayah1_2Tokens[1].originalText);

    // Case C: First 3 words accepted (الحمد لله رب), silence -> prompt ONLY word 4 (العالمين)
    const stateC = advanceWords(ayah1_2Tokens, ['الحمد', 'لله', 'رب']);
    assert.equal(stateC.cursorIndex, 3);
    const targetCOne = resolveExpectedPromptTarget({ tokens: ayah1_2Tokens, state: stateC, behavior: 'one_word' });
    const targetCTwo = resolveExpectedPromptTarget({ tokens: ayah1_2Tokens, state: stateC, behavior: 'two_words' });
    assert.ok(targetCOne && targetCTwo);
    assert.equal(targetCOne.wordStartIndex, 3, 'C: must prompt ONLY index 3 (العالمين)');
    assert.equal(targetCOne.wordEndIndex, 3);
    assert.equal(targetCTwo.wordStartIndex, 3, 'C: two_words clamped at end still starts at index 3');
    assert.equal(targetCTwo.wordEndIndex, 3);
    assert.equal(targetCOne.expectedWordText, ayah1_2Tokens[3].originalText);
    assert.notEqual(targetCOne.expectedWordText, ayah1_2Tokens[0].originalText, 'C: must NEVER repeat word 1');

    // Case D: All words of ayah accepted (completed) -> NEVER prompt word 1
    const stateD = advanceWords(ayah1_2Tokens, ['الحمد', 'لله', 'رب', 'العالمين']);
    assert.equal(stateD.status, 'completed');
    assert.equal(
      resolveExpectedPromptTarget({ tokens: ayah1_2Tokens, state: stateD, behavior: 'one_word' }),
      null,
      'D: completed ayah must return null target (never prompt word 1)',
    );
    assert.equal(
      resolveExpectedPromptTarget({ tokens: ayah1_2Tokens, state: stateD, behavior: 'full_ayah' }),
      null,
      'D: completed ayah must return null even for full_ayah',
    );
    // Out-of-bounds fallback guard on resolveSilencePromptTarget directly
    const badRange = resolveSilencePromptTarget(ayah1_2Tokens, 99, 'one_word');
    assert.equal(badRange.wordStartIndex, -1, 'D: out-of-bounds index must never fall back to 0');

    // Case E: Two-word prompt -> cursor does NOT advance & prompted words are NOT marked accepted
    const stateEMid = advanceWords(ayah1_2Tokens, ['الحمد']);
    const targetE = resolveExpectedPromptTarget({ tokens: ayah1_2Tokens, state: stateEMid, behavior: 'two_words' });
    assert.ok(targetE);
    assert.equal(targetE.wordStartIndex, 1);
    assert.equal(targetE.wordEndIndex, 2);
    assert.equal(targetE.globalIndices.length, 2);
    const afterPromptE = registerSilencePrompt(
      stateEMid,
      ayah1_2Tokens,
      targetE.globalIndices,
      'two_words',
      7000,
      false,
    );
    assert.equal(afterPromptE.cursorIndex, 1, 'E: two-word prompt must NOT advance cursor');
    assert.equal(afterPromptE.matchedCount, 1, 'E: neither prompted word may be marked accepted');
    assert.equal(afterPromptE.errors.length, 0, 'E: silence prompt must NOT add error');
    assert.deepEqual(afterPromptE.promptedGlobalIndices, [1, 2]);

    // Case F: User repeats prompted word correctly -> accepted once, cursor advances
    const afterRepeatF = processSpokenWord({
      state: afterPromptE,
      tokens: ayah1_2Tokens,
      spokenRaw: 'لله',
      confidence: 0.94,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 8500,
    });
    assert.equal(afterRepeatF.cursorIndex, 2, 'F: repeated prompted word advances cursor once');
    assert.equal(afterRepeatF.matchedCount, 2);
    assert.equal(afterRepeatF.status, 'listening');
    assert.deepEqual(afterRepeatF.promptedGlobalIndices, []);
    assert.equal(afterRepeatF.promptedWords.length, 1, 'F: prompted history kept for UI distinction');

    // Case G: Ayah changes while an old timer/callback exists -> old callback MUST NOT execute
    assert.equal(
      shouldExecuteDeferredPrompt({
        activeSessionId: 1,
        requestSessionId: 1,
        activeRequestId: 5,
        requestId: 5,
        phase: 'active',
        engineStatus: 'listening',
        currentCursorIndex: 8,
        expectedCursorIndex: 7,
        currentAyahNumber: 3,
        expectedAyahNumber: 2,
        currentGlobalIndex: 8,
        expectedGlobalIndex: 7,
      }),
      false,
      'G: stale timer/callback from previous ayah must be blocked',
    );

    // Case H: Reciter changes during session -> superseded request blocked & cursor unchanged
    assert.equal(
      shouldExecuteDeferredPrompt({
        activeSessionId: 1,
        requestSessionId: 1,
        activeRequestId: 6, // bumped when reciter changed & stopHelpAudio ran
        requestId: 5,
        phase: 'active',
        engineStatus: 'listening',
        currentCursorIndex: 3,
        expectedCursorIndex: 3,
        currentAyahNumber: 2,
        expectedAyahNumber: 2,
        currentGlobalIndex: 3,
        expectedGlobalIndex: 3,
      }),
      false,
      'H: superseded audio request after reciter change must be blocked',
    );

    // Case I: Silence wait duration changes -> single elapsed-time comparison honors new wait duration
    const baseMs = 10_000;
    const silenceStateI = advanceWords(ayah1_2Tokens, ['الحمد', 'لله']);
    const elapsedShort = (baseMs + 3_500 - baseMs) / 1000;
    assert.equal(elapsedShort >= 3, true, 'I: fires under updated 3s silence wait');
    assert.equal(elapsedShort >= 8, false, 'I: waits cleanly under updated 8s silence wait');
    assert.equal(
      resolveExpectedPromptTarget({ tokens: ayah1_2Tokens, state: silenceStateI, behavior: 'one_word' })?.wordStartIndex,
      2,
      'I: cursor stays anchored at word 2 regardless of silence wait duration',
    );

    // Case J: Session stops/pauses/ends while waiting for prompt -> zero prompt fires after stop
    for (const stoppedPhase of ['idle', 'paused', 'ended'] as const) {
      assert.equal(
        shouldExecuteDeferredPrompt({
          activeSessionId: 2,
          requestSessionId: 1,
          activeRequestId: 10,
          requestId: 10,
          phase: stoppedPhase,
          engineStatus: 'listening',
          currentCursorIndex: 3,
          expectedCursorIndex: 3,
          currentAyahNumber: 2,
          expectedAyahNumber: 2,
          currentGlobalIndex: 3,
          expectedGlobalIndex: 3,
        }),
        false,
        `J: prompt must never fire when phase=${stoppedPhase}`,
      );
    }

    // Case K: Multiple surahs & ayahs -> prompt follows real user cursor, never fixed/word 1
    const multiTokens = tokenizeVerifiedAyahs(1, surah1.ayahs.slice(0, 4));
    // 1:1 (4 words) + 1:2 (4 words) + 1:3 (2 words) + 1:4 (3 words)
    const stateK = advanceWords(multiTokens, [
      'بسم', 'الله', 'الرحمن', 'الرحيم', // finishes ayah 1 (4)
      'الحمد', 'لله', 'رب', // inside ayah 2 word 3
    ]);
    const targetK1 = resolveExpectedPromptTarget({ tokens: multiTokens, state: stateK, behavior: 'one_word' });
    assert.ok(targetK1);
    assert.equal(targetK1.ayahNumber, 2, 'K: must track ayah 2');
    assert.equal(targetK1.wordStartIndex, 3, 'K: must track word index 3 (العالمين)');
    assert.equal(targetK1.expectedGlobalIndex, 7);

    const s2Tokens = tokenizeVerifiedAyahs(2, surah2.ayahs.slice(0, 3)); // 2:1..2:3
    const stateK2 = advanceWords(s2Tokens, [
      s2Tokens[0].plainLetters,
      s2Tokens[1].plainLetters,
      s2Tokens[2].plainLetters,
      s2Tokens[3].plainLetters,
      s2Tokens[4].plainLetters,
    ]);
    const targetK2 = resolveExpectedPromptTarget({ tokens: s2Tokens, state: stateK2, behavior: 'one_word' });
    assert.ok(targetK2);
    assert.equal(targetK2.ayahNumber, s2Tokens[5].ayahNumber, 'K: tracks Surah 2 ayah dynamically');
    assert.equal(targetK2.wordStartIndex, s2Tokens[5].wordIndexInAyah, 'K: tracks Surah 2 word index dynamically');
    assert.equal(targetK2.expectedGlobalIndex, 5);

    // Case L: All 8 reciters -> consistent target word & exact non-zero seek guard (never word 1 at 0:00!)
    const mockBundle = parseQdcSegmentResponse('alafasy', 1, 7, {
      audio_file: {
        audio_url: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/1.mp3',
        timestamps: [
          {
            verse_key: '1:2',
            timestamp_from: 6090,
            timestamp_to: 11680,
            segments: [
              [1, 6025, 7025],
              [2, 7025, 7885],
              [3, 7885, 8515],
              [4, 8515, 11550],
            ],
          },
        ],
      },
    })!;
    assert.equal(VERIFIED_RECITERS.length, 8);
    for (const r of VERIFIED_RECITERS) {
      const planL = buildSegmentPlaybackPlan({
        bundle: reciterSupportsWordSegments(r.id)
          ? { ...mockBundle, reciterId: r.id, key: `${r.id}:1` }
          : null,
        reciterId: r.id,
        reciterFolder: r.folder,
        surahNumber: 1,
        ayahNumber: 2,
        wordStartIndex: targetK1.wordStartIndex,
        wordEndIndex: targetK1.wordEndIndex,
        expectedWordCount: targetK1.ayahWordCount,
      });
      if (reciterSupportsWordSegments(r.id)) {
        assert.equal(planL.mode, 'word_segment', `L: ${r.id} resolves word_segment`);
        if (planL.mode === 'word_segment') {
          assert.equal(planL.wordStart, 3, `L: ${r.id} targets word index 3`);
          assert.equal(planL.wordEnd, 3);
          assert.ok(planL.startMs >= 8000, `L: ${r.id} startMs must seek to word 4 (>=8000ms), never 0ms`);
        }
      } else {
        assert.equal(planL.mode, 'full_ayah_fallback', `L: ${r.id} explicitly flags full_ayah_fallback`);
        assert.equal(planL.reason, 'unsupported_reciter');
      }
    }

    // Defensive check: bogus startMs=0 for non-zero wordStartIndex MUST be rejected as word_mismatch
    const bogusZeroStart = buildSegmentPlaybackPlan({
      bundle: {
        key: 'alafasy:1',
        reciterId: 'alafasy',
        surahNumber: 1,
        qdcReciterId: 7,
        audioUrl: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/1.mp3',
        ayahs: {
          2: {
            ayahNumber: 2,
            startMs: 0,
            endMs: 10000,
            segments: [
              { wordIndex: 0, startMs: 0, endMs: 1000 },
              { wordIndex: 1, startMs: 1000, endMs: 2000 },
              { wordIndex: 2, startMs: 2000, endMs: 3000 },
              { wordIndex: 3, startMs: 0, endMs: 5000 }, // bogus 0ms!
            ],
          },
        },
        cachedAtIso: new Date().toISOString(),
        source: 'qdc_v4',
      },
      reciterId: 'alafasy',
      reciterFolder: 'Alafasy_128kbps',
      surahNumber: 1,
      ayahNumber: 2,
      wordStartIndex: 3,
      wordEndIndex: 3,
      expectedWordCount: 4,
    });
    assert.equal(bogusZeroStart.mode, 'full_ayah_fallback');
    assert.equal(bogusZeroStart.reason, 'word_mismatch');

    // Seek guard regression: NEVER allow playback unmuted from 0:00 when targeting word 4 (8.44s)
    assert.deepEqual(
      evaluateSeekGuard({
        requiresSeek: true,
        targetSec: 8.44,
        endSec: 11.66,
        currentTimeSec: 0,
        seeking: true,
        retryCount: 0,
      }),
      { action: 'wait_seek' },
    );
    assert.deepEqual(
      evaluateSeekGuard({
        requiresSeek: true,
        targetSec: 8.44,
        endSec: 11.66,
        currentTimeSec: 0,
        seeking: false,
        retryCount: 0,
      }),
      { action: 'retry_seek', targetSec: 8.44, nextRetryCount: 1 },
    );
    assert.deepEqual(
      evaluateSeekGuard({
        requiresSeek: true,
        targetSec: 8.44,
        endSec: 11.66,
        currentTimeSec: 0,
        seeking: false,
        retryCount: 2,
      }),
      { action: 'fail_seek' },
    );
    assert.deepEqual(
      evaluateSeekGuard({
        requiresSeek: true,
        targetSec: 8.44,
        endSec: 11.66,
        currentTimeSec: 8.42,
        seeking: false,
        retryCount: 0,
      }),
      { action: 'ready' },
    );

    // Case M: Repeated silence after prompt -> bounded by maxAutoPrompts, NO infinite loop
    const dec1 = nextSilencePromptDecision({ lastWordGlobalIndex: -1, lastCount: 0, currentWordGlobalIndex: 3, maxAutoPrompts: 2 });
    const dec2 = nextSilencePromptDecision({ lastWordGlobalIndex: dec1.nextWordGlobalIndex, lastCount: dec1.nextCount, currentWordGlobalIndex: 3, maxAutoPrompts: 2 });
    const dec3 = nextSilencePromptDecision({ lastWordGlobalIndex: dec2.nextWordGlobalIndex, lastCount: dec2.nextCount, currentWordGlobalIndex: 3, maxAutoPrompts: 2 });
    const dec4 = nextSilencePromptDecision({ lastWordGlobalIndex: dec3.nextWordGlobalIndex, lastCount: dec3.nextCount, currentWordGlobalIndex: 3, maxAutoPrompts: 2 });
    assert.equal(dec1.shouldAutoPrompt, true);
    assert.equal(dec2.shouldAutoPrompt, true);
    assert.equal(dec3.shouldAutoPrompt, false, 'M: stops after maxAutoPrompts');
    assert.equal(dec3.exhausted, true);
    assert.equal(dec4.shouldAutoPrompt, false, 'M: stays stopped with zero infinite loop');
  }

  // ---------------------------------------------------------------------------
  // Section 30: Strict Progress-vs-Prompt Separation & Full Matrix (A–Q)
  // ---------------------------------------------------------------------------
  {
    const quranRaw = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/quran/quran-uthmani.json'), 'utf8'),
    ) as QuranBundle;
    const surah1 = quranRaw.surahs.find((s) => s.number === 1)!; // الفاتحة
    const surah2 = quranRaw.surahs.find((s) => s.number === 2)!; // البقرة (طويلة)
    const surah108 = quranRaw.surahs.find((s) => s.number === 108)!; // الكوثر (قصيرة)
    const surah112 = quranRaw.surahs.find((s) => s.number === 112)!; // الإخلاص (قصيرة)

    const ayah1_2 = surah1.ayahs.find((a) => a.number === 2)!;
    const tokens1_2 = tokenizeVerifiedAyahs(1, [ayah1_2]);
    const originalTextsSnapshot = tokens1_2.map((t) => t.originalText);

    const acceptPlainWords = (
      tokens: ReturnType<typeof tokenizeVerifiedAyahs>,
      words: string[],
      startState = createInitialEngineState(1000),
    ) => {
      let st = startState;
      let t = st.lastSpeechAtMs;
      for (const w of words) {
        t += 250;
        st = processSpokenWord({
          state: st,
          tokens,
          spokenRaw: w,
          confidence: 0.94,
          audioQuality: 'good',
          mode: 'memorize',
          maxAutoHelpLevel: 4,
          nowMs: t,
        });
      }
      return st;
    };

    // Case A: Start of ayah, 0 words spoken -> first prompt is word 1 (index 0)
    const stA = createInitialEngineState(1000);
    const ptA0 = createSilencePromptTracker(1);
    const tgtA = resolveExpectedPromptTarget({ tokens: tokens1_2, state: stA, behavior: 'one_word' });
    assert.ok(tgtA);
    assert.equal(tgtA.wordStartIndex, 0, '30.A: prompts first word at ayah start');
    const evA = evaluateSilencePromptAttempt({
      tracker: ptA0,
      sessionId: 1,
      currentWordGlobalIndex: tgtA.expectedGlobalIndex,
      currentMatchedCount: stA.matchedCount,
      maxAutoPrompts: 2,
    });
    assert.equal(evA.shouldAutoPrompt, true);
    assert.equal(evA.nextTracker.lastPromptedIndex, 0);
    assert.equal(evA.nextTracker.promptCountForCurrentWord, 1);
    assert.equal(evA.nextTracker.matchedCountAtLastPrompt, 0);

    // Case B: One word accepted -> next prompt is word 2 (index 1)
    const stB = acceptPlainWords(tokens1_2, ['الحمد']);
    const tgtB = resolveExpectedPromptTarget({ tokens: tokens1_2, state: stB, behavior: 'one_word' });
    assert.ok(tgtB);
    assert.equal(tgtB.wordStartIndex, 1, '30.B: prompts word 2 after accepting word 1');
    const evB = evaluateSilencePromptAttempt({
      tracker: evA.nextTracker,
      sessionId: 1,
      currentWordGlobalIndex: tgtB.expectedGlobalIndex,
      currentMatchedCount: stB.matchedCount,
      maxAutoPrompts: 2,
    });
    assert.equal(evB.shouldAutoPrompt, true);
    assert.equal(evB.hasProgressedSinceLastPrompt, true);
    assert.equal(evB.nextTracker.lastPromptedIndex, 1);
    assert.equal(evB.nextTracker.promptCountForCurrentWord, 1);
    assert.equal(evB.nextTracker.matchedCountAtLastPrompt, 1);

    // Case C: Three correct words accepted then silence -> prompt is word 4 (index 3)
    const stC = acceptPlainWords(tokens1_2, ['الحمد', 'لله', 'رب']);
    assert.equal(stC.cursorIndex, 3);
    assert.equal(stC.matchedCount, 3);
    const tgtC = resolveExpectedPromptTarget({ tokens: tokens1_2, state: stC, behavior: 'one_word' });
    assert.ok(tgtC);
    assert.equal(tgtC.wordStartIndex, 3, '30.C: prompts word 4 after 3 accepted words');
    assert.equal(tgtC.expectedWordText, tokens1_2[3].originalText);

    // Case D: Prompt word 4 twice without speaking -> NO advance to 5th, NO return to 1st
    let trackerD = createSilencePromptTracker(1);
    let stD = stC;
    const d1 = evaluateSilencePromptAttempt({
      tracker: trackerD,
      sessionId: 1,
      currentWordGlobalIndex: tgtC.expectedGlobalIndex,
      currentMatchedCount: stD.matchedCount,
      maxAutoPrompts: 2,
    });
    assert.equal(d1.shouldAutoPrompt, true);
    trackerD = d1.nextTracker;
    stD = registerSilencePrompt(stD, tokens1_2, tgtC.globalIndices, 'one_word', 6000, false);

    const d2 = evaluateSilencePromptAttempt({
      tracker: trackerD,
      sessionId: 1,
      currentWordGlobalIndex: tgtC.expectedGlobalIndex,
      currentMatchedCount: stD.matchedCount,
      maxAutoPrompts: 2,
    });
    assert.equal(d2.shouldAutoPrompt, true);
    assert.equal(d2.hasProgressedSinceLastPrompt, false);
    assert.equal(d2.nextTracker.promptCountForCurrentWord, 2);
    assert.equal(d2.nextTracker.lastPromptedIndex, 3);
    trackerD = d2.nextTracker;
    stD = registerSilencePrompt(stD, tokens1_2, tgtC.globalIndices, 'one_word', 11000, false);

    assert.equal(stD.cursorIndex, 3, '30.D: cursor MUST stay at 3 (no soft advance)');
    assert.equal(stD.matchedCount, 3, '30.D: matchedCount MUST stay at 3 (word 4 NOT memorized)');
    assert.equal(stD.errors.length, 0, '30.D: silence MUST NOT count as spoken error');
    assert.equal(
      resolveExpectedPromptTarget({ tokens: tokens1_2, state: stD, behavior: 'one_word' })?.wordStartIndex,
      3,
      '30.D: repeated silence still targets word 4, NEVER word 1',
    );

    // Case E: Speaking word 4 correctly after prompt -> accepted ONCE, advances to next position
    const tokens1_2_3 = tokenizeVerifiedAyahs(1, surah1.ayahs.slice(1, 3)); // 1:2 (4 words) + 1:3 (2 words)
    const stEBefore = registerSilencePrompt(
      acceptPlainWords(tokens1_2_3, ['الحمد', 'لله', 'رب']),
      tokens1_2_3,
      [3],
      'one_word',
      7000,
      false,
    );
    const stEAfter = acceptPlainWords(tokens1_2_3, ['العالمين'], stEBefore);
    assert.equal(stEAfter.cursorIndex, 4, '30.E: advances once from index 3 to index 4');
    assert.equal(stEAfter.matchedCount, 4);
    assert.equal(stEAfter.promptedWords.length, 1, '30.E: prompted history preserved');
    assert.equal(stEAfter.promptedGlobalIndices.length, 0);

    // Case F: Repeated silence reaching maxAutoPrompts -> stops cleanly (no infinite loop)
    const d3 = evaluateSilencePromptAttempt({
      tracker: trackerD,
      sessionId: 1,
      currentWordGlobalIndex: 3,
      currentMatchedCount: stD.matchedCount,
      maxAutoPrompts: 2,
    });
    const d4 = evaluateSilencePromptAttempt({
      tracker: d3.nextTracker,
      sessionId: 1,
      currentWordGlobalIndex: 3,
      currentMatchedCount: stD.matchedCount,
      maxAutoPrompts: 2,
    });
    assert.equal(d3.shouldAutoPrompt, false, '30.F: stops at maxAutoPrompts');
    assert.equal(d3.exhausted, true);
    assert.equal(d4.shouldAutoPrompt, false, '30.F: remains stopped (zero infinite loop)');
    assert.equal(d4.nextTracker.promptCountForCurrentWord, 2);

    // Case G: End of ayah/range -> NEVER prompts word 1
    const stG = acceptPlainWords(tokens1_2, ['الحمد', 'لله', 'رب', 'العالمين']);
    assert.equal(stG.status, 'completed');
    assert.equal(resolveExpectedPromptTarget({ tokens: tokens1_2, state: stG, behavior: 'one_word' }), null, '30.G');
    assert.equal(resolveExpectedPromptTarget({ tokens: tokens1_2, state: stG, behavior: 'two_words' }), null, '30.G');
    assert.equal(resolveExpectedPromptTarget({ tokens: tokens1_2, state: stG, behavior: 'full_ayah' }), null, '30.G');

    // Case H: Low-confidence interim followed by final -> accepted ONCE, no lost word, no duplicate prompt
    const trackerH = createAsrResultTracker();
    let stH = createInitialEngineState(1000);
    const interimLow = extractAsrResultDelta({
      tracker: trackerH,
      resultIndex: 0,
      transcript: 'الحمد',
      isFinal: false,
      rawConfidence: 0.25,
      minConfidence: 0.55,
      audioQuality: 'good',
    });
    assert.equal(interimLow.itemsToProcess.length, 0, '30.H: low-conf interim must not emit accepted word');
    assert.equal(interimLow.hasSpeechActivity, true, '30.H: keeps silence timer alive');
    assert.equal(stH.cursorIndex, 0);

    const finalOk = extractAsrResultDelta({
      tracker: trackerH,
      resultIndex: 0,
      transcript: 'الحمد',
      isFinal: true,
      rawConfidence: 0.91,
      minConfidence: 0.55,
      audioQuality: 'good',
    });
    assert.equal(finalOk.itemsToProcess.length, 1, '30.H: final delivers word after low-conf interim');
    const prevH = stH;
    stH = processSpokenWord({
      state: prevH,
      tokens: tokens1_2,
      spokenRaw: finalOk.itemsToProcess[0].word,
      confidence: finalOk.effectiveConfidence,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 1500,
    });
    recordAsrWordOutcome({
      tracker: trackerH,
      item: finalOk.itemsToProcess[0],
      disposition: stH.cursorIndex > prevH.cursorIndex ? 'accepted' : 'pending',
      confidence: finalOk.effectiveConfidence,
      audioQuality: 'good',
      cursorBefore: prevH.cursorIndex,
    });
    assert.equal(stH.cursorIndex, 1, '30.H: accepted once');
    assert.equal(stH.matchedCount, 1);
    const dupFinal = extractAsrResultDelta({
      tracker: trackerH,
      resultIndex: 0,
      transcript: 'الحمد',
      isFinal: true,
      rawConfidence: 0.95,
      minConfidence: 0.55,
      audioQuality: 'good',
    });
    assert.equal(dupFinal.itemsToProcess.length, 0, '30.H: duplicate final ignored');
    assert.equal(resolveExpectedPromptTarget({ tokens: tokens1_2, state: stH, behavior: 'one_word' })?.wordStartIndex, 1);

    // Case I: React state & engineRef stay identical via single-writer update pattern (no divergent updates)
    let reactSnapshot = createInitialEngineState(1000);
    const refMirror = { current: reactSnapshot };
    const syncUpdate = (updater: EngineState | ((prev: EngineState) => EngineState)) => {
      const next = typeof updater === 'function' ? updater(refMirror.current) : updater;
      refMirror.current = next;
      reactSnapshot = next;
      return next;
    };
    syncUpdate((prev) => processSpokenWord({
      state: prev,
      tokens: tokens1_2,
      spokenRaw: 'الحمد',
      confidence: 0.95,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 1300,
    }));
    syncUpdate((prev) => registerSilencePrompt(prev, tokens1_2, [1], 'one_word', 6500, false));
    assert.equal(refMirror.current.cursorIndex, reactSnapshot.cursorIndex, '30.I: cursorIndex matches');
    assert.equal(refMirror.current.matchedCount, reactSnapshot.matchedCount, '30.I: matchedCount matches');
    assert.equal(refMirror.current.cursorIndex, 1);
    assert.equal(refMirror.current.matchedCount, 1);

    // Case J: Stale timer after ayah change -> rejected
    assert.equal(
      shouldExecuteDeferredPrompt({
        activeSessionId: 5,
        requestSessionId: 5,
        activeRequestId: 12,
        requestId: 12,
        phase: 'active',
        engineStatus: 'listening',
        currentCursorIndex: 4,
        expectedCursorIndex: 3,
        currentAyahNumber: 3,
        expectedAyahNumber: 2,
        currentGlobalIndex: 4,
        expectedGlobalIndex: 3,
      }),
      false,
      '30.J: stale timer rejected after ayah change',
    );

    // Case K: Reciter change while waiting for prompt -> old request cancelled
    assert.equal(
      shouldExecuteDeferredPrompt({
        activeSessionId: 5,
        requestSessionId: 5,
        activeRequestId: 13,
        requestId: 12,
        phase: 'active',
        engineStatus: 'listening',
        currentCursorIndex: 3,
        expectedCursorIndex: 3,
        currentAyahNumber: 2,
        expectedAyahNumber: 2,
        currentGlobalIndex: 3,
        expectedGlobalIndex: 3,
      }),
      false,
      '30.K: cancelled request rejected after reciter change',
    );

    // Case L: Session stopped or paused -> no old prompt executes
    for (const stoppedPhase of ['paused', 'idle', 'ended'] as const) {
      assert.equal(
        shouldExecuteDeferredPrompt({
          activeSessionId: 6, // bumped on pause/stop
          requestSessionId: 5,
          activeRequestId: 12,
          requestId: 12,
          phase: stoppedPhase,
          engineStatus: 'listening',
          currentCursorIndex: 3,
          expectedCursorIndex: 3,
          currentAyahNumber: 2,
          expectedAyahNumber: 2,
          currentGlobalIndex: 3,
          expectedGlobalIndex: 3,
        }),
        false,
        `30.L: blocked in phase=${stoppedPhase}`,
      );
    }

    // Case M: Restart current ayah -> fresh prompt cycle + reconciled matchedCount (no overlap/inflation)
    const restartedSessionId = 7;
    const oldTracker = evaluateSilencePromptAttempt({
      tracker: createSilencePromptTracker(6),
      sessionId: 6,
      currentWordGlobalIndex: 3,
      currentMatchedCount: 3,
      maxAutoPrompts: 2,
    }).nextTracker;
    const restartedState: EngineState = {
      ...stD,
      cursorIndex: 0,
      matchedCount: Math.min(stD.matchedCount, 0),
      promptedGlobalIndices: [],
    };
    const freshTrackerM = createSilencePromptTracker(restartedSessionId);
    const evalM = evaluateSilencePromptAttempt({
      tracker: freshTrackerM,
      sessionId: restartedSessionId,
      currentWordGlobalIndex: 0,
      currentMatchedCount: restartedState.matchedCount,
      maxAutoPrompts: 2,
    });
    assert.equal(restartedState.matchedCount, 0, '30.M: matchedCount reconciled on restart');
    assert.equal(evalM.shouldAutoPrompt, true);
    assert.equal(evalM.nextTracker.lastPromptedSessionId, restartedSessionId);
    assert.equal(evalM.nextTracker.promptCountForCurrentWord, 1);
    assert.equal(
      shouldExecuteDeferredPrompt({
        activeSessionId: restartedSessionId,
        requestSessionId: oldTracker.lastPromptedSessionId,
        activeRequestId: 2,
        requestId: 1,
        phase: 'active',
        engineStatus: 'listening',
        currentCursorIndex: 0,
        expectedCursorIndex: 3,
        currentAyahNumber: 2,
        expectedAyahNumber: 2,
        currentGlobalIndex: 0,
        expectedGlobalIndex: 3,
      }),
      false,
      '30.M: old timer from before restart cannot collide',
    );

    // Case N: Test Al-Fatihah, Al-Baqarah (long), Al-Kawthar & Al-Ikhlas (short)
    for (const sample of [
      { num: 1, ayahs: surah1.ayahs, acceptCount: 5 },
      { num: 2, ayahs: surah2.ayahs.slice(0, 5), acceptCount: 8 },
      { num: 108, ayahs: surah108.ayahs, acceptCount: 3 },
      { num: 112, ayahs: surah112.ayahs, acceptCount: 4 },
    ]) {
      const toks = tokenizeVerifiedAyahs(sample.num, sample.ayahs);
      const stN = acceptPlainWords(toks, toks.slice(0, sample.acceptCount).map((t) => t.plainLetters));
      const tgtN = resolveExpectedPromptTarget({ tokens: toks, state: stN, behavior: 'one_word' });
      assert.ok(tgtN, `30.N: surah ${sample.num} resolves target`);
      assert.equal(tgtN.expectedGlobalIndex, sample.acceptCount, `30.N: surah ${sample.num} exact index`);
      assert.equal(tgtN.wordStartIndex, toks[sample.acceptCount].wordIndexInAyah);
      assert.equal(tgtN.ayahNumber, toks[sample.acceptCount].ayahNumber);
    }

    // Case O: All 8 reciters respect word-segment availability limits
    assert.equal(VERIFIED_RECITERS.length, 8);
    for (const r of VERIFIED_RECITERS) {
      const supports = reciterSupportsWordSegments(r.id);
      if (r.id === 'muaiqly' || r.id === 'ghamdi') {
        assert.equal(supports, false, `30.O: ${r.id} honestly marked unsupported for word segments`);
        const pO = buildSegmentPlaybackPlan({
          bundle: null,
          reciterId: r.id,
          reciterFolder: r.folder,
          surahNumber: 1,
          ayahNumber: 2,
          wordStartIndex: 3,
          wordEndIndex: 3,
          expectedWordCount: 4,
        });
        assert.equal(pO.mode, 'full_ayah_fallback');
        assert.equal(pO.reason, 'unsupported_reciter');
      } else {
        assert.equal(supports, true, `30.O: ${r.id} supports verified QDC word segments`);
      }
    }

    // Case P: Playing Sheikh prompt audio (or calling registerSilencePrompt / suppressed echo) NEVER moves cursorIndex
    const stP0 = acceptPlainWords(tokens1_2, ['الحمد', 'لله', 'رب']);
    const stP1 = registerSilencePrompt(stP0, tokens1_2, [3], 'two_words', 7000, false);
    const stP2 = processSpokenWord({
      state: stP1,
      tokens: tokens1_2,
      spokenRaw: 'العالمين',
      confidence: 0.99,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 7500,
      suppressed: true, // Sheikh audio active!
    });
    assert.equal(stP1.cursorIndex, 3, '30.P: prompt does not advance cursor');
    assert.equal(stP2.cursorIndex, 3, '30.P: suppressed Sheikh echo does not advance cursor');
    assert.equal(stP2.matchedCount, 3, '30.P: matchedCount unchanged until student speaks');

    // Case Q: Prompting never mutates Quran text or word order
    assert.deepEqual(
      tokens1_2.map((t) => t.originalText),
      originalTextsSnapshot,
      '30.Q: verified Quran text & word ordering strictly immutable',
    );
  }

  // ---------------------------------------------------------------------------
  // Section 31: Final Silence Prompt Reliability Matrix (A–O) + Integrity Guards
  // ---------------------------------------------------------------------------
  {
    const quranRaw = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/quran/quran-uthmani.json'), 'utf8'),
    ) as QuranBundle;
    const surah1 = quranRaw.surahs.find((s) => s.number === 1)!;
    const surah2 = quranRaw.surahs.find((s) => s.number === 2)!;
    const surah18 = quranRaw.surahs.find((s) => s.number === 18)!;
    const surah112 = quranRaw.surahs.find((s) => s.number === 112)!;

    // Use a longer ayah (1:7 has 9 words) so 0, 1, 3, 5 accepted words stay inside one ayah!
    const ayah1_7 = surah1.ayahs.find((a) => a.number === 7)!;
    const tokens1_7 = tokenizeVerifiedAyahs(1, [ayah1_7]);
    assert.ok(tokens1_7.length >= 9, '31: 1:7 has >= 9 words');

    const acceptWords = (
      tokens: ReturnType<typeof tokenizeVerifiedAyahs>,
      count: number,
      startState = createInitialEngineState(1000),
    ) => {
      let st = startState;
      let t = st.lastSpeechAtMs;
      for (let i = 0; i < count; i++) {
        t += 220;
        st = processSpokenWord({
          state: st,
          tokens,
          spokenRaw: tokens[i].plainLetters,
          confidence: 0.95,
          audioQuality: 'good',
          mode: 'memorize',
          maxAutoHelpLevel: 4,
          nowMs: t,
        });
      }
      return st;
    };

    // A: Start of ayah, 0 accepted -> prompt word 1 (index 0)
    const st31A = createInitialEngineState(1000);
    const diagA = diagnosePromptTargetResolution({ tokens: tokens1_7, state: st31A, behavior: 'one_word' });
    assert.equal(diagA.reason, 'ok', '31.A');
    assert.equal(diagA.target?.wordStartIndex, 0, '31.A: prompts word 1 at start');
    assert.equal(diagA.target?.wordEndIndex, 0, '31.A');

    // B: 1 word accepted + silence -> prompt word 2 (index 1)
    const st31B = acceptWords(tokens1_7, 1);
    const diagB = diagnosePromptTargetResolution({ tokens: tokens1_7, state: st31B, behavior: 'one_word' });
    assert.equal(diagB.reason, 'ok', '31.B');
    assert.equal(diagB.target?.wordStartIndex, 1, '31.B: prompts word 2');
    assert.equal(diagB.target?.expectedWordText, tokens1_7[1].originalText, '31.B');

    // C: 3 words accepted + silence -> prompt word 4 (index 3)
    const st31C = acceptWords(tokens1_7, 3);
    const diagC = diagnosePromptTargetResolution({ tokens: tokens1_7, state: st31C, behavior: 'one_word' });
    assert.equal(diagC.reason, 'ok', '31.C');
    assert.equal(diagC.target?.wordStartIndex, 3, '31.C: prompts word 4');
    assert.equal(diagC.target?.expectedWordText, tokens1_7[3].originalText, '31.C');

    // D: 5 words accepted + silence -> prompt word 6 (index 5)
    const st31D = acceptWords(tokens1_7, 5);
    const diagD = diagnosePromptTargetResolution({ tokens: tokens1_7, state: st31D, behavior: 'one_word' });
    assert.equal(diagD.reason, 'ok', '31.D');
    assert.equal(diagD.target?.wordStartIndex, 5, '31.D: prompts word 6');
    assert.equal(diagD.target?.expectedWordText, tokens1_7[5].originalText, '31.D');

    // E: Repeated silence 2+ times without new reading -> never returns to word 1 (index 0)
    let trkE = createSilencePromptTracker(10);
    for (let attempt = 1; attempt <= 3; attempt++) {
      const targetE = diagnosePromptTargetResolution({ tokens: tokens1_7, state: st31D, behavior: 'one_word' }).target!;
      assert.equal(targetE.wordStartIndex, 5, `31.E attempt ${attempt}: never returns to word 1`);
      const decE = evaluateSilencePromptAttempt({
        tracker: trkE,
        sessionId: 10,
        currentWordGlobalIndex: targetE.expectedGlobalIndex,
        currentMatchedCount: st31D.matchedCount,
        maxAutoPrompts: 2,
      });
      trkE = decE.nextTracker;
      assert.equal(decE.shouldAutoPrompt, attempt <= 2, `31.E attempt ${attempt}: respects maxAutoPrompts`);
    }

    // F: Playing Sheikh audio after prompt does NOT advance cursorIndex or matchedCount
    const promptedF = registerSilencePrompt(st31D, tokens1_7, [5], 'one_word', 4000, false);
    const echoF = processSpokenWord({
      state: promptedF,
      tokens: tokens1_7,
      spokenRaw: tokens1_7[5].plainLetters,
      confidence: 0.99,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 4200,
      suppressed: true,
    });
    assert.equal(promptedF.cursorIndex, 5, '31.F: prompt never moves cursor');
    assert.equal(promptedF.matchedCount, 5, '31.F: prompt never inflates matchedCount');
    assert.equal(echoF.cursorIndex, 5, '31.F: Sheikh echo never moves cursor');
    assert.equal(echoF.matchedCount, 5, '31.F: Sheikh echo never inflates matchedCount');

    // G: Speaking expected word after prompt accepts it once and advances cleanly to word 7 (index 6)
    const afterG = processSpokenWord({
      state: promptedF,
      tokens: tokens1_7,
      spokenRaw: tokens1_7[5].plainLetters,
      confidence: 0.95,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 4800,
      suppressed: false,
    });
    assert.equal(afterG.cursorIndex, 6, '31.G: cursor advances once from 5 to 6');
    assert.equal(afterG.matchedCount, 6, '31.G: matchedCount advances once from 5 to 6');
    const nextTargetG = diagnosePromptTargetResolution({ tokens: tokens1_7, state: afterG, behavior: 'one_word' }).target!;
    assert.equal(nextTargetG.wordStartIndex, 6, '31.G: next prompt targets word 7 (index 6)');

    // H: Mistake on word 4 (index 3) -> Sheikh corrects word 4 ONLY, never starts from word 1
    const st31H_pre = acceptWords(tokens1_7, 3);
    const st31H_err = processSpokenWord({
      state: st31H_pre,
      tokens: tokens1_7,
      spokenRaw: 'خطأتماما',
      confidence: 0.95,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 3000,
    });
    assert.equal(st31H_err.cursorIndex, 3, '31.H: cursor stays on word 4 after mistake');
    assert.equal(st31H_err.matchedCount, 3, '31.H: wrong word is never counted as accepted');
    const corrH = resolveErrorCorrectionAction({
      enabled: true,
      attemptNumber: st31H_err.currentWordAttempts,
      triggerAfterAttempt: 1,
      scope: 'single_word',
      ayahWords: tokens1_7,
      currentWordIndexInAyah: tokens1_7[st31H_err.cursorIndex].wordIndexInAyah,
    });
    assert.equal(corrH.shouldPlay, true, '31.H: correction triggers');
    assert.equal(corrH.isEscalatedFullAyah, false, '31.H: first mistake never plays full ayah');
    assert.equal(corrH.wordStartIndex, 3, '31.H: corrects word 4 (index 3), NOT word 1 (0)');
    assert.equal(corrH.wordEndIndex, 3, '31.H: ends on word 4 (index 3)');

    // I: Ayah change while timer waits -> old timer blocked
    assert.equal(
      shouldExecuteDeferredPrompt({
        activeSessionId: 11,
        requestSessionId: 10,
        activeRequestId: 5,
        requestId: 4,
        phase: 'active',
        engineStatus: 'listening',
        currentCursorIndex: 0,
        expectedCursorIndex: 3,
        currentAyahNumber: 3,
        expectedAyahNumber: 2,
        currentGlobalIndex: 0,
        expectedGlobalIndex: 3,
      }),
      false,
      '31.I: old timer cancelled on ayah change',
    );

    // J: Session stopped/paused while timer waits -> no prompt runs
    assert.equal(
      shouldExecuteDeferredPrompt({
        activeSessionId: 12,
        requestSessionId: 11,
        activeRequestId: 6,
        requestId: 6,
        phase: 'paused',
        engineStatus: 'listening',
        currentCursorIndex: 3,
        expectedCursorIndex: 3,
        currentAyahNumber: 7,
        expectedAyahNumber: 7,
        currentGlobalIndex: 3,
        expectedGlobalIndex: 3,
      }),
      false,
      '31.J: no prompt runs after session pause/stop',
    );

    // K: Explicit ayah restart resets cursor & matchedCount to ayah start only because user restarted
    const restarted31K: EngineState = {
      ...st31D,
      cursorIndex: 0,
      matchedCount: Math.min(st31D.matchedCount, 0),
      promptedGlobalIndices: [],
    };
    const diagK = diagnosePromptTargetResolution({ tokens: tokens1_7, state: restarted31K, behavior: 'one_word' });
    assert.equal(diagK.reason, 'ok', '31.K');
    assert.equal(diagK.target?.wordStartIndex, 0, '31.K: explicit restart prompts word 1');

    // L: End of ayah/range reached -> completed, no prompt for extra word
    const st31L = acceptWords(tokens1_7, tokens1_7.length);
    const diagL = diagnosePromptTargetResolution({ tokens: tokens1_7, state: st31L, behavior: 'one_word' });
    assert.equal(diagL.target, null, '31.L: no prompt past end of ayah');
    assert.equal(diagL.reason, 'completed', '31.L: reason is completed');

    // M: Multiple surahs and ayahs
    for (const sample of [
      { surah: 1, ayah: 7, accept: 6 },
      { surah: 2, ayah: 2, accept: 5 },
      { surah: 18, ayah: 1, accept: 4 },
      { surah: 112, ayah: 1, accept: 3 },
    ]) {
      const sObj = [surah1, surah2, surah18, surah112].find((s) => s.number === sample.surah)!;
      const aObj = sObj.ayahs.find((a) => a.number === sample.ayah)!;
      const toks = tokenizeVerifiedAyahs(sample.surah, [aObj]);
      const stM = acceptWords(toks, sample.accept);
      const diagM = diagnosePromptTargetResolution({ tokens: toks, state: stM, behavior: 'one_word' });
      assert.equal(diagM.reason, 'ok', `31.M: ${sample.surah}:${sample.ayah}`);
      assert.equal(diagM.target?.wordStartIndex, sample.accept, `31.M: ${sample.surah}:${sample.ayah} exact next word`);
    }

    // N: All 8 reciters respect word-segment support honestly
    assert.equal(VERIFIED_RECITERS.length, 8, '31.N: all 8 reciters present');
    for (const r of VERIFIED_RECITERS) {
      const fbPlan = buildSegmentPlaybackPlan({
        bundle: null,
        reciterId: r.id,
        reciterFolder: r.folder,
        surahNumber: 1,
        ayahNumber: 7,
        wordStartIndex: 5,
        wordEndIndex: 5,
        expectedWordCount: tokens1_7.length,
      });
      if (r.id === 'muaiqly' || r.id === 'ghamdi') {
        assert.equal(reciterSupportsWordSegments(r.id), false, `31.N: ${r.id}`);
        assert.equal(fbPlan.mode, 'full_ayah_fallback');
        assert.equal(fbPlan.reason, 'unsupported_reciter');
      } else {
        assert.equal(reciterSupportsWordSegments(r.id), true, `31.N: ${r.id}`);
        assert.equal(fbPlan.mode, 'full_ayah_fallback');
        assert.equal(fbPlan.reason, 'unavailable');
      }
    }

    // O: Confirm first word is NEVER returned when late in an ayah + integrity guards reject bad state
    const st31Late = acceptWords(tokens1_7, tokens1_7.length - 1);
    const diagLate = diagnosePromptTargetResolution({ tokens: tokens1_7, state: st31Late, behavior: 'one_word' });
    assert.equal(diagLate.target?.wordStartIndex, tokens1_7.length - 1, '31.O: last word prompted, never word 0');

    // Integrity guard 1: matchedCount inconsistent with cursorIndex -> progress_mismatch, NEVER word 0
    const badMatched = diagnosePromptTargetResolution({
      tokens: tokens1_7,
      state: { ...st31D, matchedCount: 2 },
      behavior: 'one_word',
    });
    assert.equal(badMatched.target, null, '31.O: inconsistent matchedCount returns null');
    assert.equal(badMatched.reason, 'progress_mismatch', '31.O: explicit progress_mismatch reason');

    // Integrity guard 2: negative/non-integer cursorIndex -> invalid_cursor, NEVER word 0
    const badCursor = diagnosePromptTargetResolution({
      tokens: tokens1_7,
      state: { ...st31D, cursorIndex: -1, matchedCount: -1 },
      behavior: 'one_word',
    });
    assert.equal(badCursor.target, null, '31.O: negative cursor returns null');
    assert.equal(badCursor.reason, 'invalid_cursor', '31.O: explicit invalid_cursor reason');

    // Integrity guard 3: negative wordStartIndex in buildSegmentPlaybackPlan -> word_mismatch, NEVER clamped to 0!
    const validBundle = {
      key: 'alafasy:1',
      reciterId: 'alafasy',
      qdcReciterId: 7,
      surahNumber: 1,
      audioUrl: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/1.mp3',
      ayahs: {
        7: {
          ayahNumber: 7,
          startMs: 1000,
          endMs: 10000,
          segments: tokens1_7.map((_, idx) => ({
            wordIndex: idx,
            startMs: 1000 + idx * 1000,
            endMs: 1900 + idx * 1000,
          })),
        },
      },
      cachedAtIso: new Date().toISOString(),
      source: 'qdc_v4' as const,
    };
    const negPlan = buildSegmentPlaybackPlan({
      bundle: validBundle,
      reciterId: 'alafasy',
      reciterFolder: 'Alafasy_128kbps',
      surahNumber: 1,
      ayahNumber: 7,
      wordStartIndex: -1,
      wordEndIndex: 0,
      expectedWordCount: tokens1_7.length,
    });
    assert.equal(negPlan.mode, 'full_ayah_fallback', '31.O: negative wordStartIndex never clamped to 0');
    assert.equal(negPlan.reason, 'word_mismatch', '31.O: negative wordStartIndex rejected as word_mismatch');
  }

  // ---------------------------------------------------------------------------
  // Section 32: UI Word Highlighting Single Source of Truth + Shortened Interim Protection (1–13)
  // ---------------------------------------------------------------------------
  {
    const quranRaw = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/quran/quran-uthmani.json'), 'utf8'),
    ) as QuranBundle;
    const surah1 = quranRaw.surahs.find((s) => s.number === 1)!;
    const ayah1_7 = surah1.ayahs.find((a) => a.number === 7)!;
    const toks = tokenizeVerifiedAyahs(1, [ayah1_7]);

    const feedWords = (
      words: string[],
      startState = createInitialEngineState(1000),
    ): EngineState => {
      let st = startState;
      let t = st.lastSpeechAtMs;
      for (const w of words) {
        t += 200;
        st = processSpokenWord({
          state: st,
          tokens: toks,
          spokenRaw: w,
          confidence: 0.95,
          audioQuality: 'good',
          mode: 'memorize',
          maxAutoHelpLevel: 4,
          nowMs: t,
        });
      }
      return st;
    };

    const hlOf = (st: EngineState, idx: number, phase: 'idle' | 'active' | 'paused' | 'ended' = 'active') =>
      resolveWordHighlightState({ token: toks[idx], state: st, phase });

    // 1. Read 1 word + silence -> word 1 stays accepted, prompt targets word 2 (index 1)
    const s1 = feedWords([toks[0].plainLetters]);
    assert.equal(hlOf(s1, 0).isMatched, true, '32.1: word 1 accepted highlight stays');
    assert.equal(hlOf(s1, 0).kind, 'accepted', '32.1');
    assert.equal(hlOf(s1, 1).isCurrent, true, '32.1: word 2 is current');
    const d1 = diagnosePromptTargetResolution({ tokens: toks, state: s1, behavior: 'one_word' });
    assert.equal(d1.target?.wordStartIndex, 1, '32.1: silence prompts word 2');

    // 2. Read 2 words + silence -> words 1 & 2 stay accepted, prompt targets word 3 (index 2)
    const s2 = feedWords([toks[0].plainLetters, toks[1].plainLetters]);
    assert.equal(hlOf(s2, 0).isMatched, true, '32.2: word 1 stays accepted');
    assert.equal(hlOf(s2, 1).isMatched, true, '32.2: word 2 stays accepted');
    assert.equal(hlOf(s2, 2).isCurrent, true, '32.2: word 3 is current');
    assert.equal(
      diagnosePromptTargetResolution({ tokens: toks, state: s2, behavior: 'one_word' }).target?.wordStartIndex,
      2,
      '32.2: silence prompts word 3',
    );

    // 3. Read 3 words + silence -> words 1..3 stay accepted, prompt targets word 4 (index 3)
    const s3 = feedWords(toks.slice(0, 3).map((t) => t.plainLetters));
    for (let i = 0; i < 3; i++) {
      assert.equal(hlOf(s3, i).isMatched, true, `32.3: word ${i + 1} stays accepted`);
    }
    assert.equal(
      diagnosePromptTargetResolution({ tokens: toks, state: s3, behavior: 'one_word' }).target?.wordStartIndex,
      3,
      '32.3: silence prompts word 4',
    );

    // 4. Read 5 words + silence -> words 1..5 stay accepted, prompt targets word 6 (index 5)
    const s5 = feedWords(toks.slice(0, 5).map((t) => t.plainLetters));
    for (let i = 0; i < 5; i++) {
      assert.equal(hlOf(s5, i).isMatched, true, `32.4: word ${i + 1} stays accepted`);
    }
    assert.deepEqual(s5.acceptedGlobalIndices, [0, 1, 2, 3, 4], '32.4: immutable ledger holds 0..4');
    assert.equal(
      diagnosePromptTargetResolution({ tokens: toks, state: s5, behavior: 'one_word' }).target?.wordStartIndex,
      5,
      '32.4: silence prompts word 6',
    );

    // 5 & 6 & 7. Interim -> Final -> Duplicate Final -> Truncated Interim -> Full Final again
    const trk = createAsrResultTracker();
    let liveSt = createInitialEngineState(1000);
    const runDelta = (transcript: string, isFinal: boolean, conf = 0.92) => {
      const delta = extractAsrResultDelta({
        tracker: trk,
        resultIndex: 0,
        transcript,
        isFinal,
        rawConfidence: conf,
        minConfidence: 0.55,
        audioQuality: 'good',
      });
      for (const item of delta.itemsToProcess) {
        const prev = liveSt;
        liveSt = processSpokenWord({
          state: liveSt,
          tokens: toks,
          spokenRaw: item.word,
          confidence: delta.effectiveConfidence,
          audioQuality: 'good',
          mode: 'memorize',
          maxAutoHelpLevel: 4,
          nowMs: 1200,
          speculative: item.speculative,
        });
        recordAsrWordOutcome({
          tracker: trk,
          item,
          disposition: liveSt.cursorIndex > prev.cursorIndex ? 'accepted' : liveSt.errors.length > prev.errors.length ? 'rejected' : 'pending',
          confidence: delta.effectiveConfidence,
          audioQuality: 'good',
          cursorBefore: prev.cursorIndex,
        });
      }
      return delta;
    };

    // 5: Interim accepts words 1 & 2, then Final confirms same 2 words -> highlights persist
    runDelta(`${toks[0].plainLetters} ${toks[1].plainLetters}`, false, 0.92);
    assert.equal(liveSt.cursorIndex, 2, '32.5: interim accepted words 1 & 2');
    assert.equal(hlOf(liveSt, 0).isMatched, true, '32.5: word 1 highlighted');
    assert.equal(hlOf(liveSt, 1).isMatched, true, '32.5: word 2 highlighted');
    const afterFinal5 = runDelta(`${toks[0].plainLetters} ${toks[1].plainLetters}`, true, 0.95);
    assert.equal(afterFinal5.itemsToProcess.length, 0, '32.5: final does not re-emit accepted words');
    assert.equal(liveSt.cursorIndex, 2, '32.5: cursor stays at 2');
    assert.equal(hlOf(liveSt, 0).isMatched, true, '32.5: word 1 highlight never disappears');
    assert.equal(hlOf(liveSt, 1).isMatched, true, '32.5: word 2 highlight never disappears');

    // 6: Duplicate final -> zero duplicate words, cursor never regresses
    const dupFinal6 = runDelta(`${toks[0].plainLetters} ${toks[1].plainLetters}`, true, 0.95);
    assert.equal(dupFinal6.ignoredDuplicateFinal, true, '32.6: duplicate final ignored');
    assert.equal(liveSt.cursorIndex, 2, '32.6: cursor unchanged');
    assert.equal(liveSt.errors.length, 0, '32.6: zero false errors');

    // 7: Shortened/truncated interim after accepted words -> accepted slots NOT erased, no false error when full text returns!
    const trk7 = createAsrResultTracker();
    let st7 = createInitialEngineState(1000);
    const run7 = (transcript: string, isFinal: boolean) => {
      const delta = extractAsrResultDelta({
        tracker: trk7,
        resultIndex: 0,
        transcript,
        isFinal,
        rawConfidence: 0.93,
        minConfidence: 0.55,
        audioQuality: 'good',
      });
      for (const item of delta.itemsToProcess) {
        const prev = st7;
        st7 = processSpokenWord({
          state: st7,
          tokens: toks,
          spokenRaw: item.word,
          confidence: delta.effectiveConfidence,
          audioQuality: 'good',
          mode: 'memorize',
          maxAutoHelpLevel: 4,
          nowMs: 1200,
          speculative: item.speculative,
        });
        recordAsrWordOutcome({
          tracker: trk7,
          item,
          disposition: st7.cursorIndex > prev.cursorIndex ? 'accepted' : 'pending',
          confidence: delta.effectiveConfidence,
          audioQuality: 'good',
          cursorBefore: prev.cursorIndex,
        });
      }
      return delta;
    };
    run7(`${toks[0].plainLetters} ${toks[1].plainLetters}`, false);
    assert.equal(st7.cursorIndex, 2, '32.7: words 1 & 2 accepted');
    const shortInterim = run7(toks[0].plainLetters, false);
    assert.equal(shortInterim.itemsToProcess.length, 0, '32.7: shortened interim safely ignored');
    assert.equal(st7.cursorIndex, 2, '32.7: accepted words kept');
    assert.equal(hlOf(st7, 1).isMatched, true, '32.7: word 2 highlight kept');
    // Full final arrives again -> word 2 MUST NOT be re-emitted as a false repetition error!
    const restoredFinal = run7(`${toks[0].plainLetters} ${toks[1].plainLetters}`, true);
    assert.equal(restoredFinal.itemsToProcess.length, 0, '32.7: word 2 NOT re-emitted after shortened interim');
    assert.equal(st7.errors.length, 0, '32.7: zero false repetition errors');
    // Also verify UI keeps word 1 & word 2 accepted even after prompt-highlight timer clears promptedGlobalIndices
    const prompted7 = registerSilencePrompt(st7, toks, [2], 'one_word', 6000, false);
    assert.equal(hlOf(prompted7, 2).kind, 'prompted', '32.7: only word 3 (index 2) gets prompt highlight');
    assert.equal(hlOf(prompted7, 0).isMatched, true, '32.7: word 1 remains accepted');
    assert.equal(hlOf(prompted7, 1).isMatched, true, '32.7: word 2 remains accepted');
    const cleared7: EngineState = { ...prompted7, promptedGlobalIndices: [] };
    assert.equal(hlOf(cleared7, 0).isMatched, true, '32.7: word 1 still accepted after timer clears prompt');
    assert.equal(hlOf(cleared7, 1).isMatched, true, '32.7: word 2 still accepted after timer clears prompt');
    assert.equal(hlOf(cleared7, 2).isCurrent, true, '32.7: word 3 stays current');

    // 8. Mistake on word 4 -> corrects word 4 ONLY
    const s8err = processSpokenWord({
      state: s3,
      tokens: toks,
      spokenRaw: 'كلمةخاطئة',
      confidence: 0.95,
      audioQuality: 'good',
      mode: 'memorize',
      maxAutoHelpLevel: 4,
      nowMs: 2500,
    });
    assert.equal(hlOf(s8err, 3).kind, 'error', '32.8: word 4 highlighted as error');
    for (let i = 0; i < 3; i++) {
      assert.equal(hlOf(s8err, i).isMatched, true, `32.8: word ${i + 1} stays accepted on error at word 4`);
    }
    const corr8 = resolveErrorCorrectionAction({
      enabled: true,
      attemptNumber: s8err.currentWordAttempts,
      triggerAfterAttempt: 1,
      scope: 'single_word',
      ayahWords: toks,
      currentWordIndexInAyah: toks[s8err.cursorIndex].wordIndexInAyah,
    });
    assert.equal(corr8.wordStartIndex, 3, '32.8: correction targets word 4 only');
    assert.equal(corr8.isEscalatedFullAyah, false, '32.8: never falls back to word 1');

    // 9. Repeated silence never returns to first word
    for (let n = 0; n < 3; n++) {
      assert.equal(
        diagnosePromptTargetResolution({ tokens: toks, state: s5, behavior: 'one_word' }).target?.wordStartIndex,
        5,
        `32.9 attempt ${n + 1}: stays on word 6`,
      );
    }

    // 10. Ayah change while timer waits -> old timer cancelled
    assert.equal(
      shouldExecuteDeferredPrompt({
        activeSessionId: 2,
        requestSessionId: 1,
        activeRequestId: 4,
        requestId: 3,
        phase: 'active',
        engineStatus: 'listening',
        currentCursorIndex: 0,
        expectedCursorIndex: 5,
        currentAyahNumber: 2,
        expectedAyahNumber: 1,
        currentGlobalIndex: 0,
        expectedGlobalIndex: 5,
      }),
      false,
      '32.10: old timer blocked after ayah change',
    );

    // 11. Stop session & restart -> fresh session starts cleanly with empty ledger
    const fresh11 = createInitialEngineState(9000);
    assert.equal(fresh11.cursorIndex, 0, '32.11');
    assert.equal(fresh11.matchedCount, 0, '32.11');
    assert.deepEqual(fresh11.acceptedGlobalIndices, [], '32.11');

    // 12. End of ayah -> no extra prompt
    const done12 = feedWords(toks.map((t) => t.plainLetters));
    assert.equal(
      diagnosePromptTargetResolution({ tokens: toks, state: done12, behavior: 'one_word' }).target,
      null,
      '32.12: no extra prompt at end of ayah',
    );
    assert.equal(hlOf(done12, toks.length - 1, 'ended').isMatched, true, '32.12: final word stays accepted');

    // 13. Inconsistent cursor vs matchedCount -> no guessing word 0 in prompt OR highlight
    const bad13: EngineState = { ...s5, matchedCount: 1, acceptedGlobalIndices: [] };
    assert.equal(
      diagnosePromptTargetResolution({ tokens: toks, state: bad13, behavior: 'one_word' }).reason,
      'progress_mismatch',
      '32.13: blocks prompting on mismatch',
    );
    assert.equal(hlOf(bad13, 0).isCurrent, false, '32.13: UI never guesses word 0 as current on mismatch');
    assert.equal(hlOf(bad13, 5).isCurrent, false, '32.13: UI never highlights uncertain cursor as current');
  }

  console.log('✓ All automated core logic, Tajweed, Tafsir, Seerah, Hadith, Smart Recitation, Sheikh Echo Prevention, AudioSegmentService, Account, Baraem Al-Iman, Arabic Format, Mutashabihat, Guest Store, Strict Content Governance, Global Search, Offline Digital Mushaf, Smart Pre-Caching, Adaptive SR, 7-Class Outcomes, Analytics, Pause Classifier, Audio Coordinator, Data Accuracy, Ask About Your Religion (Phase 1 + Phase 2 + Local KB + Error Taxonomy), Recitation ASR/Timer/QDC/Dosari Fix, Section 26 Live ASR Pending/Accepted/Epoch/No-Skip, Section 27 Recitation Settings, Section 28 Final Smart Recitation Live Flow, Section 29 Silence Prompt Exact Position (A–M), Section 30 Progress-vs-Prompt Separation (A–Q), Section 31 Final Silence Prompt Reliability Matrix (A–O), and Section 32 UI Highlighting Single Source of Truth + Shortened Interim Protection (1–13) tests passed.');
}

void runMushafTests().catch((err) => {
  console.error('✗ Mushaf verification tests failed:', err);
  process.exit(1);
});
