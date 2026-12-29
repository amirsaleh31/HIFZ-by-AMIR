import { MOBILE_BOTTOM_TABS, getActivePrimaryTab } from '../../lib/navigation-config';
import type { AppRoute } from '../../types/navigation';
import { NavIcon } from '../common/NavIcon';

interface MobileBottomNavProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

/**
 * Fixed thumb-friendly 5-item bottom navigation bar for mobile & small tablets (lg:hidden):
 * الرئيسية · القرآن · التعلم · العبادة · المزيد
 * Keeps height compact (60px + safe-area) to honor mobile sticky height budgets.
 */
export function MobileBottomNav({ currentRoute, onNavigate }: MobileBottomNavProps) {
  const activeTab = getActivePrimaryTab(currentRoute);

  return (
    <nav
      aria-label="شريط التنقل الرئيسي للهاتف"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DCE3EE] bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden dark:border-[#1F3350] dark:bg-[#0B1728]/95"
    >
      <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5">
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const active = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.route)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11.5px] font-medium cursor-pointer transition-colors duration-150 ${
                active
                  ? 'text-[#102A43] font-bold dark:text-[#E0BC6D]'
                  : 'text-[#5A6E85] hover:text-[#102A43] dark:text-[#8DA3BF] dark:hover:text-[#F1F5FA]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-[#B4842A] dark:bg-[#E0BC6D]"
                />
              )}
              <NavIcon
                name={tab.icon}
                className={`h-5 w-5 shrink-0 ${
                  active
                    ? 'text-[#9A6E1B] dark:text-[#E0BC6D]'
                    : 'text-[#5A6E85] dark:text-[#8DA3BF]'
                }`}
              />
              <span className="truncate max-w-full px-0.5">{tab.labelAr}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
