import {
  ChevronDown,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  UTILITY_NAV_ITEMS,
  getActivePrimaryTab,
  getVisibleNavGroups,
  type NavItemSpec,
} from '../../lib/navigation-config';
import type { AppRoute } from '../../types/navigation';
import { HifzLogo } from '../common/HifzLogo';
import { NavIcon } from '../common/NavIcon';
import { PWAInstallButton } from '../common/PWAStatusWidgets';

interface SidebarNavProps {
  currentRoute: AppRoute;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (route: AppRoute) => void;
  onOpenSearch: () => void;
}

export function SidebarNav({
  currentRoute,
  collapsed,
  onToggleCollapse,
  mobileDrawerOpen,
  onCloseMobileDrawer,
  isDark,
  onToggleTheme,
  onNavigate,
  onOpenSearch,
}: SidebarNavProps) {
  const { user, profile, isAdmin, staffRole } = useAuth();
  const visibleGroups = getVisibleNavGroups({ isAdmin, staffRole });
  const activePrimaryTab = getActivePrimaryTab(currentRoute);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of visibleGroups) {
      initial[g.id] =
        g.defaultOpen ||
        g.hubRoute === activePrimaryTab ||
        g.items.some((i) => i.route === currentRoute);
    }
    return initial;
  });

  // Auto-expand the group containing the active route when navigating
  useEffect(() => {
    const ownerGroup = visibleGroups.find(
      (g) => g.hubRoute === activePrimaryTab || g.items.some((i) => i.route === currentRoute),
    );
    if (ownerGroup) {
      setOpenGroups((prev) => (prev[ownerGroup.id] ? prev : { ...prev, [ownerGroup.id]: true }));
    }
  }, [currentRoute, activePrimaryTab, visibleGroups.length]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobileDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileDrawerOpen, onCloseMobileDrawer]);

  const handleItemClick = (item: NavItemSpec) => {
    if (item.route === '__search__') {
      onCloseMobileDrawer();
      onOpenSearch();
      return;
    }
    onNavigate(item.route);
    onCloseMobileDrawer();
  };

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const displayName = user
    ? profile?.displayName || user.displayName || user.email?.split('@')[0] || 'متعلم'
    : 'زائر';

  const renderGroupList = (isCollapsedMode: boolean, closeOnNav: boolean) => (
    <div className="space-y-3">
      {visibleGroups.map((group) => {
        const isSingleHome = group.items.length === 1 && group.id === 'home';
        const isOpen = isCollapsedMode ? true : Boolean(openGroups[group.id] ?? group.defaultOpen);

        if (isSingleHome) {
          const item = group.items[0];
          const active = currentRoute === item.route;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleItemClick(item)}
              title={item.labelAr}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[42px] w-full items-center rounded-xl text-sm font-semibold cursor-pointer transition-colors duration-150 ${
                isCollapsedMode ? 'justify-center px-0' : 'gap-3 px-3'
              } ${
                active
                  ? 'bg-[#102A43] text-white shadow-sm dark:bg-[#D8AD54] dark:text-[#07111F]'
                  : 'text-[#1E3148] hover:bg-[#EBF0F7] dark:text-[#D9E3F0] dark:hover:bg-[#142640]'
              }`}
            >
              <NavIcon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
              {!isCollapsedMode && <span className="truncate">{item.labelAr}</span>}
            </button>
          );
        }

        return (
          <div key={group.id} className="border-t border-[#E6ECF4] pt-2.5 first:border-t-0 first:pt-0 dark:border-[#182942]">
            {!isCollapsedMode ? (
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
                className="flex min-h-[34px] w-full items-center justify-between rounded-lg px-2.5 text-right text-xs font-semibold text-[#5A6E85] cursor-pointer transition-colors hover:bg-[#EEF2F7] hover:text-[#102A43] dark:text-[#8DA3BF] dark:hover:bg-[#122238] dark:hover:text-[#E0BC6D]"
              >
                <span className="truncate">{group.labelAr}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            ) : (
              <div className="my-1 h-px bg-[#E6ECF4] dark:bg-[#182942]" aria-hidden="true" />
            )}

            {isOpen && (
              <ul className={`${isCollapsedMode ? 'space-y-1' : 'mt-1 space-y-0.5'}`}>
                {group.items.map((item) => {
                  const active = item.route !== '__search__' && currentRoute === item.route;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleItemClick(item)}
                        title={item.labelAr}
                        aria-label={item.labelAr}
                        aria-current={active ? 'page' : undefined}
                        className={`flex min-h-[40px] w-full items-center rounded-xl text-[13px] font-medium cursor-pointer transition-colors duration-150 ${
                          isCollapsedMode ? 'justify-center px-0' : 'gap-2.5 px-3 text-right'
                        } ${
                          active
                            ? 'bg-[#E9EFF7] font-semibold text-[#102A43] dark:bg-[#162B4A] dark:text-[#E0BC6D]'
                            : 'text-[#3E5168] hover:bg-[#EEF2F7] hover:text-[#0D1B2E] dark:text-[#B8C7DB] dark:hover:bg-[#13243B] dark:hover:text-[#F1F5FA]'
                        }`}
                      >
                        <NavIcon
                          name={item.icon}
                          className={`h-[17px] w-[17px] shrink-0 ${
                            active
                              ? 'text-[#9A6E1B] dark:text-[#E0BC6D]'
                              : 'text-[#5A6E85] dark:text-[#8DA3BF]'
                          }`}
                        />
                        {!isCollapsedMode && <span className="truncate">{item.labelAr}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}

      {/* Utility & transparency links */}
      <div className="border-t border-[#E6ECF4] pt-2.5 dark:border-[#182942]">
        {!isCollapsedMode && (
          <p className="px-2.5 pb-1 text-xs font-semibold text-[#5A6E85] dark:text-[#8DA3BF]">
            النظام والشفافية
          </p>
        )}
        <ul className="space-y-0.5">
          {UTILITY_NAV_ITEMS.map((item) => {
            const active = item.route !== '__search__' && currentRoute === item.route;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    handleItemClick(item);
                    if (closeOnNav) onCloseMobileDrawer();
                  }}
                  title={item.labelAr}
                  aria-label={item.labelAr}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[38px] w-full items-center rounded-xl text-[12.5px] font-medium cursor-pointer transition-colors duration-150 ${
                    isCollapsedMode ? 'justify-center px-0' : 'gap-2.5 px-3 text-right'
                  } ${
                    active
                      ? 'bg-[#E9EFF7] font-semibold text-[#102A43] dark:bg-[#162B4A] dark:text-[#E0BC6D]'
                      : 'text-[#5A6E85] hover:bg-[#EEF2F7] hover:text-[#0D1B2E] dark:text-[#8DA3BF] dark:hover:bg-[#13243B] dark:hover:text-[#F1F5FA]'
                  }`}
                >
                  <NavIcon name={item.icon} className="h-4 w-4 shrink-0" />
                  {!isCollapsedMode && <span className="truncate">{item.labelAr}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible RTL sidebar */}
      <aside
        aria-label="القائمة الجانبية الرئيسية"
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-l border-[#DCE3EE] bg-white transition-[width] duration-200 dark:border-[#1F3350] dark:bg-[#0B1728] ${
          collapsed ? 'w-[76px]' : 'w-[268px]'
        }`}
      >
        {/* Brand header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[#E6ECF4] dark:border-[#182942] ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center cursor-pointer transition-opacity hover:opacity-85"
            aria-label="العودة إلى الرئيسية — HIFZ by AMIR"
          >
            <HifzLogo variant={collapsed ? 'mark-only' : 'compact'} />
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="طي القائمة الجانبية"
              aria-label="طي القائمة الجانبية"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6E85] cursor-pointer transition-colors hover:bg-[#EEF2F7] hover:text-[#102A43] dark:text-[#8DA3BF] dark:hover:bg-[#142640] dark:hover:text-[#E0BC6D]"
            >
              <PanelRightClose className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Expand button when collapsed */}
        {collapsed && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="توسيع القائمة الجانبية"
              aria-label="توسيع القائمة الجانبية"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE3EE] text-[#3E5168] cursor-pointer hover:bg-[#EEF2F7] dark:border-[#1F3350] dark:text-[#B8C7DB] dark:hover:bg-[#142640]"
            >
              <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Quick Search button */}
        <div className={`px-3 pt-3 ${collapsed ? 'flex justify-center' : ''}`}>
          <button
            type="button"
            onClick={onOpenSearch}
            title="البحث الشامل (Ctrl+K)"
            aria-label="فتح البحث الشامل"
            className={`flex min-h-[40px] items-center rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] text-xs font-medium text-[#5A6E85] cursor-pointer transition-colors hover:border-[#B4842A]/60 hover:text-[#102A43] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#8DA3BF] dark:hover:border-[#D8AD54]/60 dark:hover:text-[#F1F5FA] ${
              collapsed ? 'w-10 justify-center px-0' : 'w-full justify-between px-3'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="h-4 w-4 shrink-0 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
              {!collapsed && <span>بحث شامل...</span>}
            </span>
            {!collapsed && (
              <kbd className="font-mono text-[10px] text-[#7A8EA6] dark:text-[#6F86A4]" dir="ltr">
                Ctrl K
              </kbd>
            )}
          </button>
        </div>

        {/* Scrollable navigation groups */}
        <nav className="hifz-scroll flex-1 overflow-y-auto px-3 py-3" aria-label="أقسام المنصة">
          {renderGroupList(collapsed, false)}
        </nav>

        {/* Bottom user & theme rail */}
        <div className="shrink-0 border-t border-[#E6ECF4] p-3 dark:border-[#182942]">
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            title={user ? displayName : 'تسجيل الدخول / الحساب'}
            className={`flex min-h-[44px] w-full items-center rounded-xl bg-[#F5F7FB] text-right cursor-pointer transition-colors hover:bg-[#E9EFF7] dark:bg-[#11223B] dark:hover:bg-[#183052] ${
              collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            }`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#102A43] text-xs font-bold text-[#F3DC9E] dark:bg-[#D8AD54] dark:text-[#07111F]">
              {user ? displayName.slice(0, 1) : <User className="h-4 w-4" aria-hidden="true" />}
            </span>
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
                  {displayName}
                </span>
                <span className="block truncate text-[11px] text-[#5A6E85] dark:text-[#8DA3BF]">
                  {user ? 'الحساب والمزامنة' : 'وضع الزائر · دخول'}
                </span>
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile & Tablet full categorized Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="قائمة أقسام HIFZ by AMIR"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-[#07111F]/60 backdrop-blur-[2px]"
            onClick={onCloseMobileDrawer}
            aria-hidden="true"
          />

          {/* Slide-in RTL Panel (right side) */}
          <div className="relative z-10 flex h-full w-[min(320px,86vw)] flex-col border-l border-[#DCE3EE] bg-white shadow-2xl dark:border-[#1F3350] dark:bg-[#0B1728]">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E6ECF4] px-4 dark:border-[#182942]">
              <button
                type="button"
                onClick={() => {
                  onNavigate('home');
                  onCloseMobileDrawer();
                }}
                className="cursor-pointer"
                aria-label="الرئيسية"
              >
                <HifzLogo variant="compact" />
              </button>
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label="إغلاق القائمة"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE3EE] text-[#3E5168] cursor-pointer hover:bg-[#EEF2F7] dark:border-[#1F3350] dark:text-[#B8C7DB] dark:hover:bg-[#142640]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2 px-4 pt-3">
              <button
                type="button"
                onClick={() => {
                  onCloseMobileDrawer();
                  onOpenSearch();
                }}
                className="flex min-h-[42px] flex-1 items-center gap-2 rounded-xl border border-[#DCE3EE] bg-[#F5F7FB] px-3 text-right text-xs font-medium text-[#5A6E85] cursor-pointer dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#8DA3BF]"
              >
                <Search className="h-4 w-4 shrink-0 text-[#9A6E1B] dark:text-[#E0BC6D]" aria-hidden="true" />
                <span>ابحث عن سورة، آية، درس...</span>
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
                className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#DCE3EE] text-[#3E5168] cursor-pointer dark:border-[#1F3350] dark:text-[#E0BC6D]"
              >
                {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            <nav className="hifz-scroll flex-1 overflow-y-auto px-4 py-4" aria-label="جميع أقسام المنصة">
              {renderGroupList(false, true)}
            </nav>

            <div className="shrink-0 space-y-2 border-t border-[#E6ECF4] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-[#182942]">
              <PWAInstallButton
                label="تثبيت HIFZ"
                variant="gold"
                onOpenInstallPage={() => {
                  onNavigate('install');
                  onCloseMobileDrawer();
                }}
                className="w-full"
              />
              <button
                type="button"
                onClick={() => {
                  onNavigate('auth');
                  onCloseMobileDrawer();
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#C5D0E0] bg-white px-4 text-xs font-semibold text-[#102A43] cursor-pointer hover:bg-[#EEF2F7] dark:border-[#2C466B] dark:bg-[#0E1C31] dark:text-[#F1F5FA]"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>{user ? displayName : 'الدخول وإنشاء الحساب'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
