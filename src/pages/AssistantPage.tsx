import { BookOpen, RotateCcw, Send } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { AppRoute } from '../types/navigation';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  disclaimer?: string;
}

const SUGGESTIONS = [
  'كيف أنظم جدول حفظ يومي لنصف ساعة فقط؟',
  'اقترح طريقة عملية لمراجعة السور القديمة مع الحفظ الجديد.',
  'كيف أشجع طفلي على الاستمرار دون ضغط؟',
  'اشرح الفرق التعليمي العام بين الإظهار والإخفاء في التجويد.',
];

interface AssistantPageProps {
  onNavigate?: (route: AppRoute) => void;
}

export function AssistantPage({ onNavigate }: AssistantPageProps) {
  const { profile } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; unavailableEndpoint: boolean } | null>(null);

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || busy) return;
    setError(null);
    setBusy(true);
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setInput('');
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: clean,
          ageGroup: profile?.ageGroup || 'adults',
        }),
      });

      if (res.status === 404 || res.status === 405) {
        setError({
          text: 'المساعد الذكي المباشر غير متاح على الاستضافة الثابتة الحالية لأنه يتطلب خادمًا خلفيًا نشطًا. يمكنك مواصلة تنظيم حفظك ومراجعتك مباشرة عبر أدوات المنصة.',
          unavailableEndpoint: true,
        });
        return;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setError({
          text: 'تعذر قراءة استجابة المساعد لأن نقطة الخادم غير مفعّلة في هذا الرابط. يمكنك استخدام أدوات الحفظ والمراجعة المجانية بدلًا منه.',
          unavailableEndpoint: true,
        });
        return;
      }

      const data = (await res.json()) as { error?: string; reply?: string; disclaimer?: string };
      if (!res.ok) {
        setError({
          text: data.error || 'تعذر الوصول للمساعد التعليمي الآن. يمكنك المتابعة عبر أدوات الحفظ والمراجعة.',
          unavailableEndpoint: res.status >= 500 || res.status === 503,
        });
      } else if (data.reply) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.reply as string, disclaimer: data.disclaimer },
        ]);
      } else {
        setError({
          text: 'لم تصل إجابة نصية من المساعد. يرجى إعادة المحاولة لاحقًا.',
          unavailableEndpoint: false,
        });
      }
    } catch {
      setError({
        text: 'المساعد الذكي المباشر يتطلب اتصالًا بخادم خلفي نشط غير متوفر حاليًا. جميع أدوات الحفظ والمراجعة والتسميع تعمل بشكل طبيعي.',
        unavailableEndpoint: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
        المساعد التعليمي · تنظيم الحفظ والمراجعة
      </p>
      <h1 className="mt-3 pt-1 font-editorial text-3xl font-bold leading-[1.5] sm:text-4xl">
        مساعد تنظيم الحفظ والمراجعة
      </h1>

      <div className="mt-4 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-xs leading-7 text-[#4C5550] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#C2B9A7]">
        ضوابط صارمة: هذا المساعد <strong>ممنوع من توليد أو تعديل الآيات القرآنية</strong> أو اختراع الأحاديث أو إصدار
        الفتاوى الشرعية. ردوده إرشادات تعليمية عامة مفصولة تمامًا عن النص القرآني الموثق.
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            onClick={() => void sendPrompt(s)}
            className="min-h-[36px] rounded-lg border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs text-[#333B37] cursor-pointer hover:border-[#1B5E4A] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#CBD4CE]"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-xl border p-5 text-sm leading-8 whitespace-pre-wrap ${
              m.role === 'user'
                ? 'border-[#1B5E4A]/30 bg-[#EEF4F1] text-[#1E2421] dark:border-[#4DA88A]/30 dark:bg-[#192822] dark:text-[#EDF1EE]'
                : 'border-[#E5E2DA] bg-white text-[#1E2421] dark:border-[#28332F] dark:bg-[#18201D] dark:text-[#EDF1EE]'
            }`}
          >
            <p className="mb-1 text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">
              {m.role === 'user' ? 'سؤالك' : 'إرشاد تعليمي (ذكاء اصطناعي)'}
            </p>
            <p>{m.text}</p>
            {m.disclaimer && (
              <p className="mt-3 border-t border-[#E5E2DA] pt-2 text-xs text-[#6B746F] dark:border-[#28332F] dark:text-[#86948C]">
                {m.disclaimer}
              </p>
            )}
          </div>
        ))}
        {busy && <p className="text-xs text-[#5A635E]">جاري إعداد الإرشاد التعليمي...</p>}
        {error && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#B45309]/30 bg-[#FEF6EE] px-5 py-4 text-xs leading-6 text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]"
          >
            <p>{error.text}</p>
            {error.unavailableEndpoint && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => (onNavigate ? onNavigate('memorize') : (window.location.hash = '#/memorize'))}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-3.5 text-xs font-medium text-white cursor-pointer dark:bg-[#2F7D63]"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>فتح خطة الحفظ</span>
                </button>
                <button
                  type="button"
                  onClick={() => (onNavigate ? onNavigate('review') : (window.location.hash = '#/review'))}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#1B5E4A] bg-white px-3.5 text-xs font-medium text-[#1B5E4A] cursor-pointer dark:border-[#4DA88A] dark:bg-[#18201D] dark:text-[#4DA88A]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>الذهاب للمراجعة المتباعدة</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="mt-6 flex gap-2"
      >
        <label htmlFor="assistant-prompt-input" className="sr-only">
          اكتب سؤالك حول تنظيم الحفظ أو خطة المراجعة
        </label>
        <input
          id="assistant-prompt-input"
          type="text"
          maxLength={1200}
          placeholder="اكتب سؤالك حول تنظيم الحفظ أو خطة المراجعة..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="h-12 flex-1 rounded-lg border border-[#D4CFC3] bg-white px-4 text-sm dark:border-[#2E3B36] dark:bg-[#18201D]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="inline-flex h-12 items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white cursor-pointer disabled:opacity-50 dark:bg-[#2F7D63]"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>إرسال</span>
        </button>
      </form>
    </div>
  );
}
