import { CheckCircle2, Heart, Mic, Pause, Play, Sparkles, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { claimActiveAudio, registerAudioStopHandler } from '../../lib/audio-coordinator';
import { buildEveryAyahUrl, VERIFIED_RECITERS } from '../../lib/audio-recitation';
import { loadVerifiedQuran, type VerifiedQuranState } from '../../lib/quran-loader';
import type { KidsAgeGroup } from '../../types/kids';
import type { AppRoute } from '../../types/navigation';

interface KidsReciteViewProps {
  ageGroup: KidsAgeGroup;
  onReward: (points: number, stars: number, label: string) => void;
  onNavigate: (route: AppRoute) => void;
}

const AGE_CURATED_SURAHS: Record<KidsAgeGroup, number[]> = {
  '4-6': [1, 112, 113, 114, 108],
  '7-9': [1, 112, 113, 114, 108, 103, 105, 106, 107, 110],
  '10-12': [1, 112, 113, 114, 108, 103, 97, 95, 94, 93],
  '13+': [1, 112, 113, 114, 99, 97, 95, 94, 93, 91],
};

const GENTLE_PRAISE_MESSAGES = [
  'بارك الله فيك يا بطل! محاولة جميلة جدًا، الله يزيدك نورًا وحفظًا.',
  'أحسنت! كل آية تتعلّمها هي كنز عظيم في قلبك.',
  'ما شاء الله عليك! التدرّب الهادئ يصنع حفظًا قويًا وجميلًا.',
];

/**
 * Gentle, non-punitive short recitation practice view for children.
 * Uses strictly the verified Tanzil Uthmani v1.1 Quran text (never modified or invented)
 * and Alafasy audio from EveryAyah.com coordinated via audio-coordinator.
 */
export function KidsReciteView({ ageGroup, onReward, onNavigate }: KidsReciteViewProps) {
  const [quran, setQuran] = useState<VerifiedQuranState | null>(null);
  const [selectedSurah, setSelectedSurah] = useState<number>(112);
  const [ayahIdx, setAyahIdx] = useState<number>(0);
  const [hideText, setHideText] = useState<boolean>(false);
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [sessionDoneCount, setSessionDoneCount] = useState<number>(0);
  const [encouragement, setEncouragement] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const allowedSurahNums = AGE_CURATED_SURAHS[ageGroup];
  const defaultReciter = VERIFIED_RECITERS[0]; // Alafasy

  useEffect(() => {
    let active = true;
    void loadVerifiedQuran()
      .then((q) => {
        if (active) setQuran(q);
      })
      .catch(() => {
        // handled silently below
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!allowedSurahNums.includes(selectedSurah)) {
      setSelectedSurah(allowedSurahNums[0]);
      setAyahIdx(0);
    }
  }, [ageGroup, allowedSurahNums, selectedSurah]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    setPlayingAyah(null);
  };

  useEffect(() => {
    const unregister = registerAudioStopHandler('kids_recite', stopAudio);
    return () => {
      unregister();
      stopAudio();
    };
  }, []);

  const surah = useMemo(
    () => quran?.bundle.surahs.find((s) => s.number === selectedSurah) ?? null,
    [quran, selectedSurah],
  );

  // Short friendly chunk length by age
  const chunkSize = ageGroup === '4-6' ? 1 : ageGroup === '7-9' ? 2 : 3;
  const maxIdx = surah ? Math.max(0, surah.ayahs.length - 1) : 0;
  const safeIdx = Math.min(ayahIdx, maxIdx);
  const currentAyahs = surah ? surah.ayahs.slice(safeIdx, safeIdx + chunkSize) : [];

  const handlePlayAyah = (ayahNumber: number) => {
    if (playingAyah === ayahNumber) {
      stopAudio();
      return;
    }
    if (!audioRef.current) return;
    setAudioError(null);
    claimActiveAudio('kids_recite');
    const url = buildEveryAyahUrl(defaultReciter.folder, selectedSurah, ayahNumber);
    audioRef.current.src = url;
    audioRef.current
      .play()
      .then(() => setPlayingAyah(ayahNumber))
      .catch(() => {
        setPlayingAyah(null);
        setAudioError('تعذر تشغيل صوت الشيخ الآن. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.');
      });
  };

  const handleFinishPracticeStep = () => {
    const msg = GENTLE_PRAISE_MESSAGES[sessionDoneCount % GENTLE_PRAISE_MESSAGES.length];
    setEncouragement(msg);
    setSessionDoneCount((c) => c + 1);
    onReward(8, 1, `تسميع ${surah?.name ?? 'آيات كريمة'}`);
    if (surah && safeIdx + chunkSize < surah.ayahs.length) {
      setAyahIdx(safeIdx + chunkSize);
      setHideText(false);
    } else {
      setAyahIdx(0);
      setHideText(false);
    }
  };

  if (!quran || !surah) {
    return (
      <div className="rounded-xl border border-[#E5E2DA] bg-white p-8 text-center text-sm text-[#5A635E] dark:border-[#28332F] dark:bg-[#18201D] dark:text-[#9BA8A1]">
        جاري تجهيز السور القصيرة الموثقة لبراعمنا...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <audio ref={audioRef} onEnded={() => setPlayingAyah(null)} preload="none" />

      <section className="rounded-2xl border border-[#DFD9CB] bg-[#FAF8F3] p-6 dark:border-[#2C3A34] dark:bg-[#141D19]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9C7A3C] dark:text-[#DEC388]">
              <Heart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>جلسة تسميع لطيفة ومناسبة للعمر ({ageGroup})</span>
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              استمع، ردّد، وتعلّم بهدوء
            </h2>
            <p className="mt-1 text-xs leading-6 text-[#4C5550] dark:text-[#A3B0A9]">
              بدون أي عقاب أو استعجال — كل محاولة صادقة تكسبك نجمة تشجيعية ونقاطًا جميلة.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#9C7A3C]/40 bg-white px-3 py-1.5 font-semibold text-[#7D602B] dark:border-[#C7A667]/40 dark:bg-[#18201D] dark:text-[#DEC388]">
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{sessionDoneCount} محطة مكتملة اليوم</span>
            </span>
          </div>
        </div>

        {/* Short Surahs Selector */}
        <div className="mt-5 flex flex-wrap gap-2">
          {allowedSurahNums.map((num) => {
            const s = quran.bundle.surahs.find((x) => x.number === num);
            if (!s) return null;
            const active = selectedSurah === num;
            return (
              <button
                key={num}
                type="button"
                onClick={() => {
                  stopAudio();
                  setSelectedSurah(num);
                  setAyahIdx(0);
                  setHideText(false);
                  setEncouragement(null);
                }}
                className={`min-h-[38px] rounded-lg px-3.5 text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#1B5E4A] text-white dark:bg-[#2F7D63]'
                    : 'border border-[#D4CFC3] bg-white text-[#3E4742] hover:border-[#1B5E4A] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#C5CFC9]'
                }`}
              >
                {s.name}
              </button>
            );
          })}
        </div>
      </section>

      {encouragement && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[#1B5E4A]/30 bg-[#EEF4F1] px-5 py-3.5 text-sm font-medium text-[#144838] dark:border-[#4DA88A]/40 dark:bg-[#172822] dark:text-[#A8DFCA]"
        >
          <Sparkles className="h-5 w-5 shrink-0 text-[#9C7A3C] dark:text-[#DEC388]" aria-hidden="true" />
          <span>{encouragement}</span>
        </div>
      )}

      {/* Large Gentle Reading & Practice Card */}
      <section className="rounded-2xl border border-[#E5E2DA] bg-white p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE7DF] pb-4 dark:border-[#25302C]">
          <div>
            <h3 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">{surah.name}</h3>
            <p className="text-xs text-[#6B746F] tabular-nums dark:text-[#8A9890]">
              الآيات {safeIdx + 1}–{Math.min(surah.ayahs.length, safeIdx + chunkSize)} من {surah.ayahs.length}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setHideText((v) => !v)}
              className="min-h-[38px] rounded-lg border border-[#9C7A3C] px-3.5 text-xs font-medium text-[#7D602B] cursor-pointer hover:bg-[#FAF6EC] dark:border-[#C5A059] dark:text-[#DEC388]"
            >
              {hideText ? 'أظهر الآيات للتعلّم' : 'أخفِ الآيات لأحاول بنفسي'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('recite')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-3.5 text-xs font-medium cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
            >
              <Mic className="h-3.5 w-3.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
              <span>تجربة الميكروفون</span>
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-5">
          {currentAyahs.map((ayah) => {
            const isPlaying = playingAyah === ayah.number;
            return (
              <div
                key={ayah.number}
                className="rounded-xl border border-[#EAE7DF] bg-[#FAF9F6] p-5 dark:border-[#28332F] dark:bg-[#131917]"
              >
                <div className="flex items-center justify-between gap-2 pb-3 text-xs text-[#6B746F] dark:text-[#8A9890]">
                  <span className="tabular-nums">آية {ayah.number}</span>
                  <button
                    type="button"
                    onClick={() => handlePlayAyah(ayah.number)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-3 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{isPlaying ? 'إيقاف الصوت' : `استمع بصوت ${defaultReciter.nameAr}`}</span>
                  </button>
                </div>

                {hideText ? (
                  <button
                    type="button"
                    onClick={() => setHideText(false)}
                    className="w-full rounded-lg border border-dashed border-[#C8BDA4] py-8 text-center text-sm text-[#6B5A34] cursor-pointer hover:bg-[#FAF6EC] dark:border-[#4A3F2B] dark:text-[#DEC388]"
                  >
                    حاول قراءة الآية من قلبك، أو اضغط هنا لإظهارها بكل هدوء ✨
                  </button>
                ) : (
                  <p
                    dir="rtl"
                    className="text-center font-quran text-3xl leading-[2.4] text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]"
                  >
                    {ayah.text}{' '}
                    <span className="font-sans text-lg text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
                      ﴿{ayah.number}﴾
                    </span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {audioError && (
          <p className="mt-4 rounded-lg border border-[#B45309]/30 bg-[#FEF6EE] px-4 py-2.5 text-xs text-[#854D0E] dark:bg-[#241B12] dark:text-[#FCD34D]">
            {audioError}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE7DF] dark:border-[#25302C]">
          <p className="text-[11px] text-[#6B746F] dark:text-[#8A9890]">
            النص من Tanzil Uthmani v1.1 الموثق بدون أي تعديل.
          </p>
          <button
            type="button"
            onClick={handleFinishPracticeStep}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#1B5E4A] px-5 text-sm font-semibold text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>رددتها وحاولت — احصل على نجمة (+٨ نقاط)</span>
          </button>
        </div>
      </section>
    </div>
  );
}
