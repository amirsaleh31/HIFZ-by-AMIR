import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { VERIFIED_RECITERS, buildEveryAyahUrl, buildFullSurahUrl } from '../src/lib/audio-recitation';
import { computeNextRevision } from '../src/lib/spaced-repetition';
import { FULL_TAJWEED_LESSONS } from '../src/data/tajweedContent';
import { SEERAH_LESSONS, SEERAH_SOURCES } from '../src/data/seerahContent';
import { TAFSIR_SOURCES, hasDocumentedAsbabMention } from '../src/lib/tafsir-loader';
import { HADITH_COLLECTIONS, formatGradeAr } from '../src/lib/hadith-loader';
import { getAuthErrorInfo } from '../src/lib/auth-errors';
import {
  computePasswordStrength,
  validateLoginForm,
  validateRegisterForm,
  validateResetForm,
} from '../src/lib/auth-validation';
import {
  areWordsEquivalentForAsr,
  canMarkRangeAsMastered,
  computeHintText,
  createInitialEngineState,
  extractNewTranscriptWords,
  normalizeForQuranMatch,
  processSpokenWord,
  registerPauseTimeout,
  tokenizeVerifiedAyahs,
} from '../src/lib/smart-recitation-engine';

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

console.log('✓ All automated core logic, Tajweed, Tafsir, Seerah, Hadith, Smart Recitation, and Account tests passed.');
