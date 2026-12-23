import { ArrowLeft } from 'lucide-react';
import { PLATFORM_IMAGES } from '../data/platformContent';
import type { AppRoute } from '../types/navigation';

interface SectionStatusPageProps {
  section: 'review' | 'listen' | 'kids' | 'auth';
  onNavigate: (route: AppRoute) => void;
}

const SECTION_CONFIG: Record<
  SectionStatusPageProps['section'],
  {
    kicker: string;
    title: string;
    intro: string;
    phaseNote: string;
    points: Array<{ title: string; detail: string }>;
    image?: string;
    imageAlt?: string;
  }
> = {
  review: {
    kicker: 'نظام المراجعة المتباعدة',
    title: 'تثبيت المحفوظ ومراجعة الآيات الصعبة',
    intro:
      'لا تُعد الآية متقنة بمجرد فتحها أو الاستماع إليها. يبني نظام المراجعة جدوله وفق التقييم الفعلي لمستوى الثبات وتكرار الأخطاء.',
    phaseNote: 'يتطلب إتمام المرحلة 3 (قاعدة بيانات Firestore لحفظ سجل المراجعات) والمرحلة 4 (نص القرآن الموثق) ويُنفذ في المرحلة 5.',
    points: [
      {
        title: 'فترات مراجعة متباعدة',
        detail: 'إعادة جدولة الآيات بحسب مستوى الإتقان وتاريخ آخر مراجعة ناجحة.',
      },
      {
        title: 'إعادة الآيات التي يكثر فيها الخطأ',
        detail: 'تُعاد الآيات الصعبة تلقائيًا إلى قائمة المراجعة اليومية حتى يثبت إتقانها.',
      },
      {
        title: 'تنبيهات وتقارير ثبات',
        detail: 'عرض المراجعات المستحقة اليومية والأسبوعية وتقارير واضحة حول استقرار المحفوظ.',
      },
    ],
  },
  listen: {
    kicker: 'الاستماع والتسميع الصوتي',
    title: 'التلاوة الموثوقة والتسميع المحلي الآمن',
    intro:
      'يربط قسم التلاوة بمصدر EveryAyah.com المجاني للتشغيل والتكرار وتغيير السرعة، مع مسجل صوت محلي للتسميع لا يرفع صوتك إلى السحابة.',
    phaseNote: 'يُنفّذ في المرحلة 6 بعد استيراد النص المعتمد في المرحلة 4 لربط كل آية وتسجيل بموقعه الصحيح.',
    points: [
      {
        title: 'تشغيل من EveryAyah.com',
        detail: 'ملفات صوتية مقسمة آيةً بآية دون مفاتيح API مع تكرار الآية أو مجموعة آيات والتحكم في السرعة.',
      },
      {
        title: 'تسجيل صوتي محلي فقط',
        detail: 'لأن التخزين السحابي Firebase Storage يتطلب خطة مدفوعة (Blaze)، يُحفظ تسجيلك محليًا للمراجعة والحذف الفوري.',
      },
      {
        title: 'شفافية حدود التعرف الصوتي',
        detail: 'مقارنة Web Speech API (ar-SA) مساعدة تعليمية إرشادية فقط ولا تكتشف جميع أحكام التجويد أو مخارج الحروف.',
      },
    ],
  },
  kids: {
    kicker: 'تجربة الأطفال والأسرة',
    title: 'واجهة هادئة للأطفال بإشراف ولي الأمر',
    intro:
      'تجربة تعليمية مبسطة بأهداف حفظ صغيرة وشارات تشجيعية بعيدة عن الإعلانات والمحتوى غير المناسب أو جمع البيانات غير الضرورية.',
    phaseNote: 'يُبنى قسم الأطفال ولوحة ولي الأمر الكاملة في المرحلة 9 فوق بنية الحسابات الآمنة (المرحلة 3).',
    image: PLATFORM_IMAGES.kids,
    imageAlt: 'ركن قراءة هادئ للأطفال بإضاءة طبيعية ووسادة قراءة وألعاب هندسية خشبية',
    points: [
      {
        title: 'أهداف حفظ صغيرة ومتدرجة',
        detail: 'تقسيم الحفظ إلى خطوات يومية لطيفة تشجع الطفل على الاستمرارية دون ضغط.',
      },
      {
        title: 'خصوصية وموافقة ولي الأمر',
        detail: 'توفير موافقة ولي الأمر حيثما تكون مطلوبة وتقليل البيانات الشخصية إلى الحد الأدنى الضروري.',
      },
      {
        title: 'تقارير تقدم واضحة للأهل',
        detail: 'متابعة عدد الآيات المحفوظة والمراجعات المستحقة والشارات التشجيعية من حساب ولي الأمر.',
      },
    ],
  },
  auth: {
    kicker: 'الحسابات والمزامنة · المرحلة الثالثة',
    title: 'تسجيل الدخول وإنشاء الحساب عبر Firebase المجاني',
    intro:
      'لم نضع نموذج دخول وهميًا يدّعي العمل. ستُفعّل المصادقة الحقيقية عبر Firebase Authentication (ضمن خطة Spark المجانية بلا بطاقة بنكية) فور موافقتك.',
    phaseNote: 'بانتظار موافقتك على تفعيل Firebase المجاني (بدون Billing أو Blaze) للبدء بالمرحلة الثالثة.',
    points: [
      {
        title: 'خطة مجانية دون بطاقة بنكية',
        detail: 'تتيح حتى 50,000 مستخدم نشط شهريًا (MAU)؛ ولا يُستخدم التحقق برسائل SMS لأنه يتطلب خطة مدفوعة.',
      },
      {
        title: 'طرق الدخول المتاحة',
        detail: 'التفعيل التلقائي يجهّز تسجيل الدخول عبر Google؛ ويمكن إضافة البريد الإلكتروني وكلمة المرور واستعادة كلمة المرور بخطوة يدوية مجانية في Firebase Console.',
      },
      {
        title: 'حماية كاملة لكلمات المرور والبيانات',
        detail: 'لا تُخزّن كلمات المرور داخل قاعدة البيانات أبدًا، وتمنع قواعد firestore.rules أي مستخدم من الوصول لبيانات غيره.',
      },
      {
        title: 'مزامنة موحدة مع Android',
        detail: 'نفس الحساب وقاعدة البيانات وتقدم الحفظ ستُستخدم لاحقًا في تطبيق Android مستقل (Kotlin + Jetpack Compose).',
      },
    ],
  },
};

