import React from 'react';

interface HifzMarkProps {
  className?: string;
  tone?: 'auto' | 'light' | 'dark' | 'mono-white';
}

/**
 * Minimalist geometric Islamic emblem for HIFZ by AMIR.
 * Clean 8-point Rub el Hizb silhouette framing an open Quran book motif.
 * Designed for crisp rendering from 24px favicon/header sizes up to Android app icons.
 */
export function HifzMark({ className = 'h-9 w-9', tone = 'auto' }: HifzMarkProps) {
  const outerColor =
    tone === 'mono-white'
      ? 'fill-white/15 stroke-white'
      : tone === 'light'
        ? 'fill-[#1B5E4A] stroke-[#1B5E4A]'
        : tone === 'dark'
          ? 'fill-[#182621] stroke-[#4DA88A]'
          : 'fill-[#1B5E4A] stroke-[#1B5E4A] dark:fill-[#1B2B25] dark:stroke-[#4DA88A]';

  const goldAccent =
    tone === 'mono-white'
      ? 'stroke-white'
      : tone === 'light'
        ? 'stroke-[#D8BA7A]'
        : tone === 'dark'
          ? 'stroke-[#C5A059]'
          : 'stroke-[#E2C98A] dark:stroke-[#C5A059]';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Clean modern 8-point Rub el Hizb geometric base */}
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
      {/* Subtle open Mushaf pages emblem */}
      <path
        d="M32 23V41"
        strokeWidth="2.2"
        strokeLinecap="round"
        className={goldAccent}
      />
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
  variant?: 'compact' | 'full' | 'stacked';
  tone?: 'auto' | 'light' | 'dark';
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
    tone === 'light'
      ? 'text-[#1E2421]'
      : tone === 'dark'
        ? 'text-[#EDF1EE]'
        : 'text-[#1E2421] dark:text-[#EDF1EE]';

  const brandColor =
    tone === 'light'
      ? 'text-[#1B5E4A]'
      : tone === 'dark'
        ? 'text-[#4DA88A]'
        : 'text-[#1B5E4A] dark:text-[#4DA88A]';

  const goldColor =
    tone === 'light'
      ? 'text-[#9C7A3C]'
      : tone === 'dark'
        ? 'text-[#C5A059]'
        : 'text-[#9C7A3C] dark:text-[#C5A059]';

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

  // Compact header lockup: clean single-line presence
  return (
    <span className="inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 select-none">
      <HifzMark className="h-7 w-7 sm:h-8 sm:w-8 shrink-0" tone={tone} />
      <span className="inline-flex flex-col items-start leading-none" dir="ltr">
        <span className={`font-sans text-[13px] sm:text-[15px] font-bold tracking-[0.12em] sm:tracking-[0.14em] ${brandColor}`}>
          HIFZ
        </span>
        <span className={`mt-0.5 font-sans text-[8.5px] sm:text-[9px] font-semibold tracking-[0.15em] sm:tracking-[0.18em] uppercase ${goldColor}`}>
          by AMIR
        </span>
      </span>
    </span>
  );
}
