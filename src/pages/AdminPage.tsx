import { collection, getDocs, limit, query } from 'firebase/firestore';
import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestore-errors';

interface HealthStatus {
  verified: boolean;
  sourceName?: string;
  version?: string;
  surahCount?: number;
  totalAyahs?: number;
  rawFileSha256?: string;
  bundleSha256?: string;
  humanSpecialistReviewStatus?: string;
  services?: { geminiConfigured: boolean };
}

export function AdminPage() {
  const { user, isAdmin, authReady } = useAuth();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [usersCount, setUsersCount] = useState<number>(0);
  const [logsCount, setLogsCount] = useState<number>(0);

  useEffect(() => {
    fetch('/api/quran/status')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ verified: false }));
  }, []);

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    (async () => {
      try {
        const [uSnap, lSnap] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(100))),
          getDocs(query(collection(db, 'system_logs'), limit(50))),
        ]);
        setUsersCount(uSnap.size);
        setLogsCount(lSnap.size);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'admin_overview');
      }
    })();
  }, [authReady, isAdmin]);

  if (!authReady) return null;

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-editorial text-3xl font-bold">لوحة الإدارة مقيدة بالصلاحية</h1>
        <p className="mt-3 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
          هذه اللوحة متاحة فقط لحساب المسؤول الموثّق. تُحرس الصلاحيات عبر قواعد firestore.rules على الخادم وليس عبر
          الواجهة فقط.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">لوحة الإدارة المنفصلة</p>
      <h1 className="mt-1 font-editorial text-3xl font-bold sm:text-4xl">إدارة المنصة وحالة التحقق</h1>

      <div className="mt-6 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-sm text-[#4C5550] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#C2B9A7]">
        <span className="inline-flex items-center gap-2 font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
          <Lock className="h-4 w-4 text-[#9C7A3C]" aria-hidden="true" />
          النص القرآني للقراءة فقط ومقفول تمامًا
        </span>
        <p className="mt-1 text-xs leading-6">
          لا تسمح لوحة الإدارة ولا قواعد firestore.rules بتعديل نص القرآن الكريم أو بيانات `content_sources`. أي تحديث
          للمصدر يتم عبر إصدار مراجَع من متخصص مؤهل مع بصمة SHA-256 جديدة.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-xs text-[#5A635E]">حالة تحقق SHA-256</p>
          <p className="mt-2 text-lg font-bold text-[#1B5E4A] dark:text-[#4DA88A]">
            {health?.verified ? 'سليم ومتطابق' : 'يحتاج فحص'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-xs text-[#5A635E]">حالة Gemini على الخادم</p>
          <p className="mt-2 text-lg font-bold">{health?.services?.geminiConfigured ? 'مهيأ' : 'ينتظر المفتاح'}</p>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-xs text-[#5A635E]">الحسابات المسجلة (حتى 100)</p>
          <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{usersCount}</p>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
          <p className="text-xs text-[#5A635E]">سجلات الأخطاء التقنية</p>
          <p className="mt-2 font-editorial text-2xl font-bold tabular-nums">{logsCount}</p>
        </div>
      </div>

      {health && (
        <section className="mt-8 rounded-xl border border-[#E5E2DA] bg-white p-6 text-xs leading-7 dark:border-[#28332F] dark:bg-[#18201D]">
          <h2 className="text-base font-semibold">بيان المصدر القرآني النشط (قراءة فقط)</h2>
          <p className="mt-3">المصدر: {health.sourceName} · الإصدار: {health.version}</p>
          <p>عدد السور: {health.surahCount} · إجمالي الآيات: {health.totalAyahs}</p>
          <p className="font-mono break-all">rawFileSha256: {health.rawFileSha256}</p>
          <p className="font-mono break-all">bundleSha256: {health.bundleSha256}</p>
          <p className="mt-2 text-[#854D0E] dark:text-[#FCD34D]">
            حالة المراجعة البشرية المتخصصة: {health.humanSpecialistReviewStatus === 'pending' ? 'مطلوبة قبل الإطلاق العام (pending)' : health.humanSpecialistReviewStatus}
          </p>
        </section>
      )}
    </div>
  );
}
