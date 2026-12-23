import { ExternalLink } from 'lucide-react';
import { CONTENT_SOURCES, ROADMAP_PHASES } from '../data/platformContent';

export function SourcesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">المصادر والشفافية العلمية</p>
        <h1 className="mt-2 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
          مصادر القرآن الكريم وآلية التحقق
        </h1>
        <p className="mt-3 text-sm leading-8 text-[#4C5550] dark:text-[#A3B0A9]">
          تلتزم منصة HIFZ by AMIR – حِفْظ بواسطة أمير بعدم استخدام Gemini أو أي نموذج ذكاء اصطناعي لإنشاء نص القرآن أو تعديله أو تشكيله أو
          إكماله. تعتمد المنصة المصادر الموثقة الموضحة أدناه فقط، برواية حفص عن عاصم.
        </p>
      </div>

      <div className="mt-10 space-y-5">
        {CONTENT_SOURCES.map((source) => (
          <article
            key={source.id}
            className="rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]"
          >
            <p className="text-xs font-medium text-[#9C7A3C] dark:text-[#C5A059]">{source.category}</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-editorial text-2xl font-bold text-[#1E2421] dark:text-[#EDF1EE]">{source.name}</h2>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] px-3.5 py-1.5 text-xs font-medium text-[#1E2421] hover:bg-[#F3F2ED] dark:border-[#2E3B36] dark:text-[#EDF1EE] dark:hover:bg-[#222D28]"
              >
                <span>زيارة المصدر</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <p className="mt-3 text-xs text-[#5A635E] dark:text-[#9BA8A1]">
              {source.narrationOrFormat} · {source.version} · {source.license}
            </p>
            <p className="mt-3 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">{source.notes}</p>
          </article>
        ))}
      </div>

      <section className="mt-10 rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] p-6 sm:p-8 dark:border-[#28332F] dark:bg-[#18201D]">
        <h2 className="text-lg font-semibold text-[#1E2421] dark:text-[#EDF1EE]">ضوابط السلامة وبصمة SHA-256</h2>
        <ul className="mt-4 space-y-2.5 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
          <li>• التحقق البرمجي من عدد السور (114) وترتيبها وإجمالي الآيات (6,236 وفق العد الكوفي لحفص).</li>
          <li>• حساب بصمة رقمية SHA-256 للملف الكامل ولكل سورة وحفظها داخل ملف البيان (quran-manifest.json).</li>
          <li>• مقارنة حرفية آيةً بآية مع المرجع المستقل لكشف أي فرق في الحروف أو التشكيل أو علامات الوقف.</li>
          <li>• إيقاف عرض أي جزء متأثر فورًا عند فشل التحقق أو اكتشاف اختلاف بين مصدرين، دون أي نص بديل.</li>
          <li>• عدم السماح لأي مستخدم أو مسؤول بتعديل النص القرآني من لوحة الإدارة.</li>
          <li>• إقرار صريح: نجاح الاختبارات البرمجية لا يُغني عن مراجعة بشرية من متخصص قرآني مؤهل قبل الإطلاق العام.</li>
        </ul>
      </section>
    </div>
  );
}

export function PrivacyPage() {
  const clauses = [
    {
      title: '1. تقليل جمع البيانات',
      body: 'تقتصر البيانات المطلوبة (عند تفعيل الحسابات في المرحلة الثالثة) على ما يلزم فقط لتشغيل الحساب ومزامنة تقدم الحفظ والمراجعة وإعدادات التذكير.',
    },
    {
      title: '2. كلمات المرور والأمان',
      body: 'تُدار المصادقة بالكامل عبر Firebase Authentication، ولا تُخزّن كلمات المرور داخل قاعدة البيانات أبدًا. تُحمى سجلات المستخدمين بقواعد firestore.rules تمنع أي مستخدم من الاطلاع على بيانات مستخدم آخر أو تعديلها.',
    },
    {
      title: '3. خصوصية الأطفال',
      body: 'صُمم قسم الأطفال ليعمل بأقل قدر ممكن من البيانات، دون إعلانات أو محتوى غير مناسب، مع إتاحة موافقة ولي الأمر وتقارير المتابعة وإعدادات الخصوصية المخصصة.',
    },
    {
      title: '4. التسجيلات الصوتية',
      body: 'لا تُرفع تسجيلات التسميع الصوتية إلى خوادم خارجية، بل تبقى محليًا داخل جهاز المستخدم للمراجعة وإعادة التسجيل مع إمكانية حذفها فورًا.',
    },
    {
      title: '5. حذف الحساب والبيانات',
      body: 'عند تفعيل الحسابات في المرحلة الثالثة، سيتوفر للمستخدم خيار واضح لحذف حسابه وبياناته الشخصية وسجلات تقدمه بالكامل.',
    },
    {
      title: '6. الذكاء الاصطناعي والخصوصية',
      body: 'لا تُرسل بيانات حسابك الشخصية مع أسئلة المساعد التعليمي، ويُحظر استخدام أي نموذج ذكاء اصطناعي لتوليد أو تعديل نصوص قرآنية.',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">الحماية والخصوصية</p>
      <h1 className="mt-2 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
        سياسة الخصوصية في HIFZ by AMIR – حِفْظ بواسطة أمير
      </h1>
      <p className="mt-3 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
        التزاماتنا الأساسية تجاه بيانات الكبار والأطفال والتسجيلات الصوتية.
      </p>

      <div className="mt-10 divide-y divide-[#E5E2DA] border-y border-[#E5E2DA] dark:divide-[#28332F] dark:border-[#28332F]">
        {clauses.map((c) => (
          <section key={c.title} className="py-6">
            <h2 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{c.title}</h2>
            <p className="mt-2 text-sm leading-8 text-[#4C5550] dark:text-[#A3B0A9]">{c.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function RoadmapPage() {
  const statusLabel: Record<'done' | 'active' | 'pending', string> = {
    done: 'مكتملة',
    active: 'جارية حاليًا',
    pending: 'قادمة',
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-[#5A635E] dark:text-[#9BA8A1]">تقدم البناء الفعلي</p>
        <h1 className="mt-2 font-editorial text-3xl font-bold text-[#1E2421] sm:text-4xl dark:text-[#EDF1EE]">
          خطة المراحل التنفيذية (12 مرحلة)
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
          ننفّذ المنصة على مراحل متدرجة واضحة؛ لا ننتقل لمرحلة خارجية أو نفعّل خدمة سحابية قبل موافقتك.
        </p>
      </div>

      <div className="mt-10 divide-y divide-[#E5E2DA] rounded-xl border border-[#E5E2DA] bg-[#FFFFFF] dark:divide-[#28332F] dark:border-[#28332F] dark:bg-[#18201D]">
        {ROADMAP_PHASES.map((item) => (
          <div key={item.phase} className="flex flex-col gap-2 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex gap-4">
              <span className="font-mono text-sm font-medium text-[#9C7A3C] tabular-nums shrink-0 pt-0.5 dark:text-[#C5A059]">
                {String(item.phase).padStart(2, '0')}
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#1E2421] dark:text-[#EDF1EE]">{item.title}</h2>
                <p className="mt-1 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">{item.description}</p>
              </div>
            </div>
            <span
              className={`text-xs font-medium whitespace-nowrap shrink-0 sm:pt-1 ${
                item.status === 'done'
                  ? 'text-[#1B5E4A] dark:text-[#4DA88A]'
                  : item.status === 'active'
                    ? 'text-[#9C7A3C] dark:text-[#C5A059]'
                    : 'text-[#6B746F] dark:text-[#86948C]'
              }`}
            >
              {statusLabel[item.status]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
