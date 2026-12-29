import { Menu, Moon, Search, Sun, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROUTE_META } from '../../lib/navigation-config';
import type { AppRoute } from '../../types/navigation';
import { HifzLogo } from '../common/HifzLogo';

interface HeaderProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
}

/**
 * Clean, single-row top utility bar designed to pair with the desktop collapsible sidebar
 * and the mobile bottom navigation bar.
 * Mobile height: 56px (+ 58px bottom nav = 114px total sticky, under 15% of typical viewport).
 */
export function Header({
  currentRoute,
  onNavigate,
  isDark,
  onToggleTheme,
  onOpenSearch,
  onOpenMobileMenu,
}: HeaderProps) {
  const { user, profile } = useAuth();
  const meta = ROUTE_META[currentRoute];
  const displayName = user
    ? profile?.displayName || user.displayName || user.email?.split('@')[0] || 'الحساب'
    : 'الحساب';

  return (
    <header className="sticky top-0 z-30 border-b border-[#DCE3EE] bg-white/95 backdrop-blur-md dark:border-[#1F3350] dark:bg-[#0B1728]/95">
      <div className="mx-auto flex h-14 lg:h-16 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
        {/* Zone 1: Brand mark on mobile/tablet; crisp current section title on desktop */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="فتح قائمة أقسام المنصة"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE3EE] text-[#102A43] cursor-pointer hover:bg-[#EEF2F7] lg:hidden dark:border-[#1F3350] dark:text-[#F1F5FA] dark:hover:bg-[#142640]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85 lg:hidden"
            aria-label="العودة إلى الرئيسية — HIFZ by AMIR"
          >
            <HifzLogo variant="compact" />
          </button>

          <div className="hidden min-w-0 lg:flex lg:items-center lg:gap-2">
            <span className="truncate font-editorial text-lg font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              {meta?.titleAr ?? 'HIFZ by AMIR'}
            </span>
            {meta?.groupLabelAr && meta.route !== 'home' && (
              <span className="text-xs text-[#5A6E85] whitespace-nowrap shrink-0 dark:text-[#8DA3BF]">
                · {meta.groupLabelAr}
              </span>
            )}
          </div>
        </div>

        {/* Zone 2: Clean global search trigger */}
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="فتح البحث الشامل في المنصة"
          className="hidden md:inline-flex h-10 w-full max-w-sm items-center justify-between gap-2 rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] px-3.5 text-xs text-[#5A6E85] cursor-pointer transition-colors hover:border-[#B4842A]/60 hover:text-[#102A43] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#8DA3BF] dark:hover:border-[#D8AD54]/60 dark:hover:text-[#F1F5FA]"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search className="h-4 w-4 shrink-0 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
            <span className="truncate">ابحث عن آية، سورة، درس، أو كتاب...</span>
          </span>
          <kbd className="font-mono text-[10px] text-[#7A8EA6] shrink-0 dark:text-[#6F86A4]" dir="ltr">
            Ctrl K
          </kbd>
        </button>

        {/* Zone 3: Primary actions (Mobile search + Theme + Account) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="بحث شامل"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE3EE] bg-[#F5F7FB] text-[#102A43] cursor-pointer hover:bg-[#E7EDF6] md:hidden dark:border-[#1F3350] dark:bg-[#11223B] dark:text-[#E0BC6D]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            title={isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}
            className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE3EE] bg-white text-[#3E5168] cursor-pointer transition-colors hover:bg-[#EEF2F7] hover:text-[#102A43] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#E0BC6D] dark:hover:bg-[#162B4A]"
          >
            {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-xl bg-[#102A43] px-3 sm:px-4 text-xs sm:text-[13px] font-medium text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-[#0A1D30] dark:bg-[#D8AD54] dark:text-[#07111F] dark:hover:bg-[#E7C87E]"
          >
            <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[90px] truncate">{user ? displayName : 'دخول'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
