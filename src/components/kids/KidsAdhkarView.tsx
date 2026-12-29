import { ExternalLink, Heart, RotateCcw, ShieldCheck, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { ADHKAR_CATEGORIES } from '../../data/kidsMannersAndAdhkar';
import { isAllowedOfficialUrl } from '../../data/trustedIslamicSources';
import type { EnrichedKidsAdhkarItem } from '../../lib/dhikr-journey';
import type { AdhkarItem } from '../../types/kids';
import type { AppRoute } from '../../types/navigation';
import { QuranAyahReference } from './QuranAyahReference';

interface KidsAdhkarViewProps {
  items: EnrichedKidsAdhkarItem[];
  favoriteAdhkar: string[];
  adhkarCounts: Record<string, number>;
  onToggleFavorite: (id: string) => void;
  onCompleteDhikr: (item: AdhkarItem) => void;
  onNavigate: (route: AppRoute) => void;
}

export function KidsAdhkarView({
  items,
  favoriteAdhkar,
  adhkarCounts,
  onToggleFavorite,
  onCompleteDhikr,
  onNavigate,
}: KidsAdhkarViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sessionCounts, setSessionCounts] = useState<Record<string, number>>({});
  const [openMeanings, setOpenMeanings] = useState<Record<string, boolean>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [recentPraise, setRecentPraise] = useState<string | null>(null);

  const sourceList = items;
  const visibleItems =
    selectedCategory === 'all'
      ? sourceList
      : selectedCategory === 'favorites'
        ? sourceList.filter((item) => favoriteAdhkar.includes(item.id))
        : sourceList.filter((item) => item.categoryId === selectedCategory);

  const handleTapCount = (item: AdhkarItem) => {
    const current = sessionCounts[item.id] || 0;
    const next = current + 1;
    if (next >= item.repeatCount) {
      setSessionCounts((prev) => ({ ...prev, [item.id]: 0 }));
      setRecentPraise(`ما شاء الله! أتممت «${item.title}» وحصلت على نجمة ذكر.`);
      onCompleteDhikr(item);
    } else {
      setSessionCounts((prev) => ({ ...prev, [item.id]: next }));
      setRecentPraise(null);
    }
  };

  const handleResetCounter = (id: string) => {
    setSessionCounts((prev) => ({ ...prev, [id]: 0 }));
  };

  const handleToggleSpeech = (item: AdhkarItem) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === item.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.88;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(item.id);
    window.speechSynthesis.speak(utterance);
  };

  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
          مكتبة الأذكار والأدعية المأثورة
        </h2>
        <p className="mt-2 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          تُعرض هنا الأذكار الموثقة من القرآن الكريم (بنص Tanzil v1.1 المطابق) والسنة الثابتة تلقائيًا مع المصدر والراوي
          والدرجة ورابط التحقق. أما العناصر المختلف فيها أو غير المتحقَّق منها فتُحجب عن العرض العام.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-medium cursor-pointer transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                : 'border border-[#C5D0E0] bg-[#F5F7FB] text-[#2B3F56] hover:bg-[#ECEAE3] dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#C5D3E4]'
            }`}
          >
            الكل ({sourceList.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedCategory('favorites')}
            className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3.5 text-xs font-medium cursor-pointer transition-colors ${
              selectedCategory === 'favorites'
                ? 'bg-[#9A6E1B] text-white dark:bg-[#B28E4C]'
                : 'border border-[#C5D0E0] bg-[#F5F7FB] text-[#2B3F56] hover:bg-[#ECEAE3] dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#C5D3E4]'
            }`}
          >
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>المفضلة ({favoriteAdhkar.length})</span>
          </button>
          {ADHKAR_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`min-h-[36px] rounded-lg px-3.5 text-xs font-medium cursor-pointer transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-[#12694D] text-white dark:bg-[#1B7D5D]'
                  : 'border border-[#C5D0E0] bg-[#F5F7FB] text-[#2B3F56] hover:bg-[#ECEAE3] dark:border-[#2B4469] dark:bg-[#0B1728] dark:text-[#C5D3E4]'
              }`}
            >
              {cat.title}
            </button>
          ))}
        </div>
      </div>

      {recentPraise && (
        <div className="flex items-center gap-2 rounded-xl border border-[#12694D]/30 bg-[#EAF1F8] px-4 py-3 text-sm text-[#0D523C] dark:border-[#5CC4A0]/30 dark:bg-[#172822] dark:text-[#A8DFCA]">
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{recentPraise}</span>
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-[#DCE3EE] bg-white p-8 text-center text-sm text-[#52667D] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#94A9C4]">
          لا توجد أذكار في هذه القائمة بعد. أضف أذكارك المفضلة بالضغط على زر القلب.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleItems.map((item) => {
            const isFav = favoriteAdhkar.includes(item.id);
            const currentCount = sessionCounts[item.id] || 0;
            const totalDone = adhkarCounts[item.id] || 0;
            const showMeaning = Boolean(openMeanings[item.id]);
            const v = item.verification;
            const safeUrl = v && isAllowedOfficialUrl(v.verificationUrl) ? v.verificationUrl : null;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-[#DCE3EE] bg-white p-5 dark:border-[#1F3350] dark:bg-[#0E1C31]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{item.title}</h3>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#7A5411] dark:text-[#E9CD8C]">
                        <span>{v?.gradeAr ?? item.gradeLabel}</span>
                        <span>·</span>
                        <span>التكرار: {item.repeatCount}</span>
                      </p>
                      {item.publishState === 'auto_published' && (
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded bg-[#EAF4EF] px-2 py-0.5 text-[10px] font-semibold text-[#0D523C] dark:bg-[#172B24] dark:text-[#A7DEC9]">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          <span>{v?.status === 'auto_published_quran' ? 'منشور تلقائيًا · قرآن كريم' : 'منشور تلقائيًا · حديث موثق'}</span>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
                        isFav
                          ? 'border-[#9A6E1B] bg-[#FAF3E6] text-[#9A6E1B] dark:border-[#C7A667] dark:bg-[#2A2419] dark:text-[#E9CD8C]'
                          : 'border-[#DCE3EE] text-[#52667D] hover:bg-[#F5F7FB] dark:border-[#1F3350] dark:text-[#94A9C4]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} aria-hidden="true" />
                    </button>
                  </div>

                  {item.quranRef ? (
                    <div className="mt-3">
                      <QuranAyahReference quranRef={item.quranRef} onNavigate={onNavigate} compact />
                    </div>
                  ) : (
                    <p className="mt-3 rounded-xl border border-[#E4EAF3] bg-[#FAF8F3] p-4 font-editorial text-xl leading-[2] text-[#0D1B2E] dark:border-[#26322D] dark:bg-[#131B17] dark:text-[#F1F5FA]">
                      {item.text}
                    </p>
                  )}

                  {showMeaning && (
                    <p className="mt-3 rounded-lg bg-[#F5F7FB] px-3.5 py-2.5 text-xs leading-6 text-[#3E5168] dark:bg-[#0B1728] dark:text-[#B8C7DB]">
                      <strong className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">المعنى المبسط:</strong>{' '}
                      {item.simpleMeaning}
                    </p>
                  )}

                  <div className="mt-3 space-y-1 rounded-lg border border-[#E4EAF3] bg-[#F8FAFC] p-3 text-[11px] leading-5 text-[#455A72] dark:border-[#1F3350] dark:bg-[#0B1728] dark:text-[#A9BCD4]">
                    <p>
                      <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">المصدر والكتاب:</strong>{' '}
                      {v?.sourceBookAr ?? item.sourceRef}
                    </p>
                    {v?.referenceNumberAr && (
                      <p>
                        <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">الرقم / الموضع:</strong>{' '}
                        {v.referenceNumberAr}
                      </p>
                    )}
                    {v?.narratorAr && (
                      <p>
                        <strong className="text-[#0D1B2E] dark:text-[#F1F5FA]">الراوي:</strong> {v.narratorAr}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <span>
                        مرات الإتمام: <span className="tabular-nums font-semibold">{totalDone}</span>
                      </span>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#12694D] hover:underline dark:text-[#7FD6B8]"
                        >
                          <span>التحقق من المصدر ({v?.verificationSourceNameAr})</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E4EAF3] pt-3.5 dark:border-[#182942]">
                  <button
                    type="button"
                    onClick={() => handleTapCount(item)}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#12694D] px-3 text-xs font-medium text-white cursor-pointer hover:bg-[#0D523C] dark:bg-[#1B7D5D]"
                  >
                    <span>قرأته</span>
                    <span className="tabular-nums">
                      ({currentCount}/{item.repeatCount})
                    </span>
                  </button>

                  {currentCount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleResetCounter(item.id)}
                      aria-label="تصفير العداد"
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-[#C5D0E0] text-[#52667D] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#94A9C4]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setOpenMeanings((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                    className="min-h-[38px] rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium text-[#2B3F56] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#C5D3E4]"
                  >
                    {showMeaning ? 'إخفاء المعنى' : 'المعنى'}
                  </button>

                  {canSpeak && !item.quranRef && (
                    <button
                      type="button"
                      onClick={() => handleToggleSpeech(item)}
                      title="استماع مساعد بقراءة المتصفح"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#C5D0E0] px-3 text-xs font-medium text-[#2B3F56] cursor-pointer hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#C5D3E4]"
                    >
                      {speakingId === item.id ? (
                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{speakingId === item.id ? 'إيقاف' : 'استماع'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
