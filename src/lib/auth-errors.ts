export interface AuthErrorInfo {
  code: string;
  message: string;
  unauthorizedDomain?: string;
  canOfferRedirectFallback?: boolean;
}

export function extractFirebaseAuthCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const raw = (error as { code?: unknown }).code;
    if (typeof raw === 'string' && raw.trim()) {
      return raw.trim();
    }
  }
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const match = msg.match(/auth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : 'unknown';
}

export function getAuthErrorInfo(
  error: unknown,
  currentHostname?: string,
  context: 'google' | 'email' = 'google',
): AuthErrorInfo {
  const code = extractFirebaseAuthCode(error);
  const host = (
    currentHostname ??
    (typeof window !== 'undefined' ? window.location.hostname : '')
  ).trim();

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        unauthorizedDomain: host || undefined,
        message: host
          ? `هذا الرابط (${host}) غير مضاف بعد ضمن النطاقات المصرح بها (Authorized domains) في Firebase Console لنفس المشروع الحالي. أضف هذا الدومين فقط ثم أعد المحاولة؛ جميع حساباتك وبياناتك سليمة.`
          : 'النطاق الحالي غير مضاف بعد ضمن النطاقات المصرح بها (Authorized domains) في Firebase Console. أضف دومين الموقع الحالي ثم أعد المحاولة.',
      };

    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'تم إغلاق نافذة تسجيل الدخول بحساب Google قبل إتمام العملية. يمكنك المحاولة مرة أخرى.',
      };

    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'تم إلغاء نافذة تسجيل الدخول السابقة بسبب فتح طلب جديد. اضغط مرة أخرى للمتابعة.',
      };

    case 'auth/popup-blocked':
      return {
        code,
        canOfferRedirectFallback: true,
        message:
          'قام المتصفح بحظر نافذة تسجيل الدخول المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع، أو استخدم خيار المتابعة بإعادة التوجيه أدناه.',
      };

    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        canOfferRedirectFallback: true,
        message:
          'هذا المتصفح أو وضع العرض لا يدعم النوافذ المنبثقة لتسجيل الدخول. يمكنك تجربة المتابعة بإعادة التوجيه أو فتح التطبيق في متصفح خارجي.',
      };

    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message:
          'هذا البريد الإلكتروني مسجّل بالفعل بطريقة دخول أخرى. جرّب تسجيل الدخول بالبريد الإلكتروني وكلمة المرور.',
      };

    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          context === 'google'
            ? 'تسجيل الدخول بحساب Google غير مفعّل بعد في Firebase Console. فعّله مجانًا من Authentication ← Sign-in method ← Google.'
            : 'الدخول بالبريد الإلكتروني وكلمة المرور غير مفعّل بعد في Firebase Console. يمكنك استخدام زر الدخول بحساب Google، أو تفعيل Email/Password مجانًا من Authentication ← Sign-in method.',
      };

    case 'auth/network-request-failed':
      return {
        code,
        message: 'تعذر الاتصال بخوادم المصادقة. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.',
      };

    case 'auth/web-storage-unsupported':
      return {
        code,
        message:
          'المتصفح يمنع التخزين المحلي المطلوب لإتمام تسجيل الدخول. فعّل ملفات تعريف الارتباط (Cookies) ثم أعد المحاولة.',
      };

    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
      };

    case 'auth/email-already-in-use':
      return {
        code,
        message: 'هذا البريد الإلكتروني مسجّل بالفعل. جرّب تسجيل الدخول بدلًا من إنشاء حساب جديد.',
      };

    case 'auth/weak-password':
      return {
        code,
        message: 'كلمة المرور ضعيفة. يرجى استخدام 6 أحرف أو أرقام على الأقل.',
      };

    case 'auth/invalid-email':
      return {
        code,
        message: 'صيغة البريد الإلكتروني غير صحيحة.',
      };

    case 'auth/too-many-requests':
      return {
        code,
        message: 'تم إجراء محاولات متكررة كثيرة خلال وقت قصير. يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.',
      };

    case 'auth/user-disabled':
      return {
        code,
        message: 'تم تعطيل هذا الحساب مؤقتًا. يرجى التواصل مع إدارة المنصة.',
      };

    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
      return {
        code,
        message: 'تعذر التحقق من إعدادات الربط مع مشروع Firebase الحالي. يرجى مراجعة إعدادات المشروع في Firebase Console.',
      };

    case 'auth/invalid-continue-uri':
    case 'auth/unauthorized-continue-uri':
      return {
        code,
        message: 'رابط العودة بعد المصادقة غير مصرح به في إعدادات Firebase Authentication.',
      };

    case 'auth/requires-recent-login':
      return {
        code,
        message: 'لأسباب أمنية، يرجى تسجيل الخروج ثم الدخول مجددًا قبل إتمام هذا الإجراء.',
      };

    default:
      return {
        code,
        message:
          context === 'google'
            ? 'تعذر إتمام تسجيل الدخول بحساب Google حاليًا. تأكد من الاتصال بالإنترنت وأعد المحاولة.'
            : 'تعذر إتمام عملية المصادقة حاليًا. تحقق من البيانات والاتصال بالإنترنت ثم أعد المحاولة.',
      };
  }
}
