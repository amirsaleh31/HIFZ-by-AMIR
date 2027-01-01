import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HifzLogo } from '../components/common/HifzLogo';
import { useAuth } from '../context/AuthContext';
import { clearUserLocalData } from '../lib/local-data-isolation';
import { getAuthErrorInfo, type AuthErrorInfo } from '../lib/auth-errors';
import {
  computePasswordStrength,
  validateLoginForm,
  validateRegisterForm,
  validateResetForm,
  type AuthFormErrors,
} from '../lib/auth-validation';
import {
  auth,
  createUserWithEmailAndPassword,
  getRedirectResult,
  googleProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from '../lib/firebase';
import type { AppRoute } from '../types/navigation';

interface AuthPageProps {
  onNavigate: (route: AppRoute) => void;
}

type AuthMode = 'login' | 'register' | 'reset';

const PENDING_GOOGLE_REDIRECT_KEY = 'hifz_pending_google_redirect';

function consumePendingGoogleRedirectFlag(): boolean {
  try {
    if (window.sessionStorage.getItem(PENDING_GOOGLE_REDIRECT_KEY) === '1') {
      window.sessionStorage.removeItem(PENDING_GOOGLE_REDIRECT_KEY);
      return true;
    }
  } catch {
    // Ignore storage access errors in restricted browsers
  }
  return false;
}

function markPendingGoogleRedirect(): void {
  try {
    window.sessionStorage.setItem(PENDING_GOOGLE_REDIRECT_KEY, '1');
  } catch {
    // Ignore storage access errors in restricted browsers
  }
}

function clearPendingGoogleRedirect(): void {
  try {
    window.sessionStorage.removeItem(PENDING_GOOGLE_REDIRECT_KEY);
  } catch {
    // Ignore storage access errors in restricted browsers
  }
}

function isEmbeddedInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6v-3.1H1.27a12 12 0 0 0 0 10.8l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function AuthPage({ onNavigate }: AuthPageProps) {
  const {
    user,
    authReady,
    profile,
    isAdmin,
    refreshProfile,
    resendVerificationEmail,
    saveProfile,
    deleteAllUserData,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AuthFormErrors>({});

  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [googleFeedback, setGoogleFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [googleErrorInfo, setGoogleErrorInfo] = useState<AuthErrorInfo | null>(null);

  const emailSubmittingRef = useRef(false);
  const googleSubmittingRef = useRef(false);
  const redirectNavTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectNavTimerRef.current !== null) {
        window.clearTimeout(redirectNavTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL, profile?.photoURL]);

  // Profile editor state
  const [editName, setEditName] = useState('');
  const [editGoal, setEditGoal] = useState<number>(5);
  const [editAge, setEditAge] = useState<'adults' | 'kids'>('adults');
  const [editRole, setEditRole] = useState<'user' | 'parent'>('user');
  const [editReminder, setEditReminder] = useState('06:00');
  const [editGuardianEmail, setEditGuardianEmail] = useState('');
  const [editConsent, setEditConsent] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Sync profile fields cleanly whenever authenticated user or loaded profile changes
  useEffect(() => {
    if (!user) {
      setEditName('');
      setEditGoal(5);
      setEditAge('adults');
      setEditRole('user');
      setEditReminder('06:00');
      setEditGuardianEmail('');
      setEditConsent(false);
      setConfirmDelete(false);
      return;
    }
    if (profile) {
      setEditName(profile.displayName);
      setEditGoal(profile.dailyAyahGoal);
      setEditAge(profile.ageGroup);
      setEditRole(profile.role);
      setEditReminder(profile.reminderTime || '06:00');
      setEditGuardianEmail(profile.guardianEmail || '');
      setEditConsent(profile.guardianConsent);
    } else {
      setEditName(user.displayName || user.email?.split('@')[0] || '');
    }
  }, [profile, user]);

  // Cooldown timer for verification resend button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const inIframe = isEmbeddedInIframe();

  const scheduleHomeNavigate = () => {
    if (redirectNavTimerRef.current !== null) {
      window.clearTimeout(redirectNavTimerRef.current);
    }
    redirectNavTimerRef.current = window.setTimeout(() => {
      onNavigate('home');
    }, 550);
  };

  // Complete Google Sign-In ONLY when returning from an explicit user-initiated redirect flow
  useEffect(() => {
    if (!consumePendingGoogleRedirectFlag()) {
      return;
    }
    let active = true;
    setGoogleBusy(true);
    googleSubmittingRef.current = true;
    getRedirectResult(auth)
      .then((cred) => {
        if (!active) return;
        if (cred?.user) {
          setGoogleErrorInfo(null);
          setGoogleFeedback(null);
          setFeedback({ type: 'ok', text: 'تم تسجيل الدخول بنجاح عبر حساب Google.' });
          scheduleHomeNavigate();
        } else if (!auth.currentUser) {
          setGoogleFeedback({
            type: 'err',
            text: 'لم يكتمل تسجيل الدخول في نفس الصفحة بسبب قيود المتصفح على ملفات تعريف الارتباط بين المواقع. جرّب زر «المتابعة بحساب Google» أو الدخول بالبريد الإلكتروني.',
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        const info = getAuthErrorInfo(err, 'google');
        setGoogleErrorInfo(info);
        setGoogleFeedback({ type: 'err', text: info.message });
      })
      .finally(() => {
        googleSubmittingRef.current = false;
        if (active) setGoogleBusy(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setFieldErrors({});
    setFeedback(null);
    setGoogleFeedback(null);
    setGoogleErrorInfo(null);
    if (next === 'reset') {
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleGoogleLogin = async () => {
    if (googleSubmittingRef.current) return;
    googleSubmittingRef.current = true;
    setGoogleBusy(true);
    setFeedback(null);
    setGoogleFeedback(null);
    setGoogleErrorInfo(null);
    setFieldErrors({});
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setFeedback({ type: 'ok', text: 'تم تسجيل الدخول بنجاح عبر حساب Google.' });
      if (cred.user.emailVerified) {
        scheduleHomeNavigate();
      }
    } catch (err) {
      const info = getAuthErrorInfo(err, 'google');
      setGoogleErrorInfo(info);
      setGoogleFeedback({ type: 'err', text: info.message });
    } finally {
      googleSubmittingRef.current = false;
      setGoogleBusy(false);
    }
  };

  const handleGoogleRedirectLogin = async () => {
    if (googleSubmittingRef.current) return;
    googleSubmittingRef.current = true;
    setGoogleBusy(true);
    setFeedback(null);
    setGoogleFeedback(null);
    setGoogleErrorInfo(null);
    markPendingGoogleRedirect();
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      clearPendingGoogleRedirect();
      const info = getAuthErrorInfo(err, 'google');
      setGoogleErrorInfo(info);
      setGoogleFeedback({ type: 'err', text: info.message });
      googleSubmittingRef.current = false;
      setGoogleBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailSubmittingRef.current) return;
    setFeedback(null);
    setGoogleFeedback(null);
    setGoogleErrorInfo(null);

    if (mode === 'register') {
      const errs = validateRegisterForm({ name, email, password, confirmPassword });
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
    } else if (mode === 'login') {
      const errs = validateLoginForm({ email, password });
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
    } else {
      const errs = validateResetForm(email);
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
    }

    setFieldErrors({});
    emailSubmittingRef.current = true;
    setBusy(true);

    try {
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        setPassword('');
        setFeedback({ type: 'ok', text: 'تم تسجيل الدخول بنجاح. أهلًا بك مجددًا في HIFZ by AMIR.' });
        if (cred.user.emailVerified) {
          scheduleHomeNavigate();
        }
      } else if (mode === 'register') {
        const cleanName = name.trim().slice(0, 80);
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        try {
          await updateProfile(cred.user, { displayName: cleanName });
        } catch {
          // Profile name can still be edited later inside account settings
        }
        let verificationSent = false;
        try {
          await sendEmailVerification(cred.user);
          verificationSent = true;
          setResendCooldown(60);
        } catch {
          verificationSent = false;
        }
        setPassword('');
        setConfirmPassword('');
        setFeedback({
          type: 'ok',
          text: verificationSent
            ? 'تم إنشاء حسابك بنجاح وإرسال رابط تفعيل إلى بريدك الإلكتروني. يرجى فتح الرسالة وتأكيد بريدك ثم الضغط على زر «تحقّق الآن».'
            : 'تم إنشاء حسابك بنجاح. يمكنك الضغط على «إعادة إرسال رابط التفعيل» لتأكيد بريدك الإلكتروني وتفعيل المزامنة السحابية.',
        });
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setFeedback({
          type: 'ok',
          text: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني. يرجى مراجعة البريد الوارد أو الرسائل غير المرغوب فيها (Spam).',
        });
      }
    } catch (err: unknown) {
      const info = getAuthErrorInfo(err, mode === 'reset' ? 'reset' : 'email');
      setFeedback({ type: 'err', text: info.message });
    } finally {
      emailSubmittingRef.current = false;
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setVerifyBusy(true);
    setFeedback(null);
    try {
      await resendVerificationEmail();
      setResendCooldown(60);
      setFeedback({
        type: 'ok',
        text: 'تم إعادة إرسال رابط التفعيل إلى بريدك الإلكتروني. تحقق من البريد الوارد أو مجلد الرسائل غير المرغوب فيها.',
      });
    } catch (err) {
      const info = getAuthErrorInfo(err, 'email');
      setFeedback({ type: 'err', text: info.message });
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerifyBusy(true);
    setFeedback(null);
    try {
      const verified = await refreshProfile();
      if (verified) {
        setFeedback({
          type: 'ok',
          text: 'تم تأكيد بريدك الإلكتروني بنجاح! أصبحت جميع ميزات الحفظ والمزامنة السحابية مفعّلة لحسابك.',
        });
      } else {
        setFeedback({
          type: 'err',
          text: 'لم يتم تأكيد البريد الإلكتروني بعد. افتح رابط التفعيل المرسل إلى بريدك ثم أعد الضغط على «تحقّق الآن».',
        });
      }
    } catch (err) {
      const info = getAuthErrorInfo(err, 'email');
      setFeedback({ type: 'err', text: info.message });
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    setFeedback(null);
    setGoogleFeedback(null);
    setGoogleErrorInfo(null);
    const signingOutUid = auth.currentUser?.uid ?? null;
    try {
      await signOut(auth);
      if (signingOutUid) {
        clearUserLocalData(signingOutUid);
      }
      setMode('login');
      setPassword('');
      setConfirmPassword('');
      setFieldErrors({});
      setFeedback({
        type: 'ok',
        text: 'تم تسجيل الخروج وتنظيف بيانات جلستك المحلية الخاصة بأمان دون المساس بحسابات أخرى.',
      });
    } catch (err) {
      const info = getAuthErrorInfo(err, 'email');
      setFeedback({ type: 'err', text: info.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await saveProfile({
        displayName: editName,
        dailyAyahGoal: editGoal,
        ageGroup: editAge,
        role: editRole,
        reminderTime: editReminder,
        guardianEmail: editGuardianEmail,
        guardianConsent: editConsent,
      });
      setFeedback({ type: 'ok', text: 'تم حفظ إعدادات ملفك الشخصي ومزامنتها بأمان.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حفظ إعدادات الملف الشخصي.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccountAndData = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteAllUserData();
      let authDeleted = false;
      try {
        await auth.currentUser?.delete();
        authDeleted = true;
      } catch (deleteErr) {
        const info = getAuthErrorInfo(deleteErr, 'email');
        await signOut(auth);
        setConfirmDelete(false);
        setFeedback({
          type: 'ok',
          text:
            info.code === 'auth/requires-recent-login'
              ? 'تم حذف بياناتك الشخصية من قاعدة البيانات وتسجيل الخروج. لإزالة بيانات الدخول نفسها نهائيًا، سجّل الدخول مجددًا ثم أعد تنفيذ الحذف.'
              : 'تم حذف بياناتك الشخصية من قاعدة البيانات وتسجيل الخروج.',
        });
        return;
      }
      if (authDeleted) {
        setConfirmDelete(false);
        setFeedback({ type: 'ok', text: 'تم حذف حسابك وجميع بياناتك الشخصية نهائيًا.' });
      }
    } catch (err) {
      const info = getAuthErrorInfo(err, 'email');
      setFeedback({ type: 'err', text: info.message });
    } finally {
      setBusy(false);
    }
  };

  const strength = mode === 'register' ? computePasswordStrength(password) : { score: 0, label: '' };

  if (!authReady) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-[#52667D] dark:text-[#94A9C4]">
        <Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
        <span>جاري التحقق من حالة حسابك...</span>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="flex flex-col items-start">
        <HifzLogo variant="full" showArabic />
        <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>حساب محمي · بدون تخزين لكلمات المرور · مزامنة خاصة بكل مستخدم</span>
        </p>
        <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
          {user ? 'حسابي وإعدادات الحفظ' : 'الحساب الشخصي في HIFZ by AMIR'}
        </h1>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`mt-6 rounded-xl border px-4 py-3.5 text-sm leading-7 sm:px-5 ${
            feedback.type === 'ok'
              ? 'border-[#12694D]/30 bg-[#EAF1F8] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#132540] dark:text-[#A3DCC7]'
              : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:border-[#D97706]/40 dark:bg-[#241B12] dark:text-[#FCD34D]'
          }`}
        >
          <p>{feedback.text}</p>
        </div>
      )}

      {!user ? (
        <div className="mx-auto mt-8 max-w-lg rounded-2xl border border-[#DCE3EE] bg-white p-6 shadow-sm sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F1EFE9] p-1 dark:bg-[#07111F]" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-[40px] rounded-lg px-2 text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#12694D] shadow-sm dark:bg-[#222E29] dark:text-[#5CC4A0]'
                  : 'text-[#52667D] hover:text-[#0D1B2E] dark:text-[#94A9C4] dark:hover:text-[#F1F5FA]'
              }`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`min-h-[40px] rounded-lg px-2 text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#12694D] shadow-sm dark:bg-[#222E29] dark:text-[#5CC4A0]'
                  : 'text-[#52667D] hover:text-[#0D1B2E] dark:text-[#94A9C4] dark:hover:text-[#F1F5FA]'
              }`}
            >
              إنشاء حساب
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'reset'}
              onClick={() => switchMode('reset')}
              className={`min-h-[40px] rounded-lg px-2 text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                mode === 'reset'
                  ? 'bg-white text-[#12694D] shadow-sm dark:bg-[#222E29] dark:text-[#5CC4A0]'
                  : 'text-[#52667D] hover:text-[#0D1B2E] dark:text-[#94A9C4] dark:hover:text-[#F1F5FA]'
              }`}
            >
              استعادة
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} noValidate className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#333B37] dark:text-[#D2DCE9]">
                  الاسم الكامل
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                  }}
                  placeholder="مثال: أحمد محمد"
                  className={`mt-1.5 h-11 w-full rounded-lg border bg-transparent px-3.5 text-sm outline-none transition-colors focus:border-[#12694D] dark:focus:border-[#5CC4A0] ${
                    fieldErrors.name ? 'border-red-500' : 'border-[#C5D0E0] dark:border-[#2B4469]'
                  }`}
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.name}</p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#333B37] dark:text-[#D2DCE9]">
                البريد الإلكتروني
              </label>
              <input
                id="auth-email"
                type="email"
                dir="ltr"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
                placeholder="name@example.com"
                className={`mt-1.5 h-11 w-full rounded-lg border bg-transparent px-3.5 text-left text-sm outline-none transition-colors focus:border-[#12694D] dark:focus:border-[#5CC4A0] ${
                  fieldErrors.email ? 'border-red-500' : 'border-[#C5D0E0] dark:border-[#2B4469]'
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.email}</p>
              )}
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[#333B37] dark:text-[#D2DCE9]">
                    كلمة المرور
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-[#9A6E1B] cursor-pointer hover:underline dark:text-[#E0BC6D]"
                    >
                      نسيت كلمة المرور؟
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    placeholder={mode === 'register' ? '6 أحرف أو أرقام على الأقل' : '••••••••'}
                    className={`h-11 w-full rounded-lg border bg-transparent pr-3.5 pl-11 text-left text-sm outline-none transition-colors focus:border-[#12694D] dark:focus:border-[#5CC4A0] ${
                      fieldErrors.password ? 'border-red-500' : 'border-[#C5D0E0] dark:border-[#2B4469]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute inset-y-0 left-0 flex w-10 items-center justify-center text-[#5A6E85] cursor-pointer hover:text-[#0D1B2E] dark:text-[#8398B5] dark:hover:text-[#F1F5FA]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.password}</p>
                )}

                {mode === 'register' && password.length > 0 && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex flex-1 gap-1" aria-hidden="true">
                      {[1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className={`h-1 flex-1 rounded-full transition-colors ${
                            strength.score >= step
                              ? strength.score === 3
                                ? 'bg-[#12694D] dark:bg-[#5CC4A0]'
                                : strength.score === 2
                                  ? 'bg-[#9A6E1B] dark:bg-[#E0BC6D]'
                                  : 'bg-red-500'
                              : 'bg-[#DCE3EE] dark:bg-[#1F3350]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-medium text-[#52667D] dark:text-[#94A9C4]">
                      {strength.label}
                    </span>
                  </div>
                )}
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-[#333B37] dark:text-[#D2DCE9]">
                  تأكيد كلمة المرور
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (fieldErrors.confirmPassword) {
                        setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                      }
                    }}
                    placeholder="أعد كتابة كلمة المرور"
                    className={`h-11 w-full rounded-lg border bg-transparent pr-3.5 pl-11 text-left text-sm outline-none transition-colors focus:border-[#12694D] dark:focus:border-[#5CC4A0] ${
                      fieldErrors.confirmPassword ? 'border-red-500' : 'border-[#C5D0E0] dark:border-[#2B4469]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                    className="absolute inset-y-0 left-0 flex w-10 items-center justify-center text-[#5A6E85] cursor-pointer hover:text-[#0D1B2E] dark:text-[#8398B5] dark:hover:text-[#F1F5FA]"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            )}

            {mode === 'reset' && (
              <p className="text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
                أدخل بريدك الإلكتروني المسجّل وسنرسل لك رابطًا آمنًا لإعادة تعيين كلمة المرور فورًا.
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#12694D] px-5 text-sm font-medium text-white cursor-pointer transition-colors hover:bg-[#0D523C] disabled:opacity-60 dark:bg-[#1B7D5D] dark:hover:bg-[#266852]"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>
                {mode === 'login'
                  ? 'تسجيل الدخول'
                  : mode === 'register'
                    ? 'إنشاء الحساب'
                    : 'إرسال رابط الاستعادة'}
              </span>
            </button>
          </form>

          {/* Optional Google Sign-In below divider */}
          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-[#DCE3EE] dark:bg-[#1F3350]" aria-hidden="true" />
            <span className="text-xs font-medium text-[#5A6E85] dark:text-[#8398B5]">أو</span>
            <span className="h-px flex-1 bg-[#DCE3EE] dark:bg-[#1F3350]" aria-hidden="true" />
          </div>

          <button
            type="button"
            disabled={busy || googleBusy}
            onClick={() => void handleGoogleLogin()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-[#C5D0E0] bg-white px-4 text-sm font-medium text-[#0D1B2E] cursor-pointer transition-colors hover:bg-[#F5F7FB] disabled:opacity-60 dark:border-[#2B4469] dark:bg-[#141B18] dark:text-[#F1F5FA] dark:hover:bg-[#1E2724]"
          >
            {googleBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <GoogleMark />}
            <span>المتابعة بحساب Google (اختياري)</span>
          </button>

          {!inIframe && (
            <button
              type="button"
              disabled={busy || googleBusy}
              onClick={() => void handleGoogleRedirectLogin()}
              className="mt-2.5 block w-full text-center text-xs font-medium text-[#12694D] cursor-pointer hover:underline disabled:opacity-60 dark:text-[#5CC4A0]"
            >
              الدخول في نفس الصفحة عبر Google (بدون نافذة منبثقة)
            </button>
          )}

          {googleFeedback && (
            <div
              role={googleFeedback.type === 'err' ? 'alert' : 'status'}
              className={`mt-3 rounded-xl border px-4 py-3 text-xs leading-6 ${
                googleFeedback.type === 'ok'
                  ? 'border-[#12694D]/30 bg-[#EAF1F8] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#132540] dark:text-[#A3DCC7]'
                  : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:border-[#D97706]/40 dark:bg-[#241B12] dark:text-[#FCD34D]'
              }`}
            >
              <p>{googleFeedback.text}</p>
              {googleFeedback.type === 'err' && googleErrorInfo?.canOfferRedirectFallback && !inIframe && (
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() => void handleGoogleRedirectLogin()}
                  className="mt-2.5 inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#12694D] bg-white px-3.5 text-xs font-medium text-[#12694D] cursor-pointer hover:bg-[#EAF1F8] disabled:opacity-60 dark:border-[#5CC4A0] dark:bg-[#0E1C31] dark:text-[#5CC4A0]"
                >
                  المتابعة بإعادة التوجيه في نفس الصفحة
                </button>
              )}
              {googleFeedback.type === 'err' && googleErrorInfo?.canOfferRedirectFallback && inIframe && (
                <p className="mt-2 text-[11px] opacity-90">
                  ملاحظة: داخل إطار المعاينة لا تسمح Google بعرض صفحتها، لذا يلزم السماح بالنافذة المنبثقة الصغيرة أو فتح
                  التطبيق في تبويب مستقل.
                </p>
              )}
            </div>
          )}

          <p className="mt-5 text-center text-[11px] leading-6 text-[#5A6E85] dark:text-[#8398B5]">
            تبقى جلستك محفوظة تلقائيًا على هذا الجهاز لتسهيل المتابعة دون الحاجة لإعادة الدخول في كل زيارة، ولا يتم تخزين
            كلمة المرور داخل قاعدة البيانات أبدًا.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {/* Account summary card */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-center gap-3.5 min-w-0">
              {((user.photoURL || profile?.photoURL) && !avatarFailed) ? (
                <img
                  src={user.photoURL || profile?.photoURL}
                  alt={profile?.displayName || user.displayName || 'صورة الحساب'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-12 w-12 shrink-0 rounded-full object-cover border border-[#DCE3EE] dark:border-[#1F3350]"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EAF1F8] font-editorial text-xl font-bold text-[#12694D] dark:bg-[#1D2D27] dark:text-[#5CC4A0]">
                  {(profile?.displayName || user.displayName || user.email || 'ح').trim().charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  {profile?.displayName || user.displayName || user.email}
                </p>
                <p className="truncate text-xs text-[#52667D] dark:text-[#94A9C4]" dir="ltr">
                  {user.email}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      user.emailVerified
                        ? 'text-[#12694D] dark:text-[#5CC4A0]'
                        : 'text-[#9A6E1B] dark:text-[#E0BC6D]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{user.emailVerified ? 'البريد موثّق' : 'بانتظار توثيق البريد'}</span>
                  </span>
                  <span className="text-[#5A6E85] dark:text-[#8398B5]">
                    · {profile?.authProvider === 'google.com' || user.providerData?.some((p) => p.providerId === 'google.com')
                      ? 'تسجيل عبر Google'
                      : 'بريد إلكتروني'}
                  </span>
                  {isAdmin && (
                    <span className="font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">· صلاحية مسؤول</span>
                  )}
                </div>
                {(profile?.createdAtIso || profile?.lastLoginAtIso) && (
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[#5A6E85] dark:text-[#8398B5]">
                    {profile?.createdAtIso && (
                      <span>
                        تاريخ الإنشاء:{' '}
                        {new Date(profile.createdAtIso).toLocaleDateString('ar-EG', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    )}
                    {profile?.lastLoginAtIso && (
                      <span>
                        آخر دخول:{' '}
                        {new Date(profile.lastLoginAtIso).toLocaleDateString('ar-EG', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[#C5D0E0] px-4 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:hover:bg-[#172B49]"
                >
                  لوحة الإدارة
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-4 text-xs font-medium cursor-pointer hover:bg-[#EBF0F7] disabled:opacity-60 dark:border-[#2B4469] dark:hover:bg-[#172B49]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>

          {/* Email Verification prompt when unverified */}
          {!user.emailVerified && (
            <section className="rounded-2xl border border-[#9A6E1B]/40 bg-[#FBF6EC] p-5 sm:p-6 dark:border-[#E0BC6D]/40 dark:bg-[#241E14]">
              <div className="flex items-start gap-3">
                <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
                <div className="flex-1">
                  <h2 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                    تأكيد البريد الإلكتروني لحماية بياناتك
                  </h2>
                  <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#D2DCE9]">
                    لتفعيل المزامنة السحابية وحفظ تقدمك الخاص بحيث لا يصل إليه أي مستخدم آخر، يرجى فتح رابط التفعيل
                    المرسل إلى بريدك الإلكتروني ثم الضغط على «تحقّق الآن».
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={verifyBusy}
                      onClick={() => void handleRefreshVerification()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#12694D] px-4 text-xs font-medium text-white cursor-pointer hover:bg-[#0D523C] disabled:opacity-60 dark:bg-[#1B7D5D]"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${verifyBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>تحقّق الآن</span>
                    </button>
                    <button
                      type="button"
                      disabled={verifyBusy || resendCooldown > 0}
                      onClick={() => void handleResendVerification()}
                      className="inline-flex min-h-[38px] items-center rounded-lg border border-[#9A6E1B]/50 bg-white px-4 text-xs font-medium text-[#7D5E26] cursor-pointer hover:bg-[#F5EBD6] disabled:opacity-60 dark:border-[#E0BC6D]/50 dark:bg-[#0E1C31] dark:text-[#F0D89C]"
                    >
                      {resendCooldown > 0
                        ? `إعادة الإرسال بعد ${resendCooldown} ث`
                        : 'إعادة إرسال رابط التفعيل'}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Profile customization form */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]"
          >
            <h2 className="text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">تخصيص الحساب والهدف اليومي</h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#3E5168] dark:text-[#B8C7DB]">الاسم المعروض</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm dark:border-[#2B4469]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3E5168] dark:text-[#B8C7DB]">
                  الهدف اليومي (عدد الآيات)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editGoal}
                  onChange={(e) => setEditGoal(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm tabular-nums dark:border-[#2B4469]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3E5168] dark:text-[#B8C7DB]">الفئة العمرية</label>
                <select
                  value={editAge}
                  onChange={(e) => setEditAge(e.target.value as 'adults' | 'kids')}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-sm dark:border-[#2B4469] dark:bg-[#0E1C31]"
                >
                  <option value="adults">كبار</option>
                  <option value="kids">أطفال</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3E5168] dark:text-[#B8C7DB]">نوع الحساب</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as 'user' | 'parent')}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-white px-3 text-sm dark:border-[#2B4469] dark:bg-[#0E1C31]"
                >
                  <option value="user">متعلم</option>
                  <option value="parent">ولي أمر يتابع أبناءه</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3E5168] dark:text-[#B8C7DB]">وقت التذكير اليومي</label>
                <input
                  type="time"
                  value={editReminder}
                  onChange={(e) => setEditReminder(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-sm dark:border-[#2B4469]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3E5168] dark:text-[#B8C7DB]">
                  بريد ولي الأمر (اختياري للأطفال)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={editGuardianEmail}
                  onChange={(e) => setEditGuardianEmail(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C5D0E0] bg-transparent px-3 text-left text-sm dark:border-[#2B4469]"
                />
              </div>
            </div>

            {editAge === 'kids' && (
              <label className="mt-5 flex items-center gap-2.5 text-sm text-[#333B37] dark:text-[#D2DCE9]">
                <input
                  type="checkbox"
                  checked={editConsent}
                  onChange={(e) => setEditConsent(e.target.checked)}
                  className="h-4 w-4 accent-[#12694D]"
                />
                <span>أؤكد موافقة ولي الأمر على استخدام المنصة بوضع الأطفال والخصوصية المشددة.</span>
              </label>
            )}

            <button
              type="submit"
              disabled={busy || !user.emailVerified}
              className="mt-6 inline-flex min-h-[42px] items-center rounded-lg bg-[#12694D] px-6 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C] disabled:opacity-50 dark:bg-[#1B7D5D] dark:hover:bg-[#266852]"
            >
              حفظ الإعدادات
            </button>
            {!user.emailVerified && (
              <p className="mt-2 text-xs text-[#9A6E1B] dark:text-[#E0BC6D]">
                يتاح حفظ التعديلات فور تأكيد بريدك الإلكتروني.
              </p>
            )}
          </form>

          {/* Account deletion */}
          <div className="rounded-2xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <h2 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">حذف الحساب والبيانات الشخصية</h2>
            <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
              يحذف هذا الإجراء سجلات الحفظ والمراجعة والاختبارات والمفضلة وملف المستخدم من قاعدة البيانات نهائيًا.
            </p>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-300 px-4 text-xs font-medium text-red-700 cursor-pointer hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>طلب حذف حسابي وبياناتي</span>
              </button>
            ) : (
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDeleteAccountAndData()}
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-red-700 px-4 text-xs font-medium text-white cursor-pointer hover:bg-red-800 disabled:opacity-60"
                >
                  تأكيد الحذف النهائي
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[#C5D0E0] px-4 text-xs font-medium cursor-pointer dark:border-[#2B4469]"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
