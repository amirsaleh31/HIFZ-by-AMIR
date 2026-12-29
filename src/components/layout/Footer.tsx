import { HifzLogo } from '../common/HifzLogo';
import type { AppRoute } from '../../types/navigation';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#DCE3EE] bg-white dark:border-[#1F3350] dark:bg-[#0B1728]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="cursor-pointer text-right transition-opacity hover:opacity-85"
              aria-label="HIFZ by AMIR – حِفْظ بواسطة أمير"
            >
              <HifzLogo variant="full" showArabic />
            </button>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#3E5168] dark:text-[#B8C7DB]">
              منصة تعليمية مجانية أسسها <strong className="font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">أمير صالح (AMIR)</strong> لمساعدة الأطفال والكبار على حفظ القرآن الكريم
              ومراجعته وتعلم التجويد برواية حفص عن عاصم، مع التزام كامل بسلامة النص القرآني وعدم استخدام الذكاء
              الاصطناعي لتوليد أو تعديل الآيات.
            </p>
            <p className="mt-4 text-xs text-[#5A6E85] dark:text-[#8DA3BF]">
              المصدر الأساسي المعتمد للنص القرآني:{' '}
              <a
                href="https://tanzil.net"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#B4842A]/50 underline-offset-4 hover:text-[#102A43] dark:hover:text-[#E0BC6D]"
              >
                مشروع تنزيل (Tanzil.net)
              </a>{' '}
              · رخصة CC BY 3.0 · رواية حفص عن عاصم.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">القرآن والتعلم</h3>
            <ul className="mt-4 space-y-2 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
              {[
                { route: 'quran-hub' as AppRoute, label: 'مركز القرآن الكريم' },
                { route: 'learning-hub' as AppRoute, label: 'مركز التعلم والعلوم' },
                { route: 'worship-hub' as AppRoute, label: 'مركز العبادة والذكر' },
                { route: 'more' as AppRoute, label: 'المزيد — كل المميزات' },
                { route: 'mushaf' as AppRoute, label: 'المصحف الشريف (604 صفحة)' },
                { route: 'memorize' as AppRoute, label: 'الحفظ المتدرج' },
                { route: 'recite' as AppRoute, label: 'التسميع الصوتي الذكي' },
                { route: 'review' as AppRoute, label: 'المراجعة المتباعدة' },
                { route: 'planner' as AppRoute, label: 'خطة الحفظ' },
                { route: 'reciters' as AppRoute, label: 'القراء الثمانية' },
                { route: 'listen' as AppRoute, label: 'الاستماع للتلاوة' },
                { route: 'courses' as AppRoute, label: 'المسارات والمناهج' },
                { route: 'tajweed' as AppRoute, label: 'التجويد' },
                { route: 'tafsir' as AppRoute, label: 'التفسير' },
                { route: 'hadith' as AppRoute, label: 'الأحاديث النبوية' },
                { route: 'seerah' as AppRoute, label: 'السيرة النبوية' },
              ].map((link) => (
                <li key={link.route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.route)}
                    className="cursor-pointer transition-colors hover:text-[#102A43] dark:hover:text-[#E0BC6D]"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">المجتمع والشفافية</h3>
            <ul className="mt-4 space-y-2 text-sm text-[#3E5168] dark:text-[#B8C7DB]">
              {[
                { route: 'dhikr' as AppRoute, label: 'الأذكار ورحلة الذكر' },
                { route: 'library' as AppRoute, label: 'المكتبة الإسلامية' },
                { route: 'kids' as AppRoute, label: 'براعم الإيمان وولي الأمر' },
                { route: 'challenges' as AppRoute, label: 'التحديات والهدايا والمجموعات' },
                { route: 'teacher' as AppRoute, label: 'المعلمون والحوكمة' },
                { route: 'verify-certificate' as AppRoute, label: 'التحقق من الشهادات' },
                { route: 'ask-religion' as AppRoute, label: 'اسأل عن دينك' },
                { route: 'assistant' as AppRoute, label: 'المساعد التعليمي' },
                { route: 'dashboard' as AppRoute, label: 'لوحة التقدم' },
                { route: 'settings' as AppRoute, label: 'الإعدادات' },
                { route: 'sources' as AppRoute, label: 'المصادر والتحقق' },
                { route: 'privacy' as AppRoute, label: 'سياسة الخصوصية' },
                { route: 'about' as AppRoute, label: 'من نحن' },
                { route: 'roadmap' as AppRoute, label: 'خطة المراحل' },
                { route: 'install' as AppRoute, label: 'تثبيت التطبيق' },
                { route: 'auth' as AppRoute, label: 'الحساب والمزامنة' },
              ].map((link) => (
                <li key={link.route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.route)}
                    className="cursor-pointer transition-colors hover:text-[#102A43] dark:hover:text-[#E0BC6D]"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-[#DCE3EE] pt-6 text-xs text-[#5A6E85] sm:flex-row sm:items-center sm:justify-between dark:border-[#1F3350] dark:text-[#8DA3BF]">
          <p>© 2026 HIFZ by AMIR – حِفْظ بواسطة أمير. مشروع تعليمي مستقل ومجاني بالكامل.</p>
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="text-right underline underline-offset-4 cursor-pointer hover:text-[#102A43] dark:hover:text-[#E0BC6D]"
          >
            سياسة الخصوصية وحماية البيانات
          </button>
        </div>
      </div>
    </footer>
  );
}
