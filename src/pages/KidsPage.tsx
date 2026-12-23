import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { PLATFORM_IMAGES } from '../data/platformContent';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';
import type { AppRoute } from '../types/navigation';

interface FamilyChild {
  id: string;
  childNickname: string;
  dailySmallGoal: number;
  memorizedAyahs: number;
  badgesCount: number;
}

export function KidsPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user, authReady } = useAuth();
  const [children, setChildren] = useState<FamilyChild[]>([]);
  const [nickname, setNickname] = useState('');
  const [goal, setGoal] = useState(2);
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadChildren = useCallback(async () => {
    if (!user) {
      setChildren([]);
      return;
    }
    try {
      const q = query(
        collection(db, 'family_accounts'),
        where('parentUid', '==', user.uid),
        limit(20),
      );
      const snap = await getDocs(q);
      setChildren(
        snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            childNickname: String(x.childNickname || 'طفل'),
            dailySmallGoal: Number(x.dailySmallGoal || 2),
            memorizedAyahs: Number(x.memorizedAyahs || 0),
            badgesCount: Number(x.badgesCount || 0),
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'family_accounts');
    }
  }, [user]);

  useEffect(() => {
    if (authReady) void loadChildren();
  }, [authReady, loadChildren]);

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      setMsg('يجب تسجيل الدخول وتوثيق البريد الإلكتروني لإضافة ملف طفل بإشراف ولي الأمر.');
      return;
    }
    if (!consent) {
      setMsg('يجب تأكيد موافقة ولي الأمر والخصوصية المشددة أولًا.');
      return;
    }
    try {
      await addDoc(collection(db, 'family_accounts'), {
        parentUid: user.uid,
        childNickname: nickname.trim().slice(0, 60),
        dailySmallGoal: Math.max(1, Math.min(30, goal)),
        parentalConsentConfirmed: true,
        privacyRestricted: true,
        memorizedAyahs: 0,
        badgesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNickname('');
      setConsent(false);
      setMsg('تمت إضافة ملف الطفل بإعدادات خصوصية مشددة دون جمع أي بيانات شخصية غير ضرورية.');
      await loadChildren();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'family_accounts');
    }
  };

  const handleLogSmallWin = async (c: FamilyChild) => {
    if (!user || !user.emailVerified) return;
    const nextAyahs = Math.min(6236, c.memorizedAyahs + c.dailySmallGoal);
    const nextBadges = Math.min(500, Math.floor(nextAyahs / 5));
    try {
      await updateDoc(doc(db, 'family_accounts', c.id), {
        childNickname: c.childNickname,
        dailySmallGoal: c.dailySmallGoal,
        memorizedAyahs: nextAyahs,
        badgesCount: nextBadges,
        updatedAt: serverTimestamp(),
      });
      await loadChildren();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `family_accounts/${c.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'family_accounts', id));
      await loadChildren();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `family_accounts/${id}`);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">قسم الأطفال ولوحة ولي الأمر</p>
          <h1 className="mt-2 font-editorial text-3xl font-bold sm:text-4xl">أهداف صغيرة وبيئة آمنة للأطفال</h1>
          <p className="mt-3 text-sm leading-8 text-[#4C5550] dark:text-[#A3B0A9]">
            واجهة هادئة خالية من الإعلانات أو المحتوى غير المناسب. لا نجمع أسماء كاملة أو صورًا أو بيانات حساسة للطفل؛
            يكفي لقب رمزي وموافقة ولي الأمر لمتابعة الإنجازات والشارات اليومية.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('memorize')}
            className="mt-5 inline-flex min-h-[42px] items-center rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
          >
            فتح شاشة الحفظ والتلاوة
          </button>
        </div>
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-xl border border-[#E5E2DA] aspect-[4/3] dark:border-[#28332F]">
            <img
              src={PLATFORM_IMAGES.kids}
              alt="ركن قراءة هادئ للأطفال"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Guardian panel */}
      <section className="mt-12 rounded-xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
        <h2 className="text-lg font-semibold">متابعة ولي الأمر (ملفات الأطفال المقيدة بالخصوصية)</h2>

        {!user ? (
          <p className="mt-3 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
            سجّل الدخول كولي أمر لإضافة ملفات أطفالك ومتابعة تقدمهم بأمان.{' '}
            <button type="button" onClick={() => onNavigate('auth')} className="underline text-[#1B5E4A] cursor-pointer dark:text-[#4DA88A]">
              تسجيل الدخول
            </button>
          </p>
        ) : (
          <>
            <form onSubmit={handleAddChild} className="mt-5 grid gap-4 sm:grid-cols-4 sm:items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5A635E]">لقب الطفل (دون بيانات شخصية)</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm dark:border-[#2E3B36]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A635E]">هدف يومي صغير (آيات)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={goal}
                  onChange={(e) => setGoal(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#D4CFC3] bg-transparent px-3 text-sm tabular-nums dark:border-[#2E3B36]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1B5E4A] px-4 text-sm font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>إضافة</span>
              </button>
              <label className="flex items-center gap-2 text-xs text-[#4C5550] sm:col-span-4 dark:text-[#A3B0A9]">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="h-4 w-4 accent-[#1B5E4A]" />
                <span>أؤكد موافقتي كولي أمر على إنشاء هذا الملف بإعدادات الخصوصية المشددة.</span>
              </label>
            </form>

            {msg && <p className="mt-3 text-xs text-[#1B5E4A] dark:text-[#4DA88A]">{msg}</p>}

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {children.map((c) => (
                <div key={c.id} className="rounded-xl border border-[#EAE7DF] p-5 dark:border-[#25302C]">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{c.childNickname}</h3>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c.id)}
                      aria-label="حذف ملف الطفل"
                      className="text-red-700 cursor-pointer dark:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-[#5A635E] tabular-nums dark:text-[#9BA8A1]">
                    الهدف اليومي: {c.dailySmallGoal} آيات · المحفوظ: {c.memorizedAyahs} · الشارات: {c.badgesCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleLogSmallWin(c)}
                    className="mt-4 inline-flex min-h-[36px] items-center rounded-lg border border-[#1B5E4A] px-3 text-xs font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A]"
                  >
                    تسجيل إنجاز اليوم (+{c.dailySmallGoal} آيات)
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
