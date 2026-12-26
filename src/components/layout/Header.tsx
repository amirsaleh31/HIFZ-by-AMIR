import { ChevronDown, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HifzLogo } from '../common/HifzLogo';
import { PWAInstallButton } from '../common/PWAStatusWidgets';
import type { AppRoute } from '../../types/navigation';

interface HeaderProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
}

const PRIMARY_LINKS: Array<{ route: AppRoute; label: string }> = [
  { route: 'mushaf', label: 'المصحف الشريف' },
  { route: 'memorize', label: 'الحفظ' },
  { route: 'review', label: 'المراجعة' },
  { route: 'recite', label: 'التسميع' },
  { route: 'reciters', label: 'القراء' },
  { route: 'hadith', label: 'الأحاديث' },
  { route: 'tafsir', label: 'التفسير' },
  { route: 'seerah', label: 'السيرة' },
  { route: 'tajweed', label: 'التجويد' },
];

const MORE_LINKS: Array<{ route: AppRoute; label: string }> = [
  { route: 'kids', label: 'براعم الإيمان (الأطفال)' },
  { route: 'listen', label: 'الاستماع للتلاوة' },
  { route: 'dashboard', label: 'لوحة التقدم' },
  { route: 'settings', label: 'الإعدادات' },
  { route: 'ask-religion', label: 'اسأل عن دينك' },
  { route: 'assistant', label: 'المساعد التعليمي' },
  { route: 'sources', label: 'المصادر والتحقق' },
  { route: 'privacy', label: 'سياسة الخصوصية' },
  { route: 'about', label: 'من نحن' },
  { route: 'install', label: 'تثبيت ومشاركة التطبيق' },
];

export function Header({ currentRoute, onNavigate, isDark, onToggleTheme, onOpenSearch }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
    setMoreOpen(false);
  };

  const isMoreActive = MORE_LINKS.some((l) => l.route === currentRoute);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E2DA] bg-[#F7F6F2]/95 backdrop-blur-sm dark:border-[#28332F] dark:bg-[#111614]/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-1.5 sm:gap-4 lg:gap-6 px-2.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85"
          aria-label="العودة إلى الصفحة الرئيسية لمنصة HIFZ by AMIR – حِفْظ بواسطة أمير"
        >
          <HifzLogo variant="compact" />
        </button>

        {/* Zone 2: Unified desktop navigation + "المزيد" dropdown */}
        <nav className="hidden md:flex items-center gap-1.5 lg:gap-3" aria-label="التنقل الرئيسي">
          {PRIMARY_LINKS.map((link) => {
            const active = currentRoute === link.route;
            return (
              <button
                key={link.route}
                type="button"
                onClick={() => handleNav(link.route)}
                className={`relative py-1 text-[12px] lg:text-[13.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 ${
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

          <div ref={moreRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-1 py-1 text-[13px] lg:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 ${
                isMoreActive || moreOpen
                  ? 'text-[#1B5E4A] dark:text-[#4DA88A]'
                  : 'text-[#4C5550] hover:text-[#1E2421] dark:text-[#A3B0A9] dark:hover:text-[#EDF1EE]'
              }`}
            >
              <span>المزيد</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {moreOpen && (
              <div
                role="menu"
                aria-label="أقسام إضافية"
                className="absolute left-0 top-full mt-3 w-56 rounded-xl border border-[#E5E2DA] bg-white p-1.5 shadow-lg dark:border-[#28332F] dark:bg-[#18201D]"
              >
                {MORE_LINKS.map((item) => {
                  const active = currentRoute === item.route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      role="menuitem"
                      onClick={() => handleNav(item.route)}
                      className={`flex min-h-[38px] w-full items-center rounded-lg px-3 text-right text-xs font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#EEF4F1] text-[#1B5E4A] dark:bg-[#1F2E28] dark:text-[#7ED3B6]'
                          : 'text-[#333B37] hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#222D28]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Search, theme toggle & primary account action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="بحث شامل في الموقع"
            title="بحث شامل (Ctrl+K)"
            className="inline-flex h-9 min-w-9 sm:h-10 md:w-10 items-center justify-center gap-1 rounded-lg border border-[#1B5E4A]/35 bg-[#EEF4F1] px-2 min-[360px]:px-2.5 md:px-0 text-[#1B5E4A] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 hover:bg-[#DFEBE5] dark:border-[#4DA88A]/45 dark:bg-[#192822] dark:text-[#7ED3B6] dark:hover:bg-[#21352D]"
          >
            <Search className="h-4 w-4 shrink-0 stroke-[2.2]" aria-hidden="true" />
            <span className="hidden min-[360px]:inline md:hidden text-xs font-semibold">بحث</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
            title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
            className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5E2DA] text-[#3E4742] cursor-pointer transition-colors duration-150 hover:bg-[#ECEAE3] dark:border-[#28332F] dark:text-[#C5CFC9] dark:hover:bg-[#1E2724]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => handleNav('auth')}
            className="inline-flex h-9 sm:h-10 items-center justify-center rounded-lg bg-[#1B5E4A] px-2.5 sm:px-4 text-xs sm:text-sm font-medium text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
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

      {/* Unified mobile navigation drawer */}
      {mobileOpen && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-[#E5E2DA] bg-[#FFFFFF] px-4 py-4 md:hidden dark:border-[#28332F] dark:bg-[#161D1A]">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenSearch();
            }}
            className="mb-3 flex min-h-[42px] w-full items-center gap-2 rounded-lg border border-[#D4CFC3] bg-[#FAF9F6] px-3 text-right text-sm text-[#4C5550] cursor-pointer dark:border-[#2E3B36] dark:bg-[#131917] dark:text-[#A3B0A9]"
          >
            <Search className="h-4 w-4 shrink-0 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
            <span>ابحث عن أي شيء في الموقع...</span>
          </button>
          <nav className="flex flex-col gap-1" aria-label="قائمة الجوال">
            {[...PRIMARY_LINKS, ...MORE_LINKS].map((link) => {
              const active = currentRoute === link.route;
              return (
                <button
                  key={link.route}
                  type="button"
                  onClick={() => handleNav(link.route)}
                  className={`flex min-h-[42px] items-center justify-between rounded-lg px-3 text-right text-sm font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EEF4F1] text-[#1B5E4A] dark:bg-[#1F2E28] dark:text-[#7ED3B6]'
                      : 'text-[#333B37] hover:bg-[#F3F2ED] dark:text-[#CBD4CE] dark:hover:bg-[#1E2724]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
            <div className="mt-2 space-y-2 pt-3 border-t border-[#E5E2DA] dark:border-[#28332F]">
              <PWAInstallButton
                label="تثبيت HIFZ"
                variant="primary"
                onOpenInstallPage={() => handleNav('install')}
                className="w-full"
              />
              <button
                type="button"
                onClick={() => handleNav('auth')}
                className="flex min-h-[42px] w-full items-center justify-center rounded-lg border border-[#1B5E4A] bg-white px-4 text-sm font-medium text-[#1B5E4A] cursor-pointer hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:bg-[#18201D] dark:text-[#7ED3B6] dark:hover:bg-[#192822]"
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
