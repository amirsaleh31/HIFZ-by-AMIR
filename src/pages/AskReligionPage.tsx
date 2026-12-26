import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  History,
  Info,
  Loader2,
  MessageCircleQuestion,
  Scale,
  ScrollText,
  Send,
  ShieldCheck,
  Trash2,
  Video,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import {
  buildOfficialSearchUrl,
  OFFICIAL_FATWA_REFERRAL_SITES,
  TRUSTED_OFFICIAL_SITES,
} from '../data/trustedIslamicSources';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  askReligiousQuestion,
  clearAskHistory,
  formatAnswerAsPlainText,
  loadAskHistory,
  saveAskHistoryItem,
  type AnswerConfidence,
  type AskReligionHistoryItem,
  type ReligiousQaAnswer,
} from '../lib/religious-qa';
import type { AppRoute } from '../types/navigation';

interface AskReligionPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenTafsir?: (surah: number, ayah: number) => void;
}

const SAMPLE_QUESTIONS = [
  'ما فضل آية الكرسي؟',
  'ما هي أحكام النون الساكنة والتنوين؟',
  'ما فضل الصدقة وبر الوالدين في القرآن والسنة؟',
  'كيف أحافظ على الخشوع في الصلاة؟',
];

const CONFIDENCE_META: Record<AnswerConfidence, { label: string; className: string }> = {
  verified_local: {
    label: 'موثّق من المكتبة المعتمدة',
    className:
      'border-[#1B5E4A]/35 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]',
  },
  grounded_external: {
    label: 'مؤيّد بمصادر رسمية متحقَّق منها',
    className:
      'border-[#1B5E4A]/35 bg-[#EEF4F1] text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#192822] dark:text-[#A3DCC7]',
  },
  personal_referral: {
    label: 'مسألة شخصية — يُرجى سؤال جهة إفتاء رسمية',
    className:
      'border-[#9C7A3C]/45 bg-[#FAF4E8] text-[#705320] dark:border-[#C5A059]/45 dark:bg-[#282013] dark:text-[#E7CE98]',
  },
  insufficient: {
    label: 'الأدلة المتاحة غير كافية للجزم',
    className:
      'border-[#B45309]/40 bg-[#FEF6EE] text-[#854D0E] dark:border-[#F59E0B]/40 dark:bg-[#241B12] dark:text-[#FCD34D]',
  },
};

