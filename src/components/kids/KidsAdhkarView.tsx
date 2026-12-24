import { Heart, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { ADHKAR_CATEGORIES, ADHKAR_ITEMS } from '../../data/kidsMannersAndAdhkar';
import type { AdhkarItem } from '../../types/kids';
import type { AppRoute } from '../../types/navigation';
import { QuranAyahReference } from './QuranAyahReference';

interface KidsAdhkarViewProps {
  items?: AdhkarItem[];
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

  const sourceList = items ?? ADHKAR_ITEMS;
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
      <div className="rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]">
        <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
          مكتبة الأذكار والأدعية المأثورة
        </h2>
        <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
          أذكار وأدعية من القرآن الكريم والسنة الصحيحة، مع عداد تكرار مريح ومعنى مبسط. زر الاستماع يستخدم قراءة
          المتصفح الصوتية كمساعد تدريبي فقط وليس تلاوة مسجلة لقارئ.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-medium cursor-pointer transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#1B5E4A] text-white dark:bg-[#2F7D63]'
                : 'border border-[#D4CFC3] bg-[#F7F6F2] text-[#3E4742] hover:bg-[#ECEAE3] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#C5CFC9]'
            }`}
          >
            الكل ({ADHKAR_ITEMS.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedCategory('favorites')}
            className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3.5 text-xs font-medium cursor-pointer transition-colors ${
              selectedCategory === 'favorites'
                ? 'bg-[#9C7A3C] text-white dark:bg-[#B28E4C]'
                : 'border border-[#D4CFC3] bg-[#F7F6F2] text-[#3E4742] hover:bg-[#ECEAE3] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#C5CFC9]'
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
                  ? 'bg-[#1B5E4A] text-white dark:bg-[#2F7D63]'
                  : 'border border-[#D4CFC3] bg-[#F7F6F2] text-[#3E4742] hover:bg-[#ECEAE3] dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#C5CFC9]'
              }`}
            >
              {cat.title}
            </button>
          ))}
        </div>
      </div>

      {recentPraise && (
        <div className="flex items-center gap-2 rounded-xl border border-[#1B5E4A]/30 bg-[#EEF4F1] px-4 py-3 text-sm text-[#144838] dark:border-[#4DA88A]/30 dark:bg-[#172822] dark:text-[#A8DFCA]">
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{recentPraise}</span>
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-8 text-center text-sm text-[#5A635E] dark:border-[#28332F] dark:bg-[#18201D] dark:text-[#9BA8A1]">
          لا توجد أذكار في هذه القائمة بعد. أضف أذكارك المفضلة بالضغط على زر القلب.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleItems.map((item) => {
            const isFav = favoriteAdhkar.includes(item.id);
            const currentCount = sessionCounts[item.id] || 0;
            const totalDone = adhkarCounts[item.id] || 0;
            const showMeaning = Boolean(openMeanings[item.id]);

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-white p-5 dark:border-[#28332F] dark:bg-[#18201D]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{item.title}</h3>
                      <p className="mt-0.5 text-[11px] text-[#7D602B] dark:text-[#DEC388]">
                        {item.gradeLabel} · التكرار: {item.repeatCount}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
                        isFav
                          ? 'border-[#9C7A3C] bg-[#FAF3E6] text-[#9C7A3C] dark:border-[#C7A667] dark:bg-[#2A2419] dark:text-[#DEC388]'
                          : 'border-[#E5E2DA] text-[#5A635E] hover:bg-[#F7F6F2] dark:border-[#28332F] dark:text-[#9BA8A1]'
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
                    <p className="mt-3 rounded-xl border border-[#EAE7DF] bg-[#FAF8F3] p-4 font-editorial text-xl leading-[2] text-[#1E2421] dark:border-[#26322D] dark:bg-[#131B17] dark:text-[#EDF1EE]">
                      {item.text}
                    </p>
                  )}

                  {showMeaning && (
                    <p className="mt-3 rounded-lg bg-[#F7F6F2] px-3.5 py-2.5 text-xs leading-6 text-[#4C5550] dark:bg-[#131917] dark:text-[#A3B0A9]">
                      <strong className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">المعنى المبسط:</strong>{' '}
                      {item.simpleMeaning}
                    </p>
                  )}

                  <p className="mt-2.5 text-[11px] text-[#6B746F] dark:text-[#8A9890]">
                    المصدر: {item.sourceRef} · مرات الإتمام: <span className="tabular-nums">{totalDone}</span>
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EAE7DF] pt-3.5 dark:border-[#25302C]">
                  <button
                    type="button"
                    onClick={() => handleTapCount(item)}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#1B5E4A] px-3 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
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
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-[#D4CFC3] text-[#5A635E] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#9BA8A1]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setOpenMeanings((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                    className="min-h-[38px] rounded-lg border border-[#D4CFC3] px-3 text-xs font-medium text-[#3E4742] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#C5CFC9]"
                  >
                    {showMeaning ? 'إخفاء المعنى' : 'المعنى'}
                  </button>

                  {canSpeak && !item.quranRef && (
                    <button
                      type="button"
                      onClick={() => handleToggleSpeech(item)}
                      title="استماع مساعد بقراءة المتصفح"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#D4CFC3] px-3 text-xs font-medium text-[#3E4742] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#C5CFC9]"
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
