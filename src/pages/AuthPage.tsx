import { Check, Copy, ExternalLink, LogOut, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { HifzLogo } from '../components/common/HifzLogo';
import { useAuth } from '../context/AuthContext';
import { getAuthErrorInfo, type AuthErrorInfo } from '../lib/auth-errors';
import {
  FIREBASE_PROJECT_ID,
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

export function AuthPage({ onNavigate }: AuthPageProps) {
  const { user, authReady, profile, isAdmin, saveProfile, deleteAllUserData } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [authErrorInfo, setAuthErrorInfo] = useState<AuthErrorInfo | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Profile editor state
  const [editName, setEditName] = useState('');
  const [editGoal, setEditGoal] = useState<number>(5);
  const [editAge, setEditAge] = useState<'adults' | 'kids'>('adults');
  const [editRole, setEditRole] = useState<'user' | 'parent'>('user');
  const [editReminder, setEditReminder] = useState('06:00');
  const [editGuardianEmail, setEditGuardianEmail] = useState('');
  const [editConsent, setEditConsent] = useState(false);
  const [profileInitialized, setProfileInitialized] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (profile && !profileInitialized) {
    setEditName(profile.displayName);
    setEditGoal(profile.dailyAyahGoal);
    setEditAge(profile.ageGroup);
    setEditRole(profile.role);
    setEditReminder(profile.reminderTime || '06:00');
    setEditGuardianEmail(profile.guardianEmail || '');
    setEditConsent(profile.guardianConsent);
    setProfileInitialized(true);
  }

  // Complete Google Sign-In if returning from a redirect flow on mobile/PWA
  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((cred) => {
        if (!active || !cred?.user) return;
        setAuthErrorInfo(null);
        setFeedback({ type: 'ok', text: 'تم تسجيل الدخول بنجاح عبر حساب Google.' });
      })
      .catch((err) => {
        if (!active) return;
        const info = getAuthErrorInfo(err, undefined, 'google');
        setAuthErrorInfo(info);
        setFeedback({ type: 'err', text: info.message });
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyDomain = async (domain: string) => {
    try {
      await navigator.clipboard.writeText(domain);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setFeedback(null);
    setAuthErrorInfo(null);
    setCopiedDomain(false);
    try {
      await signInWithPopup(auth, googleProvider);
      setFeedback({ type: 'ok', text: 'تم تسجيل الدخول بنجاح عبر حساب Google.' });
    } catch (err) {
      const info = getAuthErrorInfo(err, undefined, 'google');
      setAuthErrorInfo(info);
      setFeedback({ type: 'err', text: info.message });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleRedirectLogin = async () => {
    setBusy(true);
    setFeedback(null);
    setAuthErrorInfo(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const info = getAuthErrorInfo(err, undefined, 'google');
      setAuthErrorInfo(info);
      setFeedback({ type: 'err', text: info.message });
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    setAuthErrorInfo(null);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        setFeedback({ type: 'ok', text: 'تم تسجيل الدخول بنجاح.' });
      } else if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
        }
        await sendEmailVerification(cred.user);
        setFeedback({
          type: 'ok',
          text: 'تم إنشاء الحساب وإرسال رابط تأكيد البريد الإلكتروني. يرجى تأكيد بريدك ثم إعادة تحميل الصفحة.',
        });
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setFeedback({ type: 'ok', text: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.' });
      }
    } catch (err: unknown) {
      const info = getAuthErrorInfo(err, undefined, 'email');
      setAuthErrorInfo(info);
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
      setFeedback({ type: 'ok', text: 'تم حفظ إعدادات ملفك الشخصي ومزامنتها في قاعدة البيانات.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'تعذر حفظ الملف الشخصي.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccountAndData = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteAllUserData();
      try {
        await auth.currentUser?.delete();
      } catch {
        await signOut(auth);
      }
      setConfirmDelete(false);
      setProfileInitialized(false);
      setFeedback({ type: 'ok', text: 'تم حذف بياناتك الشخصية من Firestore وتسجيل الخروج.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'تعذر إتمام الحذف.' });
    } finally {
      setBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-[#5A635E] dark:text-[#9BA8A1]">
        جاري التحقق من حالة الحساب...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="mb-6">
        <HifzLogo variant="full" showArabic />
      </div>
      <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
        Firebase Authentication · خطة مجانية (Spark) · مشاركة مباشرة مع تطبيق Android
      </p>
      <h1 className="mt-2 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
        {user ? 'الملف الشخصي وإعدادات الحساب' : 'مرحبًا بك في HIFZ by AMIR'}
      </h1>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`mt-6 rounded-xl border px-5 py-3.5 text-sm leading-7 ${
            feedback.type === 'ok'
              ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]'
              : 'border-[#B45309]/30 bg-[#FEF6EE] text-[#854D0E] dark:border-[#D97706]/40 dark:bg-[#241B12] dark:text-[#FCD34D]'
          }`}
        >
          <p>{feedback.text}</p>

          {feedback.type === 'err' && authErrorInfo?.unauthorizedDomain && (
            <div className="mt-3 rounded-lg border border-[#B45309]/25 bg-white/80 p-3 text-xs text-[#4C5550] dark:border-[#D97706]/30 dark:bg-[#18201D] dark:text-[#CBD4CE]">
              <p className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
                الدومين المطلوب إضافته إلى Firebase Console (مشروع: {FIREBASE_PROJECT_ID}):
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code
                  dir="ltr"
                  className="rounded border border-[#D4CFC3] bg-[#F7F6F2] px-2.5 py-1 font-mono text-xs text-[#1E2421] break-all dark:border-[#2E3B36] dark:bg-[#111614] dark:text-[#EDF1EE]"
                >
                  {authErrorInfo.unauthorizedDomain}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyDomain(authErrorInfo.unauthorizedDomain!)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#1B5E4A]/40 px-2.5 text-xs font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A]/40 dark:text-[#4DA88A] dark:hover:bg-[#192822]"
                >
                  {copiedDomain ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>نسخ الدومين</span>
                    </>
                  )}
                </button>
              </div>
              <a
                href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 inline-flex items-center gap-1 font-medium text-[#1B5E4A] underline dark:text-[#4DA88A]"
              >
                <span>فتح إعدادات Authorized domains في Firebase Console</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          )}

          {feedback.type === 'err' && authErrorInfo?.canOfferRedirectFallback && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleRedirectLogin()}
              className="mt-3 inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#1B5E4A] bg-white px-4 text-xs font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] disabled:opacity-60 dark:border-[#4DA88A] dark:bg-[#18201D] dark:text-[#4DA88A]"
            >
              المتابعة بإعادة التوجيه بحساب Google
            </button>
          )}
        </div>
      )}

      {!user ? (
        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <h2 className="text-lg font-semibold text-[#1E2421] dark:text-[#EDF1EE]">الدخول السريع بحساب Google</h2>
            <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
              مفعّل ومجهز مباشرة على نفس مشروع Firebase المجاني دون حفظ أي كلمات مرور في قاعدة البيانات.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="mt-6 flex min-h-[46px] w-full items-center justify-center rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer transition-colors hover:bg-[#144838] disabled:opacity-60 dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
            >
              المتابعة بحساب Google
            </button>
          </div>

          <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex gap-1 rounded-lg bg-[#F1EFE9] p-1 dark:bg-[#111614]">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[#1E2421] dark:bg-[#24302B] dark:text-[#EDF1EE]' : 'text-[#5A635E] dark:text-[#9BA8A1]'
                }`}
              >
                دخول
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                  mode === 'register' ? 'bg-white text-[#1E2421] dark:bg-[#24302B] dark:text-[#EDF1EE]' : 'text-[#5A635E] dark:text-[#9BA8A1]'
                }`}
              >
                حساب جديد
              </button>
              <button
                type="button"
                onClick={() => setMode('reset')}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                  mode === 'reset' ? 'bg-white text-[#1E2421] dark:bg-[#24302B] dark:text-[#EDF1EE]' : 'text-[#5A635E] dark:text-[#9BA8A1]'
                }`}
              >
                استعادة
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">الاسم</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36]"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">البريد الإلكتروني</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36]"
                />
              </div>
              {mode !== 'reset' && (
                <div>
                  <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">كلمة المرور</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36]"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[42px] w-full items-center justify-center rounded-lg border border-[#1B5E4A] px-4 text-sm font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] disabled:opacity-60 dark:border-[#4DA88A] dark:text-[#4DA88A] dark:hover:bg-[#192822]"
              >
                {mode === 'login' ? 'دخول بالبريد' : mode === 'register' ? 'إنشاء حساب' : 'إرسال رابط الاستعادة'}
              </button>
              <p className="text-xs leading-6 text-[#6B746F] dark:text-[#86948C]">
                ملاحظة: الدخول بالبريد وكلمة المرور يتطلب تفعيل موفّر Email/Password مجانًا داخل Firebase Console إن لم يكن مفعّلًا بعد.
              </p>
            </form>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <div>
              <p className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{user.displayName || user.email}</p>
              <p className="mt-1 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
                {user.email} · {user.emailVerified ? 'البريد موثّق' : 'بانتظار توثيق البريد'}
                {isAdmin ? ' · صلاحية مسؤول' : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[#D4CFC3] px-4 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
                >
                  لوحة الإدارة
                </button>
              )}
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-4 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]"
          >
            <h2 className="text-lg font-semibold text-[#1E2421] dark:text-[#EDF1EE]">تخصيص الحساب والهدف اليومي</h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">الاسم المعروض</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">الهدف اليومي (عدد الآيات)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editGoal}
                  onChange={(e) => setEditGoal(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">الفئة العمرية</label>
                <select
                  value={editAge}
                  onChange={(e) => setEditAge(e.target.value as 'adults' | 'kids')}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-white px-3 text-sm dark:border-[#2E3B36] dark:bg-[#18201D]"
                >
                  <option value="adults">كبار</option>
                  <option value="kids">أطفال</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">نوع الحساب</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as 'user' | 'parent')}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-white px-3 text-sm dark:border-[#2E3B36] dark:bg-[#18201D]"
                >
                  <option value="user">متعلم</option>
                  <option value="parent">ولي أمر يتابع أبناءه</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">وقت التذكير اليومي</label>
                <input
                  type="time"
                  value={editReminder}
                  onChange={(e) => setEditReminder(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4C5550] dark:text-[#A3B0A9]">بريد ولي الأمر (اختياري للأطفال)</label>
                <input
                  type="email"
                  value={editGuardianEmail}
                  onChange={(e) => setEditGuardianEmail(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36]"
                />
              </div>
            </div>

            {editAge === 'kids' && (
              <label className="mt-5 flex items-center gap-2.5 text-sm text-[#333B37] dark:text-[#CBD4CE]">
                <input
                  type="checkbox"
                  checked={editConsent}
                  onChange={(e) => setEditConsent(e.target.checked)}
                  className="h-4 w-4 accent-[#1B5E4A]"
                />
                <span>أؤكد موافقة ولي الأمر على استخدام المنصة بوضع الأطفال والخصوصية المشددة.</span>
              </label>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-6 inline-flex min-h-[42px] items-center rounded-lg bg-[#1B5E4A] px-6 text-sm font-medium text-white cursor-pointer hover:bg-[#144838] disabled:opacity-60 dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
            >
              حفظ الإعدادات
            </button>
          </form>

          {/* Account deletion */}
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <h2 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">حذف الحساب والبيانات الشخصية</h2>
            <p className="mt-1 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">
              يحذف هذا الإجراء سجلات الحفظ والمراجعة والاختبارات وملف المستخدم من قاعدة البيانات نهائيًا.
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
                  onClick={handleDeleteAccountAndData}
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-red-700 px-4 text-xs font-medium text-white cursor-pointer hover:bg-red-800 disabled:opacity-60"
                >
                  تأكيد الحذف النهائي
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[#D4CFC3] px-4 text-xs font-medium cursor-pointer dark:border-[#2E3B36]"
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