export function AskReligionPage({ onNavigate, onOpenTafsir }: AskReligionPageProps) {
  const isOnline = useOnlineStatus();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [activeAnswer, setActiveAnswer] = useState<ReligiousQaAnswer | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<AskReligionHistoryItem[]>(() => loadAskHistory());

  const handleSubmit = async (rawQuery?: string) => {
    const clean = (rawQuery ?? question).trim();
    if (clean.length < 3) {
      setInputError('يرجى كتابة سؤال واضح لا يقل عن 3 أحرف.');
      return;
    }
    if (clean.length > 600) {
      setInputError('يرجى اختصار السؤال ليكون في حدود 600 حرف.');
      return;
    }

    setInputError(null);
    setCopied(false);
    setQuestion(clean);
    setLoading(true);
    try {
      const result = await askReligiousQuestion(clean, { isOnline });
      setActiveAnswer(result);
      const nextHistory = saveAskHistoryItem(clean, result);
      setHistory(nextHistory);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAnswer = async () => {
    if (!activeAnswer) return;
    const text = formatAnswerAsPlainText(activeAnswer, OFFICIAL_FATWA_REFERRAL_SITES);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleClearHistory = () => {
    clearAskHistory();
    setHistory([]);
  };

  const confidenceStyle = activeAnswer ? CONFIDENCE_META[activeAnswer.confidence] : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Back to Home */}
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3.5 text-xs font-medium text-[#333B37] cursor-pointer transition-colors hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#CBD4CE] dark:hover:bg-[#222D28]"
      >
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
        <span>العودة إلى الصفحة الرئيسية</span>
      </button>

      {/* Page Hero */}
      <section className="mt-5 rounded-2xl border border-[#DFD9CB] bg-[#FAF8F3] p-6 sm:p-8 dark:border-[#2C3A34] dark:bg-[#141D19]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9C7A3C] dark:text-[#DEC388]">
              <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />
              <span>مجاني بالكامل · بدون إعلانات · بضوابط الأمانة العلمية</span>
            </p>
            <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.55] text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
              اسأل عن دينك
            </h1>
            <p className="mt-2 text-sm leading-8 text-[#4C5550] dark:text-[#A3B0A9]">
              اسأل عن أي أمر في دينك، واعرف الإجابة من القرآن والسنة ومصادر أهل العلم الموثوقة. يبحث القسم أولًا في
              المكتبة الموثقة داخل المنصة، ثم يتحقق من المواقع الرسمية المعتمدة عند توفر الاتصال بالإنترنت.
            </p>
          </div>
          {!isOnline && (
            <div
              role="status"
              className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-[#FAF4E8] px-3 py-2 text-xs font-medium text-[#7D5E24] dark:border-amber-800/60 dark:bg-[#282217] dark:text-[#E5C98A]"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>دون اتصال — بحث محلي فقط</span>
            </div>
          )}
        </div>

        {/* Scholarly Safeguards */}
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#D9CFC0] bg-white px-4 py-3 text-xs leading-6 text-[#4C5550] dark:border-[#3D3628] dark:bg-[#18201D] dark:text-[#C2B9A7]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
          <p>
            <strong>ضوابط الأمانة العلمية:</strong> لا يُعدّ هذا القسم فتوى شرعية مستقلة، وتُعرض الآيات القرآنية بنصوصها
            الأصلية الموثقة دون تغيير، كما تُحفظ أسئلتك على جهازك فقط ولا تُشارك مع أي طرف آخر. في المسائل الشخصية
            المعقدة يُرجى استفتاء دار الإفتاء أو عالم مؤهل.
          </p>
        </div>
      </section>

      {/* Question Input Box */}
      <section className="mt-6 rounded-2xl border border-[#E5E2DA] bg-white p-5 sm:p-7 dark:border-[#28332F] dark:bg-[#18201D]">
        <label
          htmlFor="ask-religion-input"
          className="block text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]"
        >
          اكتب سؤالك هنا
        </label>
        <textarea
          id="ask-religion-input"
          rows={4}
          maxLength={600}
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
            if (inputError) setInputError(null);
          }}
          placeholder="مثال: ما فضل بر الوالدين في القرآن والسنة؟ أو ما هي أحكام النون الساكنة والتنوين؟"
          className="mt-3 w-full resize-y rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] p-4 text-sm leading-7 text-[#1E2421] placeholder:text-[#7A847E] focus:border-[#1B5E4A] focus:outline-none dark:border-[#2E3B36] dark:bg-[#111614] dark:text-[#EDF1EE] dark:placeholder:text-[#6E7C74] dark:focus:border-[#4DA88A]"
        />

        {inputError && (
          <p role="alert" className="mt-2 text-xs font-medium text-red-700 dark:text-red-400">
            {inputError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#6B746F] tabular-nums dark:text-[#86948C]">
            {question.trim().length} / 600 حرف
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleSubmit()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#1B5E4A] px-6 text-sm font-semibold text-white cursor-pointer transition-colors hover:bg-[#144838] disabled:cursor-not-allowed disabled:opacity-65 dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>جاري البحث والتحقق...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>إرسال السؤال</span>
              </>
            )}
          </button>
        </div>

        {/* Sample Questions */}
        <div className="mt-5 border-t border-[#EAE7DF] pt-4 dark:border-[#25302C]">
          <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">أسئلة مقترحة للبدء:</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {SAMPLE_QUESTIONS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={loading}
                onClick={() => void handleSubmit(sample)}
                className="min-h-[36px] rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-3 py-1.5 text-xs text-[#333B37] cursor-pointer transition-colors hover:border-[#1B5E4A] hover:bg-[#EEF4F1] disabled:opacity-50 dark:border-[#2E3B36] dark:bg-[#111614] dark:text-[#CBD4CE] dark:hover:border-[#4DA88A] dark:hover:bg-[#192822]"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Loading State */}
      {loading && (
        <section
          role="status"
          aria-live="polite"
          className="mt-6 rounded-2xl border border-[#DFD9CB] bg-[#FAF8F3] p-6 text-center dark:border-[#2C3A34] dark:bg-[#141D19]"
        >
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
            جاري البحث في المكتبة الموثقة ثم التحقق من المصادر الرسمية...
          </p>
          <p className="mt-1 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
            تُجلب الآيات القرآنية بنصوصها الأصلية المعتمدة، ولا تُعرض أي روابط أو فيديوهات غير متحقَّق منها.
          </p>
        </section>
      )}

      {/* Structured Answer Display */}
      {!loading && activeAnswer && (
        <div className="mt-8 space-y-6">
          {/* 1 & 2: Short Answer + Simple Explanation */}
          <article className="rounded-2xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE7DF] pb-4 dark:border-[#25302C]">
              <div className="space-y-2">
                {confidenceStyle && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold ${confidenceStyle.className}`}
                  >
                    {activeAnswer.confidence === 'personal_referral' || activeAnswer.confidence === 'insufficient' ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{confidenceStyle.label}</span>
                  </span>
                )}
                <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                  {activeAnswer.question}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyAnswer()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3.5 text-xs font-medium text-[#1E2421] cursor-pointer transition-colors hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#111614] dark:text-[#EDF1EE] dark:hover:bg-[#222D28]"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                    <span>نسخ الإجابة</span>
                  </>
                )}
              </button>
            </div>

            {/* External search status note */}
            {activeAnswer.externalSearchNote && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#E7DCC4] bg-[#FAF7F2] px-4 py-2.5 text-xs leading-6 text-[#5A4B32] dark:border-[#3A3222] dark:bg-[#1E1C17] dark:text-[#C2B9A7]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
                <span>{activeAnswer.externalSearchNote}</span>
              </div>
            )}

            {/* Personal / Complex referral alert */}
            {activeAnswer.isPersonalComplex && (
              <div className="mt-4 rounded-xl border border-[#9C7A3C]/45 bg-[#FAF4E8] p-4 text-xs leading-7 text-[#705320] dark:border-[#C5A059]/45 dark:bg-[#282013] dark:text-[#E7CE98]">
                <p className="font-semibold">توجيه مهم في المسائل الشخصية والمعقدة:</p>
                <p className="mt-1">
                  هذا النوع من الأسئلة يرتبط بتفاصيل خاصة لا يجوز حسمها آليًا؛ يُرجى التواصل مباشرة مع جهة إفتاء رسمية
                  مثل دار الإفتاء المصرية أو مركز الأزهر العالمي للفتوى أو عالم مؤهل.
                </p>
              </div>
            )}

            {/* 1. Short Answer */}
            <div className="mt-6">
              <h3 className="text-sm font-bold text-[#1B5E4A] dark:text-[#7ED3B6]">١. الإجابة المختصرة</h3>
              <p className="mt-2 text-base font-medium leading-8 text-[#1E2421] dark:text-[#EDF1EE]">
                {activeAnswer.shortAnswer}
              </p>
            </div>

            {/* 2. Simple Explanation */}
            {activeAnswer.simpleExplanation && (
              <div className="mt-6 border-t border-[#EAE7DF] pt-5 dark:border-[#25302C]">
                <h3 className="text-sm font-bold text-[#1B5E4A] dark:text-[#7ED3B6]">٢. شرح مبسط</h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-8 text-[#3E4742] dark:text-[#CBD4CE]">
                  {activeAnswer.simpleExplanation}
                </p>
              </div>
            )}

            {/* Fiqh consensus / disagreement note */}
            {activeAnswer.fiqhNote && (
              <div className="mt-5 rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4 dark:border-[#28332F] dark:bg-[#131917]">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#9C7A3C] dark:text-[#DEC388]">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                  <span>بيان الإجماع والخلاف الفقهي</span>
                </p>
                <p className="mt-1.5 text-xs leading-7 text-[#4C5550] dark:text-[#A3B0A9]">{activeAnswer.fiqhNote}</p>
              </div>
            )}
          </article>

          {/* 3 & 4: Dedicated Sharia Evidence Section */}
          <section className="rounded-2xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-4 dark:border-[#25302C]">
              <BookOpen className="h-5 w-5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">الأدلة الشرعية</h2>
            </div>

            {/* Quran Evidence */}
            <div className="mt-5">
              <h3 className="text-sm font-bold text-[#1B5E4A] dark:text-[#7ED3B6]">٣. الأدلة من القرآن الكريم</h3>
              {activeAnswer.quranEvidence.length > 0 ? (
                <div className="mt-3 space-y-4">
                  {activeAnswer.quranEvidence.map((v) => (
                    <div
                      key={`${v.surahNumber}:${v.ayahNumber}`}
                      className="rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-5 dark:border-[#2C3A34] dark:bg-[#141D19]"
                    >
                      <p className="font-quran text-2xl leading-[2.1] text-[#1E2421] dark:text-[#EDF1EE]">
                        ﴿{v.text}﴾
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E2DA] pt-3 text-xs text-[#5A635E] dark:border-[#28332F] dark:text-[#9BA8A1]">
                        <span>
                          <strong className="text-[#9C7A3C] dark:text-[#DEC388]">
                            {v.surahName} — الآية {v.ayahNumber}
                          </strong>{' '}
                          · نص أصلي موثق ({v.sourceLabel})
                        </span>
                        {onOpenTafsir && (
                          <button
                            type="button"
                            onClick={() => onOpenTafsir(v.surahNumber, v.ayahNumber)}
                            className="font-medium text-[#1B5E4A] hover:underline cursor-pointer dark:text-[#7ED3B6]"
                          >
                            عرض التفسير
                          </button>
                        )}
                      </div>
                      {v.tafsirSnippet && (
                        <p className="mt-3 rounded-lg bg-white/80 p-3 text-xs leading-7 text-[#4C5550] dark:bg-[#111614]/70 dark:text-[#B4C0B9]">
                          <strong>{v.tafsirSourceName}:</strong> {v.tafsirSnippet}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs leading-6 text-[#6B746F] dark:text-[#86948C]">
                  لم تُرفق آية محددة مباشرة لهذا السؤال؛ يمكنك البحث في المصحف الشريف أو التفسير في أي وقت.
                </p>
              )}
            </div>

            {/* Hadith Evidence */}
            <div className="mt-6 border-t border-[#EAE7DF] pt-6 dark:border-[#25302C]">
              <h3 className="text-sm font-bold text-[#1B5E4A] dark:text-[#7ED3B6]">٤. الأدلة من السنة النبوية</h3>
              {activeAnswer.hadithEvidence.length > 0 ? (
                <div className="mt-3 space-y-4">
                  {activeAnswer.hadithEvidence.map((h, idx) => (
                    <div
                      key={`${h.bookName}-${h.hadithNumber ?? idx}-${idx}`}
                      className="rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-5 dark:border-[#28332F] dark:bg-[#131917]"
                    >
                      <p className="text-sm leading-8 text-[#1E2421] dark:text-[#EDF1EE]">«{h.text}»</p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#E5E2DA] pt-3 text-xs text-[#5A635E] dark:border-[#28332F] dark:text-[#9BA8A1]">
                        <span>
                          <strong className="text-[#1E2421] dark:text-[#EDF1EE]">المصدر:</strong> {h.bookName}
                        </span>
                        <span>
                          <strong className="text-[#1E2421] dark:text-[#EDF1EE]">الرقم:</strong>{' '}
                          {h.hadithNumber ? h.hadithNumber : 'غير متاح في المصدر'}
                        </span>
                        <span>
                          <strong className="text-[#1E2421] dark:text-[#EDF1EE]">الدرجة:</strong>{' '}
                          {h.grade ? `${h.grade}${h.gradeSource ? ` (${h.gradeSource})` : ''}` : 'غير مرفقة في المصدر — يُرجى التحقق من أهل العلم'}
                        </span>
                      </div>
                      {h.hasEmptyRefMarker && (
                        <p className="mt-2 rounded-lg border border-[#E7DCC4] bg-[#FAF7F2] px-3 py-2 text-[11px] leading-6 text-[#5A4B32] dark:border-[#3A3222] dark:bg-[#1E1C17] dark:text-[#C2B9A7]">
                          تنبيه توثيقي: وردت في نسخة المصدر علامة تخريج غير مرقّمة، وعُرض النص كما ورد تمامًا دون تخمين أي رقم حديث.
                        </p>
                      )}
                      {!h.verifiedFromLibrary && (
                        <p className="mt-2 text-[11px] text-[#7D5E24] dark:text-[#E5C98A]">
                          ملاحظة: منقول من مرجع خارجي؛ يُنصح بمطابقته على الطبعة المحققة أو قسم الأحاديث بالمنصة عند الاستدلال.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs leading-6 text-[#6B746F] dark:text-[#86948C]">
                  لا توجد أحاديث مرفقة متحقَّق منها مباشرة لهذا السؤال؛ ويمكنك البحث في قسم الأحاديث بالمنصة أو موسوعة الدرر السنية.
                </p>
              )}
            </div>

            {/* Verified Tajweed Lesson Matches */}
            {activeAnswer.tajweedMatches.length > 0 && (
              <div className="mt-6 border-t border-[#EAE7DF] pt-6 dark:border-[#25302C]">
                <h3 className="text-sm font-bold text-[#1B5E4A] dark:text-[#7ED3B6]">
                  مراجع مطابقة من دروس التجويد الموثقة
                </h3>
                <div className="mt-3 space-y-3">
                  {activeAnswer.tajweedMatches.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4 dark:border-[#28332F] dark:bg-[#131917]"
                    >
                      <p className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{t.title}</p>
                      <p className="mt-1 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">{t.summary}</p>
                      <ul className="mt-2 list-disc space-y-1 pr-5 text-xs leading-6 text-[#3E4742] dark:text-[#CBD4CE]">
                        {t.keyPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                      <p className="mt-2 text-[11px] text-[#9C7A3C] dark:text-[#DEC388]">المصدر: {t.sourceRef}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. Scholar Views */}
            {activeAnswer.scholarViews.length > 0 && (
              <div className="mt-6 border-t border-[#EAE7DF] pt-6 dark:border-[#25302C]">
                <h3 className="text-sm font-bold text-[#1B5E4A] dark:text-[#7ED3B6]">٥. أقوال العلماء</h3>
                <ul className="mt-3 list-disc space-y-2 pr-5 text-sm leading-7 text-[#3E4742] dark:text-[#CBD4CE]">
                  {activeAnswer.scholarViews.map((sv, i) => (
                    <li key={i}>{sv}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 6. Sources & References */}
          <section className="rounded-2xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-4 dark:border-[#25302C]">
              <ScrollText className="h-5 w-5 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                ٦. المصادر والمراجع المباشرة
              </h2>
            </div>

            {activeAnswer.sources.length > 0 && (
              <div className="mt-4 space-y-2.5">
                {activeAnswer.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4 transition-colors hover:border-[#1B5E4A] dark:border-[#28332F] dark:bg-[#131917] dark:hover:border-[#4DA88A]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{src.title}</p>
                      <p className="mt-0.5 text-xs text-[#9C7A3C] dark:text-[#DEC388]">{src.siteName}</p>
                      {src.note && (
                        <p className="mt-1 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">{src.note}</p>
                      )}
                    </div>
                    <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}

            <div className="mt-5">
              <p className="text-xs font-semibold text-[#5A635E] dark:text-[#9BA8A1]">
                {activeAnswer.sources.length > 0
                  ? 'ابحث أيضًا مباشرة في الجهات الرسمية المعتمدة:'
                  : 'روابط بحث مباشرة في المصادر الرسمية المعتمدة لسؤالك:'}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {OFFICIAL_FATWA_REFERRAL_SITES.map((site) => (
                  <a
                    key={site.id}
                    href={buildOfficialSearchUrl(site, activeAnswer.question)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4 transition-colors hover:border-[#9C7A3C] dark:border-[#28332F] dark:bg-[#131917] dark:hover:border-[#C5A059]"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#DEC388]">{site.categoryAr}</p>
                      <p className="mt-1 text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{site.nameAr}</p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#1B5E4A] dark:text-[#7ED3B6]">
                      <span>بحث في الموقع الرسمي</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </section>

          {/* 7. Verified Scholar Videos */}
          <section className="rounded-2xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <div className="flex items-center gap-2 border-b border-[#EAE7DF] pb-4 dark:border-[#25302C]">
              <Video className="h-5 w-5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                ٧. فيديوهات العلماء والمؤسسات الرسمية
              </h2>
            </div>

            {activeAnswer.videos.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {activeAnswer.videos.map((vid) => (
                  <a
                    key={vid.videoId}
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-5 transition-colors hover:border-[#1B5E4A] dark:border-[#28332F] dark:bg-[#131917] dark:hover:border-[#4DA88A]"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#DEC388]">{vid.channelName}</p>
                      <p className="mt-1.5 text-sm font-semibold leading-7 text-[#1E2421] dark:text-[#EDF1EE]">
                        {vid.title}
                      </p>
                      {vid.scholarLabel && (
                        <p className="mt-1 text-xs text-[#5A635E] dark:text-[#9BA8A1]">{vid.scholarLabel}</p>
                      )}
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E4A] dark:text-[#7ED3B6]">
                      <span>مشاهدة على YouTube</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-xs leading-7 text-[#5A635E] dark:text-[#9BA8A1]">
                لم تتوفر مقاطع فيديو متحقَّق من وجودها وصلتها المباشرة بهذا السؤال من القنوات الرسمية المعتمدة حاليًا.
                حرصًا على الأمانة العلمية، لا يعرض القسم أي روابط فيديو غير متحقَّق منها.
              </p>
            )}
          </section>

          {/* Fixed Scholarly Disclaimer */}
          <p className="rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-xs leading-7 text-[#4C5550] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#C2B9A7]">
            <strong>تنويه:</strong> {activeAnswer.disclaimer}
          </p>
        </div>
      )}

      {/* Trusted Sites Overview (when no active answer yet) */}
      {!loading && !activeAnswer && (
        <section className="mt-8 rounded-2xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
          <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
            المصادر المعتمدة التي يعتمد عليها القسم
          </h2>
          <p className="mt-1.5 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">
            يبحث القسم أولًا في المكتبة الموثقة داخل المنصة (القرآن، التفسير، الحديث، التجويد)، ولا يقبل خارجيًا إلا
            روابط الجهات الرسمية المعروفة مثل:
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TRUSTED_OFFICIAL_SITES.slice(0, 6).map((site) => (
              <a
                key={site.id}
                href={site.homepageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4 transition-colors hover:border-[#1B5E4A] dark:border-[#28332F] dark:bg-[#131917] dark:hover:border-[#4DA88A]"
              >
                <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#DEC388]">{site.categoryAr}</p>
                <p className="mt-1 text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{site.nameAr}</p>
                <p className="mt-1 text-xs leading-6 text-[#5A635E] dark:text-[#9BA8A1]">{site.descriptionAr}</p>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Question History (Local, private, clearable) */}
      <section className="mt-8 rounded-2xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE7DF] pb-4 dark:border-[#25302C]">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#9C7A3C] dark:text-[#C5A059]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              سجل الأسئلة السابقة
            </h2>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-medium text-red-700 cursor-pointer transition-colors hover:bg-red-50 dark:border-red-900/50 dark:text-red-300 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>مسح السجل</span>
            </button>
          )}
        </div>

        {history.length > 0 ? (
          <div className="mt-4 divide-y divide-[#EAE7DF] dark:divide-[#25302C]">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setQuestion(item.question);
                  setActiveAnswer(item.answer);
                  setCopied(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex w-full items-center justify-between gap-3 py-3 text-right cursor-pointer transition-colors hover:text-[#1B5E4A] dark:hover:text-[#7ED3B6]"
              >
                <span className="text-sm font-medium">{item.question}</span>
                <span className="shrink-0 text-xs text-[#6B746F] dark:text-[#86948C]">
                  {CONFIDENCE_META[item.answer.confidence].label}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#6B746F] dark:text-[#86948C]">
            لا توجد أسئلة سابقة محفوظة. تُحفظ أسئلتك على جهازك فقط لخصوصيتك ويمكنك مسحها في أي وقت.
          </p>
        )}
      </section>
    </div>
  );
}
