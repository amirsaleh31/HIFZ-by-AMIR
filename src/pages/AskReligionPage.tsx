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
      'border-[#12694D]/35 bg-[#EAF1F8] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#132540] dark:text-[#A3DCC7]',
  },
  grounded_external: {
    label: 'مؤيّد بمصادر رسمية متحقَّق منها',
    className:
      'border-[#12694D]/35 bg-[#EAF1F8] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#132540] dark:text-[#A3DCC7]',
  },
  personal_referral: {
    label: 'مسألة شخصية — يُرجى سؤال جهة إفتاء رسمية',
    className:
      'border-[#9A6E1B]/45 bg-[#FAF4E8] text-[#705320] dark:border-[#E0BC6D]/45 dark:bg-[#282013] dark:text-[#E7CE98]',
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
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] bg-white px-3.5 text-xs font-medium text-[#333B37] cursor-pointer transition-colors hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:bg-[#0E1C31] dark:text-[#D2DCE9] dark:hover:bg-[#172B49]"
      >
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
        <span>العودة إلى الصفحة الرئيسية</span>
      </button>

      {/* Page Hero */}
      <section className="mt-5 rounded-2xl border border-[#DFD9CB] bg-[#FAF8F3] p-6 sm:p-8 dark:border-[#2C3A34] dark:bg-[#141D19]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6E1B] dark:text-[#E9CD8C]">
              <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />
              <span>مجاني بالكامل · بدون إعلانات · بضوابط الأمانة العلمية</span>
            </p>
            <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.55] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
              اسأل عن دينك
            </h1>
            <p className="mt-2 text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">
              اسأل عن أي أمر في دينك، واعرف الإجابة من القرآن والسنة ومصادر أهل العلم الموثوقة. يبحث القسم أولًا في
              المكتبة الموثقة داخل المنصة، ثم يتحقق من المواقع الرسمية المعتمدة عند توفر الاتصال بالإنترنت.
            </p>
          </div>
          {!isOnline && (
            <div
              role="status"
              className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-[#FAF4E8] px-3 py-2 text-xs font-medium text-[#7D5E24] dark:border-amber-800/60 dark:bg-[#282217] dark:text-[#F0D89C]"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>دون اتصال — بحث محلي فقط</span>
            </div>
          )}
        </div>

        {/* Scholarly Safeguards */}
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#D9CFC0] bg-white px-4 py-3 text-xs leading-6 text-[#3E5168] dark:border-[#3D3628] dark:bg-[#0E1C31] dark:text-[#B3C2D6]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <p>
            <strong>ضوابط الأمانة العلمية:</strong> لا يُعدّ هذا القسم فتوى شرعية مستقلة، وتُعرض الآيات القرآنية بنصوصها
            الأصلية الموثقة دون تغيير، كما تُحفظ أسئلتك على جهازك فقط ولا تُشارك مع أي طرف آخر. في المسائل الشخصية
            المعقدة يُرجى استفتاء دار الإفتاء أو عالم مؤهل.
          </p>
        </div>
      </section>

      {/* Question Input Box */}
      <section className="mt-6 rounded-2xl border border-[#DCE3EE] bg-white p-5 sm:p-7 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <label
          htmlFor="ask-religion-input"
          className="block text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]"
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
          className="mt-3 w-full resize-y rounded-xl border border-[#C5D0E0] bg-[#F0F4FA] p-4 text-sm leading-7 text-[#0D1B2E] placeholder:text-[#7A847E] focus:border-[#12694D] focus:outline-none dark:border-[#2B4469] dark:bg-[#07111F] dark:text-[#F1F5FA] dark:placeholder:text-[#6E7C74] dark:focus:border-[#5CC4A0]"
        />

        {inputError && (
          <p role="alert" className="mt-2 text-xs font-medium text-red-700 dark:text-red-400">
            {inputError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#5A6E85] tabular-nums dark:text-[#8398B5]">
            {question.trim().length} / 600 حرف
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleSubmit()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#12694D] px-6 text-sm font-semibold text-white cursor-pointer transition-colors hover:bg-[#0D523C] disabled:cursor-not-allowed disabled:opacity-65 dark:bg-[#1B7D5D] dark:hover:bg-[#266852]"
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
        <div className="mt-5 border-t border-[#E4EAF3] pt-4 dark:border-[#182942]">
          <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">أسئلة مقترحة للبدء:</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {SAMPLE_QUESTIONS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={loading}
                onClick={() => void handleSubmit(sample)}
                className="min-h-[36px] rounded-lg border border-[#C5D0E0] bg-[#F0F4FA] px-3 py-1.5 text-xs text-[#333B37] cursor-pointer transition-colors hover:border-[#12694D] hover:bg-[#EAF1F8] disabled:opacity-50 dark:border-[#2B4469] dark:bg-[#07111F] dark:text-[#D2DCE9] dark:hover:border-[#5CC4A0] dark:hover:bg-[#132540]"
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
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
            جاري البحث في المكتبة الموثقة ثم التحقق من المصادر الرسمية...
          </p>
          <p className="mt-1 text-xs text-[#52667D] dark:text-[#94A9C4]">
            تُجلب الآيات القرآنية بنصوصها الأصلية المعتمدة، ولا تُعرض أي روابط أو فيديوهات غير متحقَّق منها.
          </p>
        </section>
      )}

      {/* Structured Answer Display */}
      {!loading && activeAnswer && (
        <div className="mt-8 space-y-6">
          {/* 1 & 2: Short Answer + Simple Explanation */}
          <article className="rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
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
                <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  {activeAnswer.question}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyAnswer()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] bg-white px-3.5 text-xs font-medium text-[#0D1B2E] cursor-pointer transition-colors hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:bg-[#07111F] dark:text-[#F1F5FA] dark:hover:bg-[#172B49]"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                    <span>نسخ الإجابة</span>
                  </>
                )}
              </button>
            </div>

            {/* External search status note */}
            {activeAnswer.externalSearchNote && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#E7DCC4] bg-[#FAF7F2] px-4 py-2.5 text-xs leading-6 text-[#5A4B32] dark:border-[#3A3222] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
                <span>{activeAnswer.externalSearchNote}</span>
              </div>
            )}

            {/* Personal / Complex referral alert */}
            {activeAnswer.isPersonalComplex && (
              <div className="mt-4 rounded-xl border border-[#9A6E1B]/45 bg-[#FAF4E8] p-4 text-xs leading-7 text-[#705320] dark:border-[#E0BC6D]/45 dark:bg-[#282013] dark:text-[#E7CE98]">
                <p className="font-semibold">توجيه مهم في المسائل الشخصية والمعقدة:</p>
                <p className="mt-1">
                  هذا النوع من الأسئلة يرتبط بتفاصيل خاصة لا يجوز حسمها آليًا؛ يُرجى التواصل مباشرة مع جهة إفتاء رسمية
                  مثل دار الإفتاء المصرية أو مركز الأزهر العالمي للفتوى أو عالم مؤهل.
                </p>
              </div>
            )}

            {/* 1. Short Answer */}
            <div className="mt-6">
              <h3 className="text-sm font-bold text-[#12694D] dark:text-[#7FD6B8]">١. الإجابة المختصرة</h3>
              <p className="mt-2 text-base font-medium leading-8 text-[#0D1B2E] dark:text-[#F1F5FA]">
                {activeAnswer.shortAnswer}
              </p>
            </div>

            {/* 2. Simple Explanation */}
            {activeAnswer.simpleExplanation && (
              <div className="mt-6 border-t border-[#E4EAF3] pt-5 dark:border-[#182942]">
                <h3 className="text-sm font-bold text-[#12694D] dark:text-[#7FD6B8]">٢. شرح مبسط</h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-8 text-[#2B3F56] dark:text-[#D2DCE9]">
                  {activeAnswer.simpleExplanation}
                </p>
              </div>
            )}

            {/* Fiqh consensus / disagreement note */}
            {activeAnswer.fiqhNote && (
              <div className="mt-5 rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-4 dark:border-[#1F3350] dark:bg-[#0B1728]">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#9A6E1B] dark:text-[#E9CD8C]">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                  <span>بيان الإجماع والخلاف الفقهي</span>
                </p>
                <p className="mt-1.5 text-xs leading-7 text-[#3E5168] dark:text-[#B8C7DB]">{activeAnswer.fiqhNote}</p>
              </div>
            )}
          </article>

          {/* 3 & 4: Dedicated Sharia Evidence Section */}
          <section className="rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-center gap-2 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
              <BookOpen className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">الأدلة الشرعية</h2>
            </div>

            {/* Quran Evidence */}
            <div className="mt-5">
              <h3 className="text-sm font-bold text-[#12694D] dark:text-[#7FD6B8]">٣. الأدلة من القرآن الكريم</h3>
              {activeAnswer.quranEvidence.length > 0 ? (
                <div className="mt-3 space-y-4">
                  {activeAnswer.quranEvidence.map((v) => (
                    <div
                      key={`${v.surahNumber}:${v.ayahNumber}`}
                      className="rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] p-5 dark:border-[#2C3A34] dark:bg-[#141D19]"
                    >
                      <p className="font-quran text-2xl leading-[2.1] text-[#0D1B2E] dark:text-[#F1F5FA]">
                        ﴿{v.text}﴾
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE3EE] pt-3 text-xs text-[#52667D] dark:border-[#1F3350] dark:text-[#94A9C4]">
                        <span>
                          <strong className="text-[#9A6E1B] dark:text-[#E9CD8C]">
                            {v.surahName} — الآية {v.ayahNumber}
                          </strong>{' '}
                          · نص أصلي موثق ({v.sourceLabel})
                        </span>
                        {onOpenTafsir && (
                          <button
                            type="button"
                            onClick={() => onOpenTafsir(v.surahNumber, v.ayahNumber)}
                            className="font-medium text-[#12694D] hover:underline cursor-pointer dark:text-[#7FD6B8]"
                          >
                            عرض التفسير
                          </button>
                        )}
                      </div>
                      {v.tafsirSnippet && (
                        <p className="mt-3 rounded-lg bg-white/80 p-3 text-xs leading-7 text-[#3E5168] dark:bg-[#07111F]/70 dark:text-[#B4C0B9]">
                          <strong>{v.tafsirSourceName}:</strong> {v.tafsirSnippet}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs leading-6 text-[#5A6E85] dark:text-[#8398B5]">
                  لم تُرفق آية محددة مباشرة لهذا السؤال؛ يمكنك البحث في المصحف الشريف أو التفسير في أي وقت.
                </p>
              )}
            </div>

            {/* Hadith Evidence */}
            <div className="mt-6 border-t border-[#E4EAF3] pt-6 dark:border-[#182942]">
              <h3 className="text-sm font-bold text-[#12694D] dark:text-[#7FD6B8]">٤. الأدلة من السنة النبوية</h3>
              {activeAnswer.hadithEvidence.length > 0 ? (
                <div className="mt-3 space-y-4">
                  {activeAnswer.hadithEvidence.map((h, idx) => (
                    <div
                      key={`${h.bookName}-${h.hadithNumber ?? idx}-${idx}`}
                      className="rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-5 dark:border-[#1F3350] dark:bg-[#0B1728]"
                    >
                      <p className="text-sm leading-8 text-[#0D1B2E] dark:text-[#F1F5FA]">«{h.text}»</p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#DCE3EE] pt-3 text-xs text-[#52667D] dark:border-[#1F3350] dark:text-[#94A9C4]">
                        <span>
                          <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">المصدر:</strong> {h.bookName}
                        </span>
                        <span>
                          <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">الرقم:</strong>{' '}
                          {h.hadithNumber ? h.hadithNumber : 'غير متاح في المصدر'}
                        </span>
                        <span>
                          <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">الدرجة:</strong>{' '}
                          {h.grade ? `${h.grade}${h.gradeSource ? ` (${h.gradeSource})` : ''}` : 'غير مرفقة في المصدر — يُرجى التحقق من أهل العلم'}
                        </span>
                      </div>
                      {h.hasEmptyRefMarker && (
                        <p className="mt-2 rounded-lg border border-[#E7DCC4] bg-[#FAF7F2] px-3 py-2 text-[11px] leading-6 text-[#5A4B32] dark:border-[#3A3222] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
                          تنبيه توثيقي: وردت في نسخة المصدر علامة تخريج غير مرقّمة، وعُرض النص كما ورد تمامًا دون تخمين أي رقم حديث.
                        </p>
                      )}
                      {!h.verifiedFromLibrary && (
                        <p className="mt-2 text-[11px] text-[#7D5E24] dark:text-[#F0D89C]">
                          ملاحظة: منقول من مرجع خارجي؛ يُنصح بمطابقته على الطبعة المحققة أو قسم الأحاديث بالمنصة عند الاستدلال.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs leading-6 text-[#5A6E85] dark:text-[#8398B5]">
                  لا توجد أحاديث مرفقة متحقَّق منها مباشرة لهذا السؤال؛ ويمكنك البحث في قسم الأحاديث بالمنصة أو موسوعة الدرر السنية.
                </p>
              )}
            </div>

            {/* Verified Tajweed Lesson Matches */}
            {activeAnswer.tajweedMatches.length > 0 && (
              <div className="mt-6 border-t border-[#E4EAF3] pt-6 dark:border-[#182942]">
                <h3 className="text-sm font-bold text-[#12694D] dark:text-[#7FD6B8]">
                  مراجع مطابقة من دروس التجويد الموثقة
                </h3>
                <div className="mt-3 space-y-3">
                  {activeAnswer.tajweedMatches.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-4 dark:border-[#1F3350] dark:bg-[#0B1728]"
                    >
                      <p className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{t.title}</p>
                      <p className="mt-1 text-xs leading-6 text-[#3E5168] dark:text-[#B8C7DB]">{t.summary}</p>
                      <ul className="mt-2 list-disc space-y-1 pr-5 text-xs leading-6 text-[#2B3F56] dark:text-[#D2DCE9]">
                        {t.keyPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                      <p className="mt-2 text-[11px] text-[#9A6E1B] dark:text-[#E9CD8C]">المصدر: {t.sourceRef}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. Scholar Views */}
            {activeAnswer.scholarViews.length > 0 && (
              <div className="mt-6 border-t border-[#E4EAF3] pt-6 dark:border-[#182942]">
                <h3 className="text-sm font-bold text-[#12694D] dark:text-[#7FD6B8]">٥. أقوال العلماء</h3>
                <ul className="mt-3 list-disc space-y-2 pr-5 text-sm leading-7 text-[#2B3F56] dark:text-[#D2DCE9]">
                  {activeAnswer.scholarViews.map((sv, i) => (
                    <li key={i}>{sv}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 6. Sources & References */}
          <section className="rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-center gap-2 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
              <ScrollText className="h-5 w-5 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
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
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-4 transition-colors hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0B1728] dark:hover:border-[#5CC4A0]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{src.title}</p>
                      <p className="mt-0.5 text-xs text-[#9A6E1B] dark:text-[#E9CD8C]">{src.siteName}</p>
                      {src.note && (
                        <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">{src.note}</p>
                      )}
                    </div>
                    <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}

            <div className="mt-5">
              <p className="text-xs font-semibold text-[#52667D] dark:text-[#94A9C4]">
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
                    className="flex flex-col justify-between rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-4 transition-colors hover:border-[#9A6E1B] dark:border-[#1F3350] dark:bg-[#0B1728] dark:hover:border-[#E0BC6D]"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#E9CD8C]">{site.categoryAr}</p>
                      <p className="mt-1 text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{site.nameAr}</p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#12694D] dark:text-[#7FD6B8]">
                      <span>بحث في الموقع الرسمي</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </section>

          {/* 7. Verified Scholar Videos */}
          <section className="rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <div className="flex items-center gap-2 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
              <Video className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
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
                    className="flex flex-col justify-between rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-5 transition-colors hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0B1728] dark:hover:border-[#5CC4A0]"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#E9CD8C]">{vid.channelName}</p>
                      <p className="mt-1.5 text-sm font-semibold leading-7 text-[#0D1B2E] dark:text-[#F1F5FA]">
                        {vid.title}
                      </p>
                      {vid.scholarLabel && (
                        <p className="mt-1 text-xs text-[#52667D] dark:text-[#94A9C4]">{vid.scholarLabel}</p>
                      )}
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#12694D] dark:text-[#7FD6B8]">
                      <span>مشاهدة على YouTube</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-xs leading-7 text-[#52667D] dark:text-[#94A9C4]">
                لم تتوفر مقاطع فيديو متحقَّق من وجودها وصلتها المباشرة بهذا السؤال من القنوات الرسمية المعتمدة حاليًا.
                حرصًا على الأمانة العلمية، لا يعرض القسم أي روابط فيديو غير متحقَّق منها.
              </p>
            )}
          </section>

          {/* Fixed Scholarly Disclaimer */}
          <p className="rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-xs leading-7 text-[#3E5168] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#B3C2D6]">
            <strong>تنويه:</strong> {activeAnswer.disclaimer}
          </p>
        </div>
      )}

      {/* Trusted Sites Overview (when no active answer yet) */}
      {!loading && !activeAnswer && (
        <section className="mt-8 rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
          <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
            المصادر المعتمدة التي يعتمد عليها القسم
          </h2>
          <p className="mt-1.5 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">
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
                className="rounded-xl border border-[#DCE3EE] bg-[#F0F4FA] p-4 transition-colors hover:border-[#12694D] dark:border-[#1F3350] dark:bg-[#0B1728] dark:hover:border-[#5CC4A0]"
              >
                <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#E9CD8C]">{site.categoryAr}</p>
                <p className="mt-1 text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{site.nameAr}</p>
                <p className="mt-1 text-xs leading-6 text-[#52667D] dark:text-[#94A9C4]">{site.descriptionAr}</p>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Question History (Local, private, clearable) */}
      <section className="mt-8 rounded-2xl border border-[#DCE3EE] bg-white p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EAF3] pb-4 dark:border-[#182942]">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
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
          <div className="mt-4 divide-y divide-[#E4EAF3] dark:divide-[#182942]">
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
                className="flex w-full items-center justify-between gap-3 py-3 text-right cursor-pointer transition-colors hover:text-[#12694D] dark:hover:text-[#7FD6B8]"
              >
                <span className="text-sm font-medium">{item.question}</span>
                <span className="shrink-0 text-xs text-[#5A6E85] dark:text-[#8398B5]">
                  {CONFIDENCE_META[item.answer.confidence].label}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#5A6E85] dark:text-[#8398B5]">
            لا توجد أسئلة سابقة محفوظة. تُحفظ أسئلتك على جهازك فقط لخصوصيتك ويمكنك مسحها في أي وقت.
          </p>
        )}
      </section>
    </div>
  );
}
