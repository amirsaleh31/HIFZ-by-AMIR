import { ArrowLeft, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NavIcon } from '../components/common/NavIcon';
import { useAuth } from '../context/AuthContext';
import { getVisibleMoreDirectorySections } from '../lib/navigation-config';
import type { AppRoute } from '../types/navigation';

interface MoreDirectoryPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenGlobalSearch?: () => void;
}

function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

export function MoreDirectoryPage({
  onNavigate,
  onOpenGlobalSearch,
}: MoreDirectoryPageProps) {
  const { isAdmin, staffRole } = useAuth();
  const [query, setQuery] = useState('');

  const sections = useMemo(
    () => getVisibleMoreDirectorySections({ isAdmin, staffRole }),
    [isAdmin, staffRole],
  );

  const normalized = normalizeQuery(query);

  const filteredSections = useMemo(() => {
    if (!normalized) return sections;
    return sections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          const haystack = normalizeQuery(
            `${item.labelAr} ${item.descriptionAr} ${item.keywordsAr ?? ''} ${section.titleAr}`,
          );
          return haystack.includes(normalized);
        }),
      }))
      .filter((section) => section.items.length > 0);
  }, [sections, normalized]);

  const totalMatches = filteredSections.reduce((sum, s) => sum + s.items.length, 0);

  return (
    <div className="bg-[#F5F7FB] text-[#0D1B2E] dark:bg-[#07111F] dark:text-[#F1F5FA]">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <header className="space-y-2">
          <h1 className="font-editorial text-3xl font-bold text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
            المزيد — كل المميزات
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[#3E5168] dark:text-[#B8C7DB]">
            دليل منظم يجمع جميع أقسام وخدمات المنصة في مكان واحد. ابحث بسرعة للوصول إلى أي ميزة.
          </p>
        </header>

        {/* Clear In-Page Search Box */}
        <section aria-label="البحث داخل المميزات" className="space-y-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#9A6E1B] dark:text-[#E0BC6D]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن ميزة: مكتبة، أطفال، ولي أمر، إعدادات، معلم، شهادة..."
              aria-label="ابحث داخل صفحة المزيد"
              className="min-h-[52px] w-full rounded-2xl border border-[#DCE3EE] bg-white pr-12 pl-12 text-base text-[#0D1B2E] placeholder:text-[#7A8EA6] focus:border-[#B4842A] focus:outline-none dark:border-[#1F3350] dark:bg-[#0E1C31] dark:text-[#F1F5FA] dark:placeholder:text-[#6F86A4] dark:focus:border-[#E0BC6D]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="مسح البحث"
                className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#5A6E85] cursor-pointer hover:bg-[#EEF2F7] hover:text-[#0D1B2E] dark:text-[#8DA3BF] dark:hover:bg-[#142640]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
            <span className="tabular-nums">
              {normalized
                ? `تم العثور على ${totalMatches} نتيجة مطابقة`
                : `${totalMatches} ميزة وقسم منظم جاهز للاستخدام`}
            </span>
            {onOpenGlobalSearch && (
              <button
                type="button"
                onClick={onOpenGlobalSearch}
                className="font-semibold text-[#102A43] underline decoration-[#B4842A]/50 underline-offset-4 cursor-pointer hover:text-[#9A6E1B] dark:text-[#E0BC6D]"
              >
                البحث في الآيات والكتب والدروس
              </button>
            )}
          </div>
        </section>

        {/* Filtered Directory Sections */}
        {filteredSections.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE3EE] bg-white px-6 py-12 text-center dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <p className="font-editorial text-xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              لم نجد ميزة بهذا الاسم
            </p>
            <p className="mt-2 text-sm text-[#5A6E85] dark:text-[#8DA3BF]">
              جرّب كلمة أبسط مثل: المصحف، التجويد، المكتبة، الأطفال، الإعدادات.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#102A43] px-5 text-sm font-semibold text-white cursor-pointer hover:bg-[#0A1D30] dark:bg-[#D8AD54] dark:text-[#07111F]"
            >
              عرض جميع المميزات
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {filteredSections.map((section) => (
              <section key={section.id} aria-labelledby={`more-sec-${section.id}`} className="space-y-3.5">
                <div>
                  <h2
                    id={`more-sec-${section.id}`}
                    className="font-editorial text-xl font-bold text-[#0D1B2E] sm:text-2xl dark:text-[#F1F5FA]"
                  >
                    {section.titleAr}
                  </h2>
                  <p className="mt-0.5 text-sm text-[#5A6E85] dark:text-[#8DA3BF]">
                    {section.descriptionAr}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {section.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.route === '__search__') {
                          onOpenGlobalSearch?.();
                        } else {
                          onNavigate(item.route);
                        }
                      }}
                      className="group flex min-h-[78px] items-center gap-3.5 rounded-2xl border border-[#DCE3EE] bg-white p-4 text-right cursor-pointer transition-colors duration-150 hover:border-[#B4842A]/70 hover:bg-[#FCFDFE] dark:border-[#1F3350] dark:bg-[#0E1C31] dark:hover:border-[#D8AD54]/60 dark:hover:bg-[#12243E]"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF3F9] text-[#102A43] dark:bg-[#142640] dark:text-[#E0BC6D]">
                        <NavIcon name={item.icon} className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-bold text-[#0D1B2E] group-hover:text-[#102A43] dark:text-[#F1F5FA] dark:group-hover:text-[#E0BC6D]">
                          {item.labelAr}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-[#5A6E85] dark:text-[#8DA3BF]">
                          {item.descriptionAr}
                        </span>
                      </span>
                      <ArrowLeft
                        className="h-4 w-4 shrink-0 text-[#7A8EA6] transition-transform group-hover:-translate-x-0.5 group-hover:text-[#102A43] dark:group-hover:text-[#E0BC6D]"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
