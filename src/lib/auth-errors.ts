export interface AuthErrorInfo {
  code: string;
  message: string;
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

/**
 * Translates Firebase Auth error codes into clear, calm Arabic messages suitable for end users.
 * Never exposes technical stack traces or directs regular users to Firebase Console.
 */
export function getAuthErrorInfo(
  error: unknown,
  context: 'google' | 'email' | 'reset' = 'email',
): AuthErrorInfo {
  const code = extractFirebaseAuthCode(error);

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message:
          'تسجيل الدخول بحساب Google غير متاح حاليًا من هذا الرابط. يمكنك تسجيل الدخول أو إنشاء حساب مباشرة بالبريد الإلكتروني وكلمة المرور دون مغادرة التطبيق.',
      };

    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'تم إغلاق نافذة تسجيل الدخول بحساب Google قبل إتمام العملية. يمكنك المحاولة مرة أخرى أو الدخول بالبريد الإلكتروني.',
      };

    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'تم إلغاء الطلب السابق بسبب فتح نافذة جديدة. اضغط مرة أخرى للمتابعة.',
      };

    case 'auth/popup-blocked':
      return {
        code,
        canOfferRedirectFallback: true,
        message:
          'قام المتصفح بحظر نافذة تسجيل الدخول المنبثقة. يمكنك السماح بالنوافذ المنبثقة، أو استخدام زر إعادة التوجيه أدناه، أو الدخول بالبريد الإلكتروني.',
      };

    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        canOfferRedirectFallback: true,
        message:
          'هذا المتصفح أو وضع التشغيل لا يدعم النوافذ المنبثقة لحساب Google. يمكنك استخدام خيار إعادة التوجيه أدناه أو التسجيل مباشرة بالبريد الإلكتروني.',
      };

    case 'auth/account-exists-with-different-credential':
    case 'auth/credential-already-in-use':
      return {
        code,
        message:
          'هذا البريد الإلكتروني مسجّل بالفعل بطريقة دخول أخرى. جرّب تسجيل الدخول بالبريد الإلكتروني وكلمة المرور أو باستخدام حساب Google.',
      };

    case 'auth/operation-not-allowed':
    case 'auth/password-login-disabled':
    case 'auth/admin-restricted-operation':
      return {
        code,
        message:
          context === 'google'
            ? 'تسجيل الدخول بحساب Google غير مفعّل حاليًا. يمكنك إنشاء حساب أو تسجيل الدخول بالبريد الإلكتروني وكلمة المرور.'
            : 'التسجيل بالبريد الإلكتروني وكلمة المرور قيد التفعيل حاليًا من إدارة التطبيق. يرجى المحاولة لاحقًا أو المتابعة بحساب Google إذا كان متاحًا.',
      };

    case 'auth/network-request-failed':
      return {
        code,
        message: 'تعذر الاتصال بخوادم الحسابات. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.',
      };

    case 'auth/web-storage-unsupported':
      return {
        code,
        message:
          'المتصفح يمنع التخزين المحلي المطلوب لحفظ جلسة الدخول. فعّل ملفات تعريف الارتباط (Cookies) ثم أعد المحاولة.',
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
        message: 'هذا البريد الإلكتروني مسجّل بالفعل. يمكنك تسجيل الدخول أو استعادة كلمة المرور.',
      };

    case 'auth/weak-password':
      return {
        code,
        message: 'كلمة المرور ضعيفة. يرجى استخدام 6 أحرف أو أرقام على الأقل.',
      };

    case 'auth/invalid-email':
    case 'auth/missing-email':
      return {
        code,
        message: 'يرجى إدخال بريد إلكتروني صحيح.',
      };

    case 'auth/missing-password':
      return {
        code,
        message: 'يرجى إدخال كلمة المرور.',
      };

    case 'auth/invalid-display-name':
      return {
        code,
        message: 'الاسم المدخل غير صالح. يرجى كتابة اسم واضح.',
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

    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return {
        code,
        message: 'رابط التفعيل أو الاستعادة منتهي الصلاحية أو مستخدم بالفعل. يمكنك طلب رابط جديد.',
      };

    case 'auth/requires-recent-login':
      return {
        code,
        message: 'لأسباب أمنية، يرجى تسجيل الخروج ثم الدخول مجددًا قبل إتمام هذا الإجراء.',
      };

    case 'auth/quota-exceeded':
      return {
        code,
        message: 'وصلت الخدمة إلى الحد المجاني اليومي المؤقت. يرجى المحاولة مرة أخرى لاحقًا.',
      };

    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
    case 'auth/invalid-continue-uri':
    case 'auth/unauthorized-continue-uri':
    case 'auth/internal-error':
      return {
        code,
        message: 'تعذر إتمام الاتصال بخدمة الحسابات حاليًا. يرجى المحاولة مرة أخرى بعد قليل.',
      };

    default:
      if (context === 'reset') {
        return {
          code,
          message: 'تعذر إرسال رابط استعادة كلمة المرور حاليًا. تأكد من صحة البريد الإلكتروني واتصالك بالإنترنت.',
        };
      }
      if (context === 'google') {
        return {
          code,
          message: 'تعذر إتمام تسجيل الدخول بحساب Google حاليًا. يمكنك المحاولة مرة أخرى أو الدخول بالبريد الإلكتروني.',
        };
      }
      return {
        code,
        message: 'تعذر إتمام عملية تسجيل الدخول حاليًا. تحقق من البيانات واتصالك بالإنترنت ثم أعد المحاولة.',
      };
  }
}
