export type AsrLifecycleState =
  | 'idle'
  | 'starting'
  | 'listening'
  | 'speech'
  | 'no_match'
  | 'restarting'
  | 'error'
  | 'ended'
  | 'unsupported'
  | 'offline';

export const ASR_LIFECYCLE_LABELS_AR: Record<AsrLifecycleState, string> = {
  idle: 'غير نشط',
  starting: 'جارٍ تشغيل الميكروفون والتعرف الصوتي...',
  listening: 'تم تأكيد الاستماع — اقرأ الآن',
  speech: 'تم التقاط صوت وكلام...',
  no_match: 'وصل صوت لكن تعذر تمييز الكلمة',
  restarting: 'جارٍ إعادة تشغيل خدمة التعرف الصوتي...',
  error: 'تعثر التعرف الصوتي',
  ended: 'توقفت جلسة التعرف الصوتي',
  unsupported: 'المتصفح لا يدعم التعرف الصوتي التلقائي',
  offline: 'لا يوجد اتصال بالإنترنت (خدمة التعرف تتطلب اتصالًا)',
};

export interface ClassifiedAsrError {
  code: string;
  fatal: boolean;
  shouldRestart: boolean;
  suggestFreshInstance: boolean;
  suggestReleaseMediaStream: boolean;
  userMessageAr: string;
}

/**
 * Maps every Web Speech API error code explicitly so no failure is swallowed silently.
 */
export function classifySpeechRecognitionError(rawCode: string): ClassifiedAsrError {
  const code = String(rawCode || 'unknown').trim().toLowerCase();
  switch (code) {
    case 'no-speech':
      return {
        code,
        fatal: false,
        shouldRestart: true,
        suggestFreshInstance: false,
        suggestReleaseMediaStream: false,
        userMessageAr: 'لم يُلتقط كلام واضح بعد. اقرأ بصوت واضح وقريب من الميكروفون.',
      };
    case 'aborted':
      return {
        code,
        fatal: false,
        shouldRestart: false,
        suggestFreshInstance: false,
        suggestReleaseMediaStream: false,
        userMessageAr: 'توقفت خدمة التعرف الصوتي مؤقتًا.',
      };
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        code,
        fatal: true,
        shouldRestart: false,
        suggestFreshInstance: false,
        suggestReleaseMediaStream: false,
        userMessageAr: 'تم رفض إذن الميكروفون أو خدمة التعرف الصوتي. تحقق من إعدادات المتصفح.',
      };
    case 'audio-capture':
      return {
        code,
        fatal: false,
        shouldRestart: true,
        suggestFreshInstance: true,
        suggestReleaseMediaStream: true,
        userMessageAr:
          'تعذر التقاط الصوت من الميكروفون (قد يكون مشغولًا بتطبيق آخر أو بمراقب الصوت في المتصفح). نحاول تحريره وإعادة التشغيل تلقائيًا.',
      };
    case 'language-not-supported':
      return {
        code,
        fatal: true,
        shouldRestart: false,
        suggestFreshInstance: false,
        suggestReleaseMediaStream: false,
        userMessageAr:
          'حزمة اللغة العربية المحددة للتعرف الصوتي غير مدعومة على هذا الجهاز. جرّب تغيير لغة التعرف من الإعدادات (مثل ar-EG أو ar-AE).',
      };
    case 'bad-grammar':
      return {
        code,
        fatal: true,
        shouldRestart: false,
        suggestFreshInstance: false,
        suggestReleaseMediaStream: false,
        userMessageAr: 'تعذر تهيئة قواعد التعرف الصوتي في المتصفح.',
      };
    case 'network':
      return {
        code,
        fatal: false,
        shouldRestart: true,
        suggestFreshInstance: true,
        suggestReleaseMediaStream: false,
        userMessageAr: 'تعذر الاتصال بخدمة التعرف الصوتي المجانية في المتصفح (يتطلب اتصالًا بالإنترنت).',
      };
    default:
      return {
        code,
        fatal: false,
        shouldRestart: true,
        suggestFreshInstance: true,
        suggestReleaseMediaStream: false,
        userMessageAr: `حدث خطأ غير متوقع في التعرف الصوتي (${code}). يمكنك متابعة المحاولة أو استخدام الاختبار اليدوي.`,
      };
  }
}

/**
 * Only treat the session as actively "listening" once the browser has fired `onstart`
 * (or already detected speech), never prematurely on button click.
 */
export function isConfirmedListening(asrState: AsrLifecycleState): boolean {
  return asrState === 'listening' || asrState === 'speech' || asrState === 'no_match';
}

export function resolveDisplayedSheikhLabel(
  sheikhState: string,
  defaultLabelAr: string,
  asrState: AsrLifecycleState,
): string {
  if (sheikhState !== 'LISTENING') return defaultLabelAr;
  if (isConfirmedListening(asrState)) {
    return asrState === 'speech' ? 'أستمع — تم التقاط صوت...' : defaultLabelAr;
  }
  if (asrState === 'starting') return 'جارٍ تأكيد تشغيل الاستماع...';
  if (asrState === 'restarting') return 'جارٍ إعادة تشغيل الاستماع...';
  if (asrState === 'unsupported') return 'التعرف الصوتي غير مدعوم';
  if (asrState === 'offline') return 'متوقف — يلزم اتصال بالإنترنت';
  if (asrState === 'error') return 'تعذر بدء الاستماع';
  if (asrState === 'ended') return 'توقف التعرف الصوتي';
  return 'جارٍ التهيئة...';
}

/**
 * Diagnostics helper returning the exact reason if an `onresult` callback is skipped.
 */
export function getOnResultDropReason(params: {
  instanceMatches: boolean;
  phaseActive: boolean;
  sheikhAudioActive: boolean;
  inEchoCooldown: boolean;
}): null | 'stale_instance' | 'phase_inactive' | 'sheikh_audio_active' | 'echo_cooldown' {
  if (!params.instanceMatches) return 'stale_instance';
  if (!params.phaseActive) return 'phase_inactive';
  if (params.sheikhAudioActive) return 'sheikh_audio_active';
  if (params.inEchoCooldown) return 'echo_cooldown';
  return null;
}

/**
 * Utility to compute the backoff delay for ASR restart attempts.
 */
export function getAsrRestartDelayMs(attempt: number): number {
  if (attempt <= 0) return 250;
  if (attempt === 1) return 550;
  if (attempt === 2) return 950;
  return 1500;
}

/**
 * Wraps an async Sheikh audio resolution step so `onCleanup` ALWAYS runs if an unexpected
 * rejection happens, preventing `isSheikhAudioActiveRef` from staying permanently locked.
 */
export async function runWithSheikhGuardCleanup<T>(
  work: () => Promise<T>,
  onErrorFallback: (err: unknown) => void,
): Promise<T | null> {
  try {
    return await work();
  } catch (err) {
    onErrorFallback(err);
    return null;
  }
}
