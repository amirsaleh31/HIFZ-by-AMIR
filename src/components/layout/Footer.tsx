import { HifzLogo } from '../common/HifzLogo';
import type { AppRoute } from '../../types/navigation';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#E5E2DA] bg-[#FFFFFF] dark:border-[#28332F] dark:bg-[#141A18]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="cursor-pointer transition-opacity hover:opacity-85 text-right"
              aria-label="HIFZ by AMIR – حِفْظ بواسطة أمير"
            >
              <HifzLogo variant="full" showArabic />
            </button>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#5A635E] dark:text-[#9BA8A1]">
              منصة تعليمية مجانية أسسها <strong>أمير صالح (AMIR)</strong> لمساعدة الأطفال والكبار على حفظ القرآن الكريم
              ومراجعته وتعلم التجويد برواية حفص عن عاصم، مع التزام كامل بسلامة النص القرآني وعدم استخدام الذكاء
              الاصطناعي لتوليد أو تعديل الآيات.
            </p>
            <p className="mt-4 text-xs text-[#6B746F] dark:text-[#86948C]">
              المصدر الأساسي المعتمد للنص القرآني عند الاستيراد:{' '}
              <a
                href="https://tanzil.net"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#1B5E4A]/40 underline-offset-4 hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]"
              >
                مشروع تنزيل (Tanzil.net)
              </a>{' '}
              · رخصة CC BY 3.0 · رواية حفص عن عاصم.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">أقسام المنصة</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5A635E] dark:text-[#9BA8A1]">
              <li>
                <button type="button" onClick={() => onNavigate('mushaf')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  المصحف الشريف (مصور ونصي)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('memorize')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  نظام الحفظ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('review')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  المراجعة المتباعدة
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('listen')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  الاستماع للتلاوة
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('recite')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  التسميع الصوتي
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('reciters')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  القراء والتلاوات القرآنية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('hadith')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  الأحاديث النبوية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('tafsir')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  تفسير القرآن الكريم
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('seerah')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  السيرة النبوية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('tajweed')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  تعلم التجويد
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('ask-religion')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  اسأل عن دينك
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('assistant')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  المساعد التعليمي
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('dashboard')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  لوحة التقدم
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('kids')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  براعم الإيمان (الأطفال)
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">الشفافية والتواصل</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5A635E] dark:text-[#9BA8A1]">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  من نحن (HIFZ by AMIR)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('install')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  تثبيت ومشاركة التطبيق (PWA)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('sources')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  المصادر والتحقق
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('privacy')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  سياسة الخصوصية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('roadmap')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  خطة المراحل التنفيذية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('settings')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  إعدادات التسميع والتطبيق
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('auth')} className="cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]">
                  الحساب والمزامنة
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-[#E5E2DA] pt-6 text-xs text-[#6B746F] sm:flex-row sm:items-center sm:justify-between dark:border-[#28332F] dark:text-[#86948C]">
          <p>© 2026 HIFZ by AMIR – حِفْظ بواسطة أمير. مشروع تعليمي مستقل ومجاني بالكامل.</p>
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="text-right hover:text-[#1B5E4A] underline underline-offset-4 cursor-pointer dark:hover:text-[#4DA88A]"
          >
            سياسة الخصوصية وحماية البيانات
          </button>
        </div>
      </div>
    </footer>
  );
}
