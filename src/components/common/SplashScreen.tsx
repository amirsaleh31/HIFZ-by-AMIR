import { useEffect, useState } from 'react';
import { HifzLogo } from './HifzLogo';

const SPLASH_KEY = 'hifz-amir-splash-seen';

/**
 * Calm, brief brand splash screen shown once per browser session.
 * Click anywhere to skip immediately.
 */
export function SplashScreen() {
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SPLASH_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(SPLASH_KEY, '1');
    } catch {
      // ignore storage errors
    }
    const fadeTimer = window.setTimeout(() => setFading(true), 600);
    const hideTimer = window.setTimeout(() => setVisible(false), 980);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="شاشة بداية HIFZ by AMIR"
      onClick={() => {
        setFading(true);
        window.setTimeout(() => setVisible(false), 180);
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F5F7FB] hifz-geometric-subtle transition-opacity duration-300 cursor-pointer dark:bg-[#07111F] ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <HifzLogo variant="stacked" showArabic />
      <p className="mt-5 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
        منصة مجانية لحفظ القرآن الكريم ومراجعته · رواية حفص عن عاصم
      </p>
    </div>
  );
}
