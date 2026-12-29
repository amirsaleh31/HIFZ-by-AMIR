import React from 'react';

interface HifzMarkProps {
  className?: string;
  tone?: 'auto' | 'light' | 'dark' | 'mono-white';
}

/**
 * Minimalist geometric Islamic emblem for HIFZ by AMIR.
 * Clean 8-point Rub el Hizb silhouette framing an open Quran book motif
 * rendered in Deep Royal Navy & Warm Antique Gold.
 */
export function HifzMark({ className = 'h-9 w-9', tone = 'auto' }: HifzMarkProps) {
  const outerColor =
    tone === 'mono-white'
      ? 'fill-white/15 stroke-white'
      : tone === 'light'
        ? 'fill-[#102A43] stroke-[#102A43]'
        : tone === 'dark'
          ? 'fill-[#132540] stroke-[#D8AD54]'
          : 'fill-[#102A43] stroke-[#102A43] dark:fill-[#132540] dark:stroke-[#D8AD54]';

  const goldAccent =
    tone === 'mono-white'
      ? 'stroke-white'
      : tone === 'light'
        ? 'stroke-[#E0BC6D]'
        : tone === 'dark'
          ? 'stroke-[#E7C87E]'
          : 'stroke-[#E0BC6D] dark:stroke-[#E7C87E]';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        rx="6"
        strokeWidth="2.5"
        className={outerColor}
      />
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        rx="6"
        transform="rotate(45 32 32)"
        strokeWidth="2.5"
        className={outerColor}
      />
      <path d="M32 23V41" strokeWidth="2.2" strokeLinecap="round" className={goldAccent} />
      <path
        d="M32 25.5C29.4 23.6 25.4 23 22 23.6V39.2C25.4 38.6 29.4 39.2 32 41.2"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={goldAccent}
      />
      <path
        d="M32 25.5C34.6 23.6 38.6 23 42 23.6V39.2C38.6 38.6 34.6 39.2 32 41.2"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={goldAccent}
      />
    </svg>
  );
}

interface HifzLogoProps {
  variant?: 'compact' | 'full' | 'stacked' | 'mark-only';
  tone?: 'auto' | 'light' | 'dark' | 'mono-white';
  showArabic?: boolean;
}

/**
 * Official HIFZ by AMIR brand lockup (RTL-safe LTR wordmark with founder attribution).
 */
export function HifzLogo({
  variant = 'compact',
  tone = 'auto',
  showArabic = false,
}: HifzLogoProps) {
  const titleColor =
    tone === 'mono-white'
      ? 'text-white'
      : tone === 'light'
        ? 'text-[#0D1B2E]'
        : tone === 'dark'
          ? 'text-[#F1F5FA]'
          : 'text-[#0D1B2E] dark:text-[#F1F5FA]';

  const brandColor =
    tone === 'mono-white'
      ? 'text-white'
      : tone === 'light'
        ? 'text-[#102A43]'
        : tone === 'dark'
          ? 'text-[#F1F5FA]'
          : 'text-[#102A43] dark:text-[#F1F5FA]';

  const goldColor =
    tone === 'mono-white'
      ? 'text-[#F3DC9E]'
      : tone === 'light'
        ? 'text-[#9A6E1B]'
        : tone === 'dark'
          ? 'text-[#E0BC6D]'
          : 'text-[#9A6E1B] dark:text-[#E0BC6D]';

  if (variant === 'mark-only') {
    return <HifzMark className="h-9 w-9 shrink-0" tone={tone} />;
  }

  if (variant === 'stacked') {
    return (
      <div className="inline-flex flex-col items-center text-center select-none">
        <HifzMark className="h-16 w-16 sm:h-20 sm:w-20" tone={tone} />
        <div className="mt-4 flex flex-col items-center" dir="ltr">
          <span className={`font-sans text-3xl sm:text-4xl font-bold tracking-[0.18em] leading-none ${brandColor}`}>
            HIFZ
          </span>
          <span className={`mt-1.5 font-sans text-xs font-medium tracking-[0.26em] uppercase ${goldColor}`}>
            by AMIR
          </span>
        </div>
        {showArabic && (
          <span className={`mt-2.5 font-editorial text-lg font-bold ${titleColor}`}>
            حِفْظ بواسطة أمير
          </span>
        )}
      </div>
    );
  }

  if (variant === 'full') {
    return (
      <div className="inline-flex items-center gap-3 select-none">
        <HifzMark className="h-11 w-11 shrink-0" tone={tone} />
        <div className="flex flex-col items-start">
          <div className="flex items-baseline gap-2" dir="ltr">
            <span className={`font-sans text-xl font-bold tracking-[0.14em] leading-none ${brandColor}`}>
              HIFZ
            </span>
            <span className={`font-sans text-[11px] font-medium tracking-[0.14em] uppercase ${goldColor}`}>
              by AMIR
            </span>
          </div>
          {showArabic && (
            <span className={`mt-1 font-editorial text-sm font-bold leading-none ${titleColor}`}>
              حِفْظ بواسطة أمير
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none">
      <HifzMark className="h-8 w-8 shrink-0" tone={tone} />
      <span className="inline-flex flex-col items-start leading-none" dir="ltr">
        <span className={`font-sans text-[14px] sm:text-[15px] font-bold tracking-[0.14em] ${brandColor}`}>
          HIFZ
        </span>
        <span className={`mt-0.5 font-sans text-[8.5px] sm:text-[9px] font-semibold tracking-[0.18em] uppercase ${goldColor}`}>
          by AMIR
        </span>
      </span>
    </span>
  );
}
