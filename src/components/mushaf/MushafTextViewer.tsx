import {
  Bookmark,
  BookOpen,
  ExternalLink,
  Mic,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Type,
} from 'lucide-react';
import {
  getPageSegmentsFromVerifiedBundle,
  isSajdaAyah,
  type MushafMeta,
} from '../../lib/mushaf-meta';
import type { MushafReadingTheme } from '../../lib/mushaf-storage';
import type { QuranBundle } from '../../lib/quran-loader';
import { formatAyahCount, formatRevelationTypeAr } from '../../lib/arabic-format';

interface MushafTextViewerProps {
  bundle: QuranBundle;
  meta: MushafMeta;
  pageNumber: number;
  selectedAyah: { surah: number; ayah: number } | null;
  playingAyah: { surah: number; ayah: number } | null;
  isAudioPlaying: boolean;
  fontScale: number;
  lineHeight: number;
  readingTheme: MushafReadingTheme;
  isDarkGlobal: boolean;
  onChangeFontScale: (next: number) => void;
  onChangeLineHeight: (next: number) => void;
  onSelectAyah: (surah: number, ayah: number) => void;
  onPlayAyah: (surah: number, ayah: number, surahName: string) => void;
  onBookmarkAyah: (surah: number, ayah: number) => void;
  onOpenMemorize: (surah: number, ayah: number) => void;
  onOpenRecite: (surah: number, ayah: number) => void;
  onOpenTafsir: (surah: number, ayah: number) => void;
}

function toArabicIndicDigits(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((ch) => digits[Number(ch)] ?? ch)
    .join('');
}

