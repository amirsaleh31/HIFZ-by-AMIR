import { Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { HifzLogo } from '../common/HifzLogo';
import { PWAInstallButton } from '../common/PWAStatusWidgets';
import type { AppRoute } from '../../types/navigation';

interface HeaderProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_LINKS: Array<{ route: AppRoute; label: string }> = [
  { route: 'memorize', label: 'الحفظ' },
  { route: 'review', label: 'المراجعة' },
  { route: 'recite', label: 'التسميع' },
  { route: 'reciters', label: 'القراء' },
  { route: 'hadith', label: 'الأحاديث' },
  { route: 'tafsir', label: 'التفسير' },
  { route: 'seerah', label: 'السيرة' },
  { route: 'tajweed', label: 'التجويد' },
  { route: 'assistant', label: 'المساعد' },
];

export function Header({ currentRoute, onNavigate, isDark, onToggleTheme }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E2DA] bg-[#F7F6F2]/95 backdrop-blur-sm dark:border-[#28332F] dark:bg-[#111614]/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 sm:gap-4 lg:gap-8 px-3 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85"
          aria-label="العودة إلى الصفحة الرئيسية لمنصة HIFZ by AMIR – حِفْظ بواسطة أمير"
        >
          <HifzLogo variant="compact" />
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-2.5 lg:gap-4" aria-label="التنقل الرئيسي">
          {NAV_LINKS.map((link) => {
            const active = currentRoute === link.route;
            return (
              <button
                key={link.route}
                type="button"
                onClick={() => handleNav(link.route)}
                className={`relative py-1 text-[13px] lg:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 ${
                  active
                    ? 'text-[#1B5E4A] dark:text-[#4DA88A]'
                    : 'text-[#4C5550] hover:text-[#1E2421] dark:text-[#A3B0A9] dark:hover:text-[#EDF1EE]'
                }`}
              >
                {link.label}
                {active && (
                  <span
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#1B5E4A] dark:bg-[#4DA88A]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme toggle & primary account action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
            title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#3E4742] cursor-pointer transition-colors duration-150 hover:bg-[#ECEAE3] dark:border-[#28332F] dark:text-[#C5CFC9] dark:hover:bg-[#1E2724]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => handleNav('auth')}
            className="inline-flex h-9 sm:h-10 items-center justify-center rounded-lg bg-[#1B5E4A] px-3 sm:px-4 text-xs sm:text-sm font-medium text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
          >
            الحساب
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#1E2421] cursor-pointer md:hidden dark:border-[#28332F] dark:text-[#EDF1EE]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E5E2DA] bg-[#FFFFFF] px-4 py-4 md:hidden dark:border-[#28332F] dark:bg-[#161D1A]">
          <nav className="flex flex-col gap-1" aria-label="قائمة الجوال">
            {NAV_LINKS.map((link) => {
              const active = currentRoute === link.route;
              return (
                <button
                  key={link.route}
                  type="button"
                  onClick={() => handleNav(link.route)}
                  className={`flex min-h-[44px] items-center justify-between rounded-lg px-3 text-right text-sm font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EEF4F1] text-[#1B5E4A] dark:bg-[#1F2E28] dark:text-[#4DA88A]'
                      : 'text-[#333B37] hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav('listen')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-right text-sm font-medium text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]"
            >
              الاستماع للتلاوة
            </button>
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-right text-sm font-medium text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]"
            >
              لوحة التقدم
            </button>
            <button
              type="button"
              onClick={() => handleNav('kids')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-right text-sm font-medium text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]"
            >
              قسم الأطفال
            </button>
            <button
              type="button"
              onClick={() => handleNav('sources')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-right text-sm font-medium text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]"
            >
              المصادر والتحقق
            </button>
            <button
              type="button"
              onClick={() => handleNav('about')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-right text-sm font-medium text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]"
            >
              من نحن
            </button>
            <button
              type="button"
              onClick={() => handleNav('install')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-right text-sm font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:text-[#4DA88A] dark:hover:bg-[#192822]"
            >
              تثبيت ومشاركة التطبيق
            </button>
            <button
              type="button"
              onClick={() => handleNav('roadmap')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-right text-sm font-medium text-[#333B37] cursor-pointer hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]"
            >
              خطة التنفيذ
            </button>
            <div className="mt-2 space-y-2 pt-3 border-t border-[#E5E2DA] dark:border-[#28332F]">
              <PWAInstallButton
                label="تثبيت HIFZ"
                onOpenInstallPage={() => handleNav('install')}
                className="w-full"
              />
              <button
                type="button"
                onClick={() => handleNav('auth')}
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#1B5E4A] px-4 text-sm font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A] dark:hover:bg-[#192822]"
              >
                الدخول وإنشاء الحساب
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