export function SectionStatusPage({ section, onNavigate }: SectionStatusPageProps) {
  const cfg = SECTION_CONFIG[section];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className={cfg.image ? 'lg:col-span-7' : 'lg:col-span-10'}>
          <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">{cfg.kicker}</p>
          <h1 className="mt-2 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
            {cfg.title}
          </h1>
          <p className="mt-4 text-base leading-8 text-[#4C5550] dark:text-[#A3B0A9]">{cfg.intro}</p>

          <div className="mt-6 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] px-5 py-4 text-sm leading-7 text-[#4C5550] dark:border-[#3D3628] dark:bg-[#1E1C17] dark:text-[#C2B9A7]">
            <strong className="font-semibold text-[#1E2421] dark:text-[#EDF1EE]">حالة التفعيل: </strong>
            {cfg.phaseNote}
          </div>
        </div>

        {cfg.image && (
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-[#E5E2DA] bg-[#ECE9E1] aspect-[4/3] dark:border-[#28332F] dark:bg-[#1A2320]">
              <img
                src={cfg.image}
                alt={cfg.imageAlt ?? ''}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {cfg.points.map((pt) => (
          <div
            key={pt.title}
            className="rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 dark:border-[#28332F] dark:bg-[#18201D]"
          >
            <h2 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{pt.title}</h2>
            <p className="mt-2 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">{pt.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('roadmap')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-5 py-2 text-sm font-medium text-white cursor-pointer transition-colors hover:bg-[#144838] dark:bg-[#2F7D63] dark:hover:bg-[#266852]"
        >
          <span>عرض خطة المراحل التنفيذية</span>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex min-h-[44px] items-center rounded-lg border border-[#D4CFC3] px-5 py-2 text-sm font-medium text-[#1E2421] cursor-pointer transition-colors hover:bg-[#ECEAE3] dark:border-[#2E3B36] dark:text-[#EDF1EE] dark:hover:bg-[#1E2724]"
        >
          العودة للرئيسية
        </button>
      </div>
    </div>
  );
}
