import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Headphones,
  MessageCircleQuestion,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { PWAInstallButton } from '../components/common/PWAStatusWidgets';
import {
  FAQ_ITEMS,
  FEATURES_LIST,
  HOW_IT_WORKS_STEPS,
  PLATFORM_IMAGES,
} from '../data/platformContent';
import type { AppRoute } from '../types/navigation';

interface HomePageProps {
  onNavigate: (route: AppRoute) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id);

  return (
    <div className="bg-[#F7F6F2] text-[#1E2421] dark:bg-[#111614] dark:text-[#EDF1EE]">
      {/* Hero Section */}
      <section className="border-b border-[#E5E2DA] dark:border-[#28332F]">
        <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-[#5A635E] dark:text-[#9BA8A1]">
              رواية حفص عن عاصم · منصة تعليمية مجانية · للأطفال والكبار
            </p>

            <h1 className="mt-5 pt-2 font-editorial text-4xl font-bold leading-[1.68] text-balance text-[#1E2421] sm:text-5xl sm:leading-[1.65] dark:text-[#EDF1EE]">
              حفظٌ متقن ومراجعةٌ هادئة لكتاب الله الكريم
            </h1>

            <p className="mt-5 max-w-xl text-base leading-8 text-[#4C5550] dark:text-[#B4C0B9]">
              منصة <strong className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">HIFZ by AMIR – حِفْظ بواسطة أمير</strong> تساعدك على
              تنظيم الحفظ اليومي، وتثبيت المحفوظ بالمراجعة المتباعدة، والاستماع والتسميع، وتعلم التجويد من مصادر موثقة.
              الأولوية الأولى في كل خطوة هي سلامة النص القرآني.
            </p>

            {/* Primary CTA */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('memorize')}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#1B5E4A] px-6 py-2.5 text-sm font-medium text-white cursor-pointer transition-colors duration-150 hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>ابدأ الحفظ</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('review')}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#D4CFC3] bg-[#FFFFFF] px-5 py-2.5 text-sm font-medium text-[#1E2421] cursor-pointer transition-colors duration-150 hover:bg-[#EFECE5] dark:border-[#2E3B36] dark:bg-[#18201D] dark:text-[#EDF1EE] dark:hover:bg-[#222D28]"
              >
                <RotateCcw className="h-4 w-4 text-[#1B5E4A] dark:text-[#4DA88A]" aria-hidden="true" />
                <span>ابدأ المراجعة</span>
              </button>

              <PWAInstallButton
                label="تثبيت HIFZ"
                variant="outline"
                onOpenInstallPage={() => onNavigate('install')}
                className="min-h-[46px]"
              />
            </div>

            {/* Secondary action row */}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#4C5550] dark:text-[#A3B0A9]">
              <button
                type="button"
                onClick={() => onNavigate('mushaf')}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap font-medium text-[#1B5E4A] cursor-pointer hover:underline dark:text-[#7ED3B6]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>المصحف الشريف</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('listen')}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap font-medium cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]"
              >
                <Headphones className="h-4 w-4" aria-hidden="true" />
                <span>استمع للقرآن</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tajweed')}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap font-medium cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>تعلم التجويد</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap font-medium cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]"
              >
                <span>من نحن</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('install')}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap font-medium cursor-pointer hover:text-[#1B5E4A] dark:hover:text-[#4DA88A]"
              >
                <span>تثبيت ومشاركة</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 overflow-hidden rounded-xl border border-[#E5E2DA] bg-[#E8E4DA] sm:h-96 lg:h-full lg:min-h-[420px] dark:border-[#28332F] dark:bg-[#1A2320]">
              <img
                src={PLATFORM_IMAGES.hero}
                alt="مكتب هادئ بنوافذ مشربية خشبية تتسلل منها إضاءة الصباح الطبيعية"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width factual strip below hero */}
        <div className="border-t border-[#E5E2DA] bg-[#FFFFFF] dark:border-[#28332F] dark:bg-[#141A18]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-x-reverse divide-[#E5E2DA] px-4 sm:px-6 md:grid-cols-4 lg:px-8 dark:divide-[#28332F]">
            <div className="py-5 px-4">
              <p className="font-editorial text-xl font-bold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">114</p>
              <p className="mt-0.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">سورة عند استيراد المصدر الموثق</p>
            </div>
            <div className="py-5 px-4">
              <p className="font-editorial text-xl font-bold text-[#1E2421] tabular-nums dark:text-[#EDF1EE]">6,236</p>
              <p className="mt-0.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">آية وفق العد الكوفي لحفص</p>
            </div>
            <div className="py-5 px-4">
              <p className="font-editorial text-xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">صفر</p>
              <p className="mt-0.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">تكلفة استخدام (خطة مجانية)</p>
            </div>
            <div className="py-5 px-4">
              <p className="font-editorial text-xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">SHA-256</p>
              <p className="mt-0.5 text-xs text-[#5A635E] dark:text-[#9BA8A1]">تحقق رقمي ومراجعة متخصصة</p>
            </div>
          </div>
        </div>
      </section>

      {/* Honest build transparency banner */}
      <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] px-6 py-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#28332F] dark:bg-[#18201D]">
          <div>
            <p className="text-sm font-semibold text-[#1E2421] dark:text-[#EDF1EE]">
              نص قرآني موثق برواية حفص عن عاصم · جميع الأقسام متاحة مجانًا بالكامل
            </p>
            <p className="mt-1 text-sm text-[#5A635E] dark:text-[#9BA8A1]">
              جميع السور الـ 114 والآيات الـ 6,236 معتمدة من مصدر Tanzil v1.1 مع تحقق رقمي من سلامة النص، بدون إعلانات أو اشتراكات.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sources')}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[#1B5E4A] whitespace-nowrap shrink-0 cursor-pointer hover:underline dark:text-[#4DA88A]"
          >
            <span>المصادر والتحقق</span>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Baraem Al-Iman Islamic Kids Education Banner */}
        <div className="mt-5 flex flex-col gap-4 rounded-xl border border-[#DFD9CB] bg-[#FAF8F3] px-6 py-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#2C3A34] dark:bg-[#141D19]">
          <div>
            <p className="text-xs font-semibold text-[#9C7A3C] dark:text-[#DEC388]">
              مجاني بالكامل · بدون إعلانات · بدون صور تجسيدية
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
              براعم الإيمان 🌙 — ركن الأطفال والناشئة
            </h2>
            <p className="mt-1.5 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
              تسميع الصغار بالقرآن الموثق، الوضوء والصلاة خطوة بخطوة، والألعاب التعليمية ولوحة ولي الأمر المحمية برمز PIN.
            </p>
            <p className="mt-1.5 text-xs leading-6 text-[#705320] dark:text-[#DEC388]">
              تنويه شفاف: دروس العقيدة وقصص الأنبياء ومحطات السيرة والآداب والأذكار (٩٣ مادة) قيد المراجعة البشرية المتخصصة
              حاليًا ولا تُتاح للعامة إلا بعد الاعتماد.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('kids')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#1B5E4A] px-5 text-sm font-medium text-white whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#144838] dark:bg-[#2F7D63]"
          >
            <span>افتح براعم الإيمان</span>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Independent Prominent CTA: Ask About Your Religion */}
        <div className="mt-5">
          <button
            type="button"
            onClick={() => onNavigate('ask-religion')}
            className="group flex w-full flex-col gap-4 rounded-2xl border border-[#9C7A3C]/45 bg-[#1B5E4A] px-6 py-6 text-right text-white shadow-sm cursor-pointer transition-colors duration-150 hover:bg-[#144838] sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:border-[#C5A059]/45 dark:bg-[#194A3B] dark:hover:bg-[#153D31]"
          >
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#DEC388]/50 bg-[#9C7A3C]/25 text-[#F6E6BC]">
                <MessageCircleQuestion className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold text-[#F1DBA2]">
                  قسم مستقل · مجاني بالكامل · بمصادر أهل العلم الموثوقة
                </p>
                <h2 className="mt-1 font-editorial text-2xl font-bold text-white sm:text-3xl">
                  اسأل عن دينك
                </h2>
                <p className="mt-1.5 text-sm leading-7 text-[#E3EFEA]">
                  اسأل عن أي أمر في دينك، واعرف الإجابة من القرآن والسنة ومصادر أهل العلم الموثوقة.
                </p>
              </div>
            </div>
            <span className="inline-flex min-h-[44px] w-fit shrink-0 items-center gap-2 rounded-lg border border-[#F1DBA2]/60 bg-[#9C7A3C] px-5 text-sm font-semibold text-white transition-colors group-hover:bg-[#8B6C34] dark:bg-[#B28D49] dark:group-hover:bg-[#9E7C3E]">
              <span>اطرح سؤالك</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        </div>

        {/* New Integrated Sections: Hadith, Reciters, Tafsir & Seerah */}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <div>
              <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#C5A059]">قسم مستقل · 8 كتب معتمدة</p>
              <h2 className="mt-1.5 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                الأحاديث النبوية الشريفة
              </h2>
              <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                الأربعون النووية والقدسية والكتب الستة بنصوصها الأصلية ودرجاتها الموثقة من المصدر، مع البحث والمفضلة وحفظ
                التقدم.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('hadith')}
              className="mt-5 inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-lg border border-[#1B5E4A] px-4 text-sm font-medium text-[#1B5E4A] cursor-pointer transition-colors hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A] dark:hover:bg-[#192822]"
            >
              <span>افتح قسم الأحاديث</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <div>
              <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#C5A059]">8 قراء معتمدين</p>
              <h2 className="mt-1.5 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                القراء والتلاوات القرآنية
              </h2>
              <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                صفحة مستقلة لكل قارئ مع تشغيل السور الكاملة أو المرتبطة بآيات المصحف المعتمد، والتكرار، وتنزيل اختياري للاستماع
                بدون إنترنت.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reciters')}
              className="mt-5 inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-lg border border-[#1B5E4A] px-4 text-sm font-medium text-[#1B5E4A] cursor-pointer transition-colors hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A] dark:hover:bg-[#192822]"
            >
              <span>تصفح القراء</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <div>
              <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#C5A059]">مجاني بالكامل · 4 مصادر موثقة</p>
              <h2 className="mt-1.5 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                تفسير القرآن الكريم
              </h2>
              <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                جميع السور الـ 114 مرتبطة بالميسر وابن كثير والسعدي والجلالين لمعاني الكلمات، مع المفضلة والربط المباشر بقسم الحفظ.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tafsir')}
              className="mt-5 inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-lg border border-[#1B5E4A] px-4 text-sm font-medium text-[#1B5E4A] cursor-pointer transition-colors hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A] dark:hover:bg-[#192822]"
            >
              <span>افتح قسم التفسير</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 dark:border-[#28332F] dark:bg-[#18201D]">
            <div>
              <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#C5A059]">21 بابًا زمنيًا · مصادر موثقة</p>
              <h2 className="mt-1.5 font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                السيرة النبوية الشريفة ﷺ
              </h2>
              <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                رحلة زمنية من النسب والمولد إلى حجة الوداع ووفاته ﷺ، مع التمييز بين الصحيح والمختلف فيه والاختبارات والمفضلة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('seerah')}
              className="mt-5 inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-lg border border-[#1B5E4A] px-4 text-sm font-medium text-[#1B5E4A] cursor-pointer transition-colors hover:bg-[#EEF4F1] dark:border-[#4DA88A] dark:text-[#4DA88A] dark:hover:bg-[#192822]"
            >
              <span>افتح السيرة النبوية</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-editorial text-3xl font-bold text-balance text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            مبادئ ومميزات المنصة
          </h2>
          <p className="mt-3 text-base leading-7 text-[#5A635E] dark:text-[#9BA8A1]">
            صُممت كل ميزة حول الأمانة العلمية في النص القرآني، والخصوصية الكاملة للمتعلم، وسهولة الاستخدام على الهاتف والحاسوب.
          </p>
        </div>

        <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2">
          {FEATURES_LIST.map((item) => (
            <div key={item.index} className="border-t border-[#D9D5CB] pt-6 dark:border-[#28332F]">
              <p className="font-editorial text-sm font-bold text-[#9C7A3C] tabular-nums dark:text-[#C5A059]">
                {item.index}
              </p>
              <h3 className="mt-2 text-lg font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{item.title}</h3>
              <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Kids & Adults Split Sections */}
      <section className="border-y border-[#E5E2DA] bg-[#FFFFFF] dark:border-[#28332F] dark:bg-[#141A18]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
          <div className="grid gap-14 lg:gap-20">
            {/* Kids */}
            <div className="grid items-center gap-8 md:grid-cols-2 lg:gap-12">
              <div className="overflow-hidden rounded-xl border border-[#E5E2DA] bg-[#ECE9E1] aspect-[4/3] dark:border-[#28332F] dark:bg-[#1A2320]">
                <img
                  src={PLATFORM_IMAGES.kids}
                  alt="ركن قراءة هادئ للأطفال بإضاءة دافئة ووسادة مريحة وألعاب هندسية خشبية"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">تجربة مخصصة للصغار والأسرة</p>
                <h2 className="mt-2 font-editorial text-3xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                  قسم الأطفال ومتابعة ولي الأمر
                </h2>
                <p className="mt-4 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                  واجهة هادئة ومبسطة تساعد الطفل على الحفظ عبر أهداف يومية صغيرة، وشارات إنجاز تشجيعية بعيدة عن التشتيت،
                  مع إعدادات خصوصية صارمة وموافقة ولي الأمر، وتقارير واضحة تتيح للأهل متابعة الثبات أولًا بأول.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('kids')}
                  className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4CFC3] px-5 py-2 text-sm font-medium text-[#1E2421] cursor-pointer transition-colors hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#EDF1EE] dark:hover:bg-[#1E2724]"
                >
                  <span>استكشف قسم الأطفال</span>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Adults */}
            <div className="grid items-center gap-8 md:grid-cols-2 lg:gap-12">
              <div className="order-2 md:order-1">
                <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">تركيز وهدوء واستمرارية</p>
                <h2 className="mt-2 font-editorial text-3xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">
                  مساحة الكبار للحفظ المتقن والمراجعة
                </h2>
                <p className="mt-4 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
                  خطط يومية وأسبوعية وشهرية قابلة للتخصيص، وتكرار آية أو نطاق آيات، وإخفاء تدريجي لاختبار الحفظ دون
                  المساس بالنص الأصلي، مع سجل جلسات وتقارير ثبات تركز على الإتقان الفعلي لا عدد مرات الفتح.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('memorize')}
                  className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4CFC3] px-5 py-2 text-sm font-medium text-[#1E2421] cursor-pointer transition-colors hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#EDF1EE] dark:hover:bg-[#1E2724]"
                >
                  <span>تخطيط ورد الحفظ</span>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="order-1 overflow-hidden rounded-xl border border-[#E5E2DA] bg-[#ECE9E1] aspect-[4/3] md:order-2 dark:border-[#28332F] dark:bg-[#1A2320]">
                <img
                  src={PLATFORM_IMAGES.adults}
                  alt="مكتب دراسة هادئ بدفتر أخضر مغلق وكوب شاي دافئ في ضوء المساء"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            كيف تعمل المنصة؟
          </h2>
          <p className="mt-3 text-base leading-7 text-[#5A635E] dark:text-[#9BA8A1]">
            أربع خطوات واضحة لبناء علاقة ثابتة ومنظمة مع الحفظ والمراجعة.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div
              key={item.step}
              className="flex flex-col rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 dark:border-[#28332F] dark:bg-[#18201D]"
            >
              <span className="font-editorial text-2xl font-bold text-[#1B5E4A] tabular-nums dark:text-[#4DA88A]">
                {item.step}
              </span>
              <h3 className="mt-4 text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{item.title}</h3>
              <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-[#E5E2DA] bg-[#FFFFFF] dark:border-[#28332F] dark:bg-[#141A18]">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
          <h2 className="font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            الأسئلة الشائعة
          </h2>
          <p className="mt-3 text-sm text-[#5A635E] dark:text-[#9BA8A1]">
            إجابات صريحة حول المجانية، وسلامة النص القرآني، والخصوصية، وتطبيق Android.
          </p>

          <div className="mt-10 divide-y divide-[#E5E2DA] border-y border-[#E5E2DA] dark:divide-[#28332F] dark:border-[#28332F]">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    aria-expanded={isOpen}
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 py-4 text-right text-base font-medium text-[#1E2421] cursor-pointer transition-colors hover:text-[#1B5E4A] dark:text-[#EDF1EE] dark:hover:text-[#4DA88A]"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#5A635E] transition-transform duration-200 dark:text-[#9BA8A1] ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm leading-8 text-[#4C5550] dark:text-[#A3B0A9]">{item.answer}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Account CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-8 sm:p-10 md:flex-row md:items-center dark:border-[#28332F] dark:bg-[#18201D]">
          <div className="max-w-xl">
            <h2 className="font-editorial text-2xl font-bold text-[#1E2421] sm:text-3xl dark:text-[#EDF1EE]">
              حساب واحد يجمع تقدمك على الموقع وتطبيق Android
            </h2>
            <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
              أنشئ حسابًا مجانيًا لحفظ تقدمك ومراجعاتك ومزامنتها عبر أجهزتك بأمان، أو استخدم وضع الزائر مباشرة دون تسجيل.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#1B5E4A] px-6 py-2 text-sm font-medium text-white cursor-pointer transition-colors hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
            >
              الدخول وإنشاء الحساب
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sources')}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#D4CFC3] px-5 py-2 text-sm font-medium text-[#1E2421] cursor-pointer transition-colors hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#EDF1EE] dark:hover:bg-[#222D28]"
            >
              مراجعة المصادر
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
