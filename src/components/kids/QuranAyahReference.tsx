import { BookOpen, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { loadVerifiedQuran } from '../../lib/quran-loader';
import type { VerifiedQuranRef } from '../../types/kids';
import type { AppRoute } from '../../types/navigation';

interface QuranAyahReferenceProps {
  quranRef: VerifiedQuranRef;
  onNavigate?: (route: AppRoute) => void;
  compact?: boolean;
}

interface LoadedAyahSlice {
  surahName: string;
  ayahs: Array<{ number: number; text: string }>;
}

export function QuranAyahReference({ quranRef, onNavigate, compact = false }: QuranAyahReferenceProps) {
  const [slice, setSlice] = useState<LoadedAyahSlice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    loadVerifiedQuran()
      .then((verified) => {
        if (!active) return;
        const surah = verified.bundle.surahs.find((s) => s.number === quranRef.surah);
        if (!surah) {
          setError('تعذر العثور على السورة في النسخة الموثقة.');
          setLoading(false);
          return;
        }
        const start = Math.max(1, quranRef.startAyah);
        const end = Math.max(start, quranRef.endAyah ?? start);
        const ayahs = surah.ayahs.filter((a) => a.number >= start && a.number <= end);
        if (ayahs.length === 0) {
          setError('تعذر العثور على الآية المحددة في النسخة الموثقة.');
          setLoading(false);
          return;
        }
        setSlice({ surahName: surah.name, ayahs });
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('تعذر تحميل النص القرآني الموثق حاليًا.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [quranRef.surah, quranRef.startAyah, quranRef.endAyah]);

  return (
    <div
      className={`rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] dark:border-[#2C3A34] dark:bg-[#141D19] ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5A34] dark:text-[#D1B579]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{quranRef.label}</span>
        </span>
        <span className="text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">
          نص موثق (Tanzil v1.1 · SHA-256)
        </span>
      </div>

      {loading ? (
        <div className="mt-3 flex items-center gap-2 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>جارٍ تحميل الآية من النسخة الموثقة...</span>
        </div>
      ) : error ? (
        <p className="mt-2 text-xs text-[#8C6D2F] dark:text-[#D8BE86]">{error}</p>
      ) : (
        slice && (
          <div className="mt-3">
            <p
              dir="rtl"
              className={`font-quran leading-[2.2] text-[#1E2421] dark:text-[#EDF1EE] ${
                compact ? 'text-xl' : 'text-2xl sm:text-[26px]'
              }`}
            >
              {slice.ayahs.map((ayah) => (
                <span key={ayah.number} className="inline">
                  {ayah.text}{' '}
                  <span className="mx-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-full border border-[#9C7A3C]/40 px-1.5 text-[11px] font-sans font-medium text-[#7D602B] tabular-nums dark:border-[#C7A667]/40 dark:text-[#DEC388]">
                    {ayah.number}
                  </span>{' '}
                </span>
              ))}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A635E] dark:text-[#9BA8A1]">
              <span>سورة {slice.surahName}</span>
              {onNavigate && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('memorize')}
                    className="font-medium text-[#1B5E4A] underline-offset-4 hover:underline cursor-pointer dark:text-[#4DA88A]"
                  >
                    افتح في الحفظ
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('tafsir')}
                    className="font-medium text-[#7D602B] underline-offset-4 hover:underline cursor-pointer dark:text-[#DEC388]"
                  >
                    عرض التفسير
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