export function MushafTextViewer({
  bundle,
  meta,
  pageNumber,
  selectedAyah,
  playingAyah,
  isAudioPlaying,
  fontScale,
  lineHeight,
  readingTheme,
  isDarkGlobal,
  onChangeFontScale,
  onChangeLineHeight,
  onSelectAyah,
  onPlayAyah,
  onBookmarkAyah,
  onOpenMemorize,
  onOpenRecite,
  onOpenTafsir,
}: MushafTextViewerProps) {
  const segments = getPageSegmentsFromVerifiedBundle(bundle, meta, pageNumber);
  const effectiveNight =
    readingTheme === 'night' || (readingTheme === 'auto' && isDarkGlobal);
  const effectiveSepia = readingTheme === 'sepia';

  const paperClasses = effectiveNight
    ? 'border-[#293631] bg-[#141B18] text-[#EEF2EF]'
    : effectiveSepia
      ? 'border-[#DFD2B5] bg-[#F7F0DE] text-[#2A2218]'
      : 'border-[#DFD9CB] bg-[#FFFDF8] text-[#1E2421]';

  const surahBannerClasses = effectiveNight
    ? 'border-[#33463E] bg-[#1B2622] text-[#E5C98A]'
    : effectiveSepia
      ? 'border-[#D4C29B] bg-[#EFE4C8] text-[#1B5E4A]'
      : 'border-[#D8D1C0] bg-[#F5F2EA] text-[#1B5E4A]';

  const activeSurahObj = selectedAyah
    ? bundle.surahs[selectedAyah.surah - 1]
    : null;

  return (
    <div className="space-y-4">
      {/* Typography Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2DA] bg-white px-3.5 py-2.5 text-xs dark:border-[#28332F] dark:bg-[#18201D]">
        <div className="inline-flex items-center gap-1.5 text-[#1B5E4A] dark:text-[#7ED3B6]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-medium">نص Tanzil v1.1 العثماني الموثق — جاهز دون اتصال (SHA-256)</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Type className="h-3.5 w-3.5 text-[#5A635E] dark:text-[#9BA8A1]" aria-hidden="true" />
            <span className="text-[#5A635E] dark:text-[#9BA8A1]">الخط</span>
            <button
              type="button"
              onClick={() => onChangeFontScale(Math.max(0.9, Number((fontScale - 0.1).toFixed(2))))}
              aria-label="تصغير حجم الخط"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-[#D4CFC3] font-bold cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
            >
              −
            </button>
            <span className="min-w-[38px] text-center font-mono text-[11px] tabular-nums">
              {Math.round(fontScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => onChangeFontScale(Math.min(1.8, Number((fontScale + 0.1).toFixed(2))))}
              aria-label="تكبير حجم الخط"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-[#D4CFC3] font-bold cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:hover:bg-[#222D28]"
            >
              +
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="mushaf-line-height" className="text-[#5A635E] dark:text-[#9BA8A1]">
              التباعد
            </label>
            <input
              id="mushaf-line-height"
              type="range"
              min={2.0}
              max={2.8}
              step={0.1}
              value={lineHeight}
              onChange={(e) => onChangeLineHeight(Number(e.target.value))}
              className="w-20 accent-[#1B5E4A] dark:accent-[#4DA88A]"
            />
          </div>
        </div>
      </div>

      {/* Authentic Text Page Sheet */}
      <article
        dir="rtl"
        aria-label={`صفحة المصحف النصّي رقم ${pageNumber}`}
        className={`rounded-2xl border p-5 sm:p-8 lg:p-10 shadow-sm ${paperClasses}`}
      >
        <div className="space-y-6">
          {segments.map((seg) => (
            <section key={`seg-${seg.surah.number}`} aria-label={seg.surah.name}>
              {seg.startsAtAyahOne && (
                <div className="mb-5">
                  <div
                    className={`rounded-xl border px-4 py-3 text-center ${surahBannerClasses}`}
                  >
                    <h2 className="font-quran text-2xl sm:text-3xl font-normal leading-[1.8]">
                      {seg.surah.name}
                    </h2>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      {formatRevelationTypeAr(seg.surah.revelationType)} ·{' '}
                      {formatAyahCount(seg.surah.numberOfAyahs)}
                    </p>
                  </div>
                  {seg.showBismillah && seg.surah.bismillah && (
                    <p
                      className="mt-4 text-center font-quran leading-[2.1] opacity-95"
                      style={{ fontSize: `${Math.round(24 * fontScale)}px` }}
                    >
                      {seg.surah.bismillah}
                    </p>
                  )}
                </div>
              )}

              <div
                className="font-quran text-justify"
                style={{
                  fontSize: `${Math.round(24 * fontScale)}px`,
                  lineHeight,
                  textAlignLast: 'center',
                }}
              >
                {seg.ayahs.map((ayah) => {
                  const isSelected =
                    selectedAyah?.surah === seg.surah.number &&
                    selectedAyah?.ayah === ayah.number;
                  const isThisPlaying =
                    isAudioPlaying &&
                    playingAyah?.surah === seg.surah.number &&
                    playingAyah?.ayah === ayah.number;
                  const sajda = isSajdaAyah(meta, seg.surah.number, ayah.number);

                  return (
                    <span
                      key={`${seg.surah.number}:${ayah.number}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectAyah(seg.surah.number, ayah.number)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectAyah(seg.surah.number, ayah.number);
                        }
                      }}
                      aria-label={`${seg.surah.name}، الآية ${ayah.number}`}
                      aria-pressed={isSelected}
                      className={`inline cursor-pointer rounded-md px-0.5 transition-colors ${
                        isThisPlaying
                          ? effectiveNight
                            ? 'bg-[#223B31] text-[#A8ECD3]'
                            : 'bg-[#DCECE5] text-[#113D30]'
                          : isSelected
                            ? effectiveNight
                              ? 'bg-[#282316] ring-1 ring-[#C5A059]/60'
                              : 'bg-[#F5EEDB] ring-1 ring-[#9C7A3C]/50'
                            : effectiveNight
                              ? 'hover:bg-[#1E2824]'
                              : 'hover:bg-[#F3EFE4]'
                      }`}
                    >
                      <span>{ayah.text}</span>{' '}
                      <span
                        className={`inline-block whitespace-nowrap px-0.5 text-[0.72em] font-normal ${
                          effectiveNight ? 'text-[#C5A059]' : 'text-[#9C7A3C]'
                        }`}
                        aria-hidden="true"
                      >
                        ﴿{toArabicIndicDigits(ayah.number)}﴾
                        {sajda ? '۩' : ''}
                      </span>{' '}
                    </span>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Page footer mark */}
        <div className="mt-8 flex items-center justify-center border-t border-current/10 pt-4 text-xs opacity-75">
          <span>— صفحة {toArabicIndicDigits(pageNumber)} من {toArabicIndicDigits(604)} —</span>
        </div>
      </article>

      {/* Selected Ayah Action Bar */}
      {selectedAyah && activeSurahObj && (
        <div
          role="region"
          aria-label="خيارات الآية المحددة"
          className="rounded-xl border border-[#1B5E4A]/35 bg-[#EEF4F1]/90 p-3.5 shadow-sm dark:border-[#4DA88A]/45 dark:bg-[#192822]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <p className="text-xs font-semibold text-[#1B5E4A] dark:text-[#7ED3B6]">
                {activeSurahObj.name} — الآية {selectedAyah.ayah}
              </p>
              <p className="mt-0.5 text-[11px] text-[#4C5550] dark:text-[#A3B0A9]">
                اضغط أي آية أخرى لتحديدها، أو اختر إجراءً مباشرًا:
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onPlayAyah(selectedAyah.surah, selectedAyah.ayah, activeSurahObj.name)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-3 text-xs font-medium text-white cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
              >
                {isAudioPlaying &&
                playingAyah?.surah === selectedAyah.surah &&
                playingAyah?.ayah === selectedAyah.ayah ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إيقاف</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>استماع</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onBookmarkAyah(selectedAyah.surah, selectedAyah.ayah)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 text-xs font-medium text-[#1E2421] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#141A18] dark:text-[#EDF1EE]"
              >
                <Bookmark className="h-3.5 w-3.5 text-[#9C7A3C]" aria-hidden="true" />
                <span>علامة</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenMemorize(selectedAyah.surah, selectedAyah.ayah)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 text-xs font-medium text-[#1E2421] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#141A18] dark:text-[#EDF1EE]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                <span>الحفظ</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenRecite(selectedAyah.surah, selectedAyah.ayah)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 text-xs font-medium text-[#1E2421] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#141A18] dark:text-[#EDF1EE]"
              >
                <Mic className="h-3.5 w-3.5 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                <span>التسميع</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenTafsir(selectedAyah.surah, selectedAyah.ayah)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 text-xs font-medium text-[#1E2421] cursor-pointer hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:bg-[#141A18] dark:text-[#EDF1EE]"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#9C7A3C]" aria-hidden="true" />
                <span>التفسير</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Required Tanzil Attribution & License Notice */}
      <footer className="rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] px-4 py-3 text-[11px] leading-6 text-[#5A635E] dark:border-[#28332F] dark:bg-[#141A18] dark:text-[#9BA8A1]">
        <p>
          <strong>مصدر النص القرآني الموثق:</strong> {bundle.meta.sourceName} (الإصدار{' '}
          {bundle.meta.version} — رواية {bundle.meta.narration}) · رخصة{' '}
          <strong>{bundle.meta.license}</strong>. يُعرض النص حرفيًا كما ورد دون أي تعديل أو تدخل
          بالذكاء الاصطناعي.{' '}
          <a
            href="https://tanzil.net"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#1B5E4A] underline underline-offset-4 hover:opacity-80 dark:text-[#4DA88A]"
          >
            <span>https://tanzil.net</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </p>
      </footer>
    </div>
  );
}
