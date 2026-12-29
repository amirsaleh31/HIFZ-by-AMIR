import { ArrowRight, ChevronLeft } from 'lucide-react';
import { ROUTE_META } from '../../lib/navigation-config';
import type { AppRoute } from '../../types/navigation';
import { NavIcon } from './NavIcon';

interface PageHeaderBarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

/**
 * Unified, quiet editorial breadcrumb & page context strip rendered above inner pages.
 * Keeps every section grounded with clear RTL breadcrumbs, concise subtitle, and back button
 * without turning unique functional pages into rigid identical clones.
 */
export function PageHeaderBar({ route, onNavigate }: PageHeaderBarProps) {
  const meta = ROUTE_META[route];
  if (!meta || !meta.showPageHeader) return null;

  const parent = meta.parentRoute && meta.parentRoute !== 'home' ? ROUTE_META[meta.parentRoute] : null;

  return (
    <div className="border-b border-[#DCE3EE] bg-white/80 dark:border-[#1F3350] dark:bg-[#0B1728]/80">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="min-w-0 flex-1">
          <nav aria-label="مسار التنقل" className="flex flex-wrap items-center gap-1.5 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="cursor-pointer transition-colors hover:text-[#102A43] dark:hover:text-[#E0BC6D]"
            >
              الرئيسية
            </button>
            <ChevronLeft className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
            <span>{meta.groupLabelAr}</span>
            {parent && (
              <>
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => onNavigate(parent.route)}
                  className="cursor-pointer transition-colors hover:text-[#102A43] dark:hover:text-[#E0BC6D]"
                >
                  {parent.titleAr}
                </button>
              </>
            )}
            <ChevronLeft className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
            <span className="font-medium text-[#0D1B2E] dark:text-[#F1F5FA]">{meta.titleAr}</span>
          </nav>

          <div className="mt-1.5 flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EEF2F7] text-[#102A43] dark:bg-[#142640] dark:text-[#E0BC6D]">
              <NavIcon name={meta.icon} className="h-4 w-4" />
            </span>
            <p className="truncate text-xs sm:text-[13px] text-[#3E5168] dark:text-[#B8C7DB]">
              {meta.subtitleAr}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate(meta.parentRoute ?? 'home')}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[#DCE3EE] bg-[#F5F7FB] px-3 text-xs font-medium text-[#102A43] cursor-pointer transition-colors hover:bg-[#E7EDF6] dark:border-[#1F3350] dark:bg-[#11223B] dark:text-[#F1F5FA] dark:hover:bg-[#183052]"
        >
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{parent ? `العودة إلى ${parent.titleAr}` : 'العودة للرئيسية'}</span>
        </button>
      </div>
    </div>
  );
}
