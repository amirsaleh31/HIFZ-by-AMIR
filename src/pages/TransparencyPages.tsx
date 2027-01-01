import { CheckCircle2, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CONTENT_SOURCES, ROADMAP_PHASES } from '../data/platformContent';
import { getAllDhikrWithResolution } from '../lib/dhikr-journey';
import { loadVerifiedQuran } from '../lib/quran-loader';

export function SourcesPage() {
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    ok: boolean;
    messageAr: string;
    sha256?: string;
  } | null>(null);

  const dhikrAudit = useMemo(() => {
    const all = getAllDhikrWithResolution({});
    const visible = all.filter((x) => x.publish.visible).length;
    const held = all.length - visible;
    const quranic = all.filter((x) => x.publish.visible && x.verification?.status === 'auto_published_quran').length;
    const hadith = all.filter((x) => x.publish.visible && x.verification?.status === 'auto_published_hadith').length;
    return { total: all.length, visible, held, quranic, hadith };
  }, []);

  const handleRunLiveCheck = async () => {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const state = await loadVerifiedQuran();
      setVerifyResult({
        ok: true,
        sha256: state.verifiedBundleSha256,
        messageAr: `تم التحقق الفعلي من ${state.bundle.surahs.length} سورة و${state.manifest.totalAyahs} آية ومطابقة بصمة SHA-256 بنجاح.`,
      });
    } catch (err) {
      setVerifyResult({
        ok: false,
        messageAr: err instanceof Error ? err.message : 'تعذّر إتمام الفحص حاليًا.',
      });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">المصادر والشفافية العلمية</p>
        <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
          مصادر القرآن الكريم ومعيار الثقة والجودة
        </h1>
        <p className="mt-3 text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">
          تلتزم منصة HIFZ by AMIR – حِفْظ بواسطة أمير بعدم استخدام Gemini أو أي نموذج ذكاء اصطناعي لإنشاء نص القرآن أو تعديله أو تشكيله أو
          إكماله. تعتمد المنصة المصادر الموثقة الموضحة أدناه فقط، برواية حفص عن عاصم.
        </p>
      </div>

      {/* Live Trust Standard & Quality Center */}
      <section
        aria-labelledby="trust-center-heading"
        className="mt-8 rounded-2xl border border-[#DCE3EE] bg-white p-6 dark:border-[#1F3350] dark:bg-[#0E1C31]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#12694D] dark:text-[#5CC4A0]" aria-hidden="true" />
            <h2 id="trust-center-heading" className="text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
              معيار الثقة ومركز الجودة (فحص مباشر)
            </h2>
          </div>
          <button
            type="button"
            disabled={verifying}
            onClick={() => void handleRunLiveCheck()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0F2744] px-4 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 dark:bg-[#D8AD54] dark:text-[#07111F]"
          >
            {verifying ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{verifying ? 'جارٍ الفحص...' : 'تشغيل فحص سلامة المصحف الآن'}</span>
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#1B2E4B] dark:bg-[#0B1728]">
            <p className="text-[#5A6E85] dark:text-[#8DA3BF]">الأذكار المعروضة تلقائيًا</p>
            <p className="mt-1.5 font-editorial text-2xl font-bold tabular-nums text-[#12694D] dark:text-[#7FD6B8]">
              {dhikrAudit.visible} / {dhikrAudit.total}
            </p>
            <p className="mt-1 text-[11px] text-[#5A6E85] dark:text-[#8DA3BF]">
              {dhikrAudit.quranic} قرآنية · {dhikrAudit.hadith} حديث ثابت
            </p>
          </div>
          <div className="rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#1B2E4B] dark:bg-[#0B1728]">
            <p className="text-[#5A6E85] dark:text-[#8DA3BF]">أذكار موقوفة للمراجعة البشرية</p>
            <p className="mt-1.5 font-editorial text-2xl font-bold tabular-nums text-[#9A6E1B] dark:text-[#E0BC6D]">
              {dhikrAudit.held}
            </p>
            <p className="mt-1 text-[11px] text-[#5A6E85] dark:text-[#8DA3BF]">
              لا تُنشر قبل توثيق السند والحكم
            </p>
          </div>
          <div className="rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#1B2E4B] dark:bg-[#0B1728]">
            <p className="text-[#5A6E85] dark:text-[#8DA3BF]">التكلفة والإعلانات</p>
            <p className="mt-1.5 font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              مجاني 100%
            </p>
            <p className="mt-1 text-[11px] text-[#5A6E85] dark:text-[#8DA3BF]">
              بلا اشتراكات أو إعلانات أو تتبّع بيع بيانات
            </p>
          </div>
          <div className="rounded-xl border border-[#E4EAF3] bg-[#F8FAFC] p-4 dark:border-[#1B2E4B] dark:bg-[#0B1728]">
            <p className="text-[#5A6E85] dark:text-[#8DA3BF]">ما يتطلب اعتمادًا خارجيًا</p>
            <p className="mt-1.5 font-editorial text-lg font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">
              مراجعة شرعية بشرية
            </p>
            <p className="mt-1 text-[11px] text-[#5A6E85] dark:text-[#8DA3BF]">
              + اختبار أجهزة فعلية قبل الإطلاق العام
            </p>
          </div>
        </div>

        {verifyResult && (
          <div
            role="status"
            className={`mt-4 rounded-xl border p-3.5 text-xs ${
              verifyResult.ok
                ? 'border-[#12694D]/30 bg-[#E9F5F0] text-[#0D523C] dark:border-[#5CC4A0]/40 dark:bg-[#112F29] dark:text-[#9BE2C8]'
                : 'border-[#B42318]/30 bg-[#FEF3F2] text-[#912018] dark:border-[#F97066]/40 dark:bg-[#2D1816] dark:text-[#FDA29B]'
            }`}
          >
            <p className="font-semibold">{verifyResult.messageAr}</p>
            {verifyResult.sha256 && (
              <p className="mt-1 break-all font-mono text-[11px] opacity-85">
                SHA-256: {verifyResult.sha256}
              </p>
            )}
          </div>
        )}
      </section>

      <div className="mt-10 space-y-5">
        {CONTENT_SOURCES.map((source) => (
          <article
            key={source.id}
            className="rounded-xl border border-[#DCE3EE] bg-[#FFFFFF] p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]"
          >
            <p className="text-xs font-medium text-[#9A6E1B] dark:text-[#E0BC6D]">{source.category}</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-editorial text-2xl font-bold text-[#0D1B2E] dark:text-[#F1F5FA]">{source.name}</h2>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5D0E0] px-3.5 py-1.5 text-xs font-medium text-[#0D1B2E] hover:bg-[#EBF0F7] dark:border-[#2B4469] dark:text-[#F1F5FA] dark:hover:bg-[#172B49]"
              >
                <span>زيارة المصدر</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <p className="mt-3 text-xs text-[#52667D] dark:text-[#94A9C4]">
              {source.narrationOrFormat} · {source.version} · {source.license}
            </p>
            <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">{source.notes}</p>
          </article>
        ))}
      </div>

      <section className="mt-10 rounded-xl border border-[#DCE3EE] bg-[#FFFFFF] p-6 sm:p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
        <h2 className="text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">ضوابط السلامة وبصمة SHA-256</h2>
        <ul className="mt-4 space-y-2.5 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          <li>• التحقق البرمجي من عدد السور (114) وترتيبها وإجمالي الآيات (6,236 وفق العد الكوفي لحفص).</li>
          <li>• حساب بصمة رقمية SHA-256 للملف الكامل ولكل سورة وحفظها داخل ملف البيان (quran-manifest.json).</li>
          <li>• مقارنة حرفية آيةً بآية مع المرجع المستقل لكشف أي فرق في الحروف أو التشكيل أو علامات الوقف.</li>
          <li>• إيقاف عرض أي جزء متأثر فورًا عند فشل التحقق أو اكتشاف اختلاف بين مصدرين، دون أي نص بديل.</li>
          <li>• عدم السماح لأي مستخدم أو مسؤول بتعديل النص القرآني من لوحة الإدارة.</li>
          <li>• إقرار صريح: نجاح الاختبارات البرمجية لا يُغني عن مراجعة بشرية من متخصص قرآني مؤهل قبل الإطلاق العام.</li>
        </ul>
      </section>

      <section className="mt-6 rounded-xl border border-[#D9CFC0] bg-[#FAF7F2] p-6 sm:p-8 dark:border-[#3D3628] dark:bg-[#1E1C17]">
        <h2 className="text-lg font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">
          ميثاق الأمانة العلمية والمجانية الكاملة
        </h2>
        <ul className="mt-4 space-y-2 text-sm leading-7 text-[#3E5168] dark:text-[#B3C2D6]">
          <li>• <strong>مجاني بالكامل:</strong> جميع أقسام المنصة مجانية تمامًا دون إعلانات أو اشتراكات أو محتوى مدفوع.</li>
          <li>• <strong>الحديث النبوي:</strong> لا تُنشأ أحاديث ولا تُنسب دون مصدر؛ وتُعرض الدرجة كما يوردها المصدر فقط، أو يُنبَّه أنها غير متاحة للتحقق الآلي.</li>
          <li>• <strong>قصص الأنبياء والأطفال:</strong> لا تجسيد للأنبياء ولا حوارات مخترعة ولا عرض للإسرائيليات على أنها حقائق مؤكدة.</li>
          <li>• <strong>التفسير والأحكام:</strong> نسبة التفسير لمصدره الأصلي وعدم عرض مسائل الخلاف الفقهي المعتبر على أنها إجماع.</li>
          <li>• <strong>نظام الحماية (٣ حالات):</strong> كل عنصر تعليمي ديني يحمل حالة <em>قيد المراجعة</em> أو <em>معتمد</em> أو <em>مرفوض</em>، ولا يظهر للمستخدمين إلا المحتوى <strong>المعتمد بشريًا</strong> أو الموثّق ضمن سياسة النشر التلقائي المنضبطة للأذكار؛ والذكاء الاصطناعي ممنوع من تعديل هذه الحالة تلقائيًا.</li>
        </ul>
      </section>
    </div>
  );
}

export function PrivacyPage() {
  const clauses = [
    {
      title: '1. تقليل جمع البيانات ووضع الزائر',
      body: 'يمكنك استخدام المنصة في وضع الزائر مع حفظ تقدمك محليًا على جهازك فقط. عند إنشاء حساب، تقتصر البيانات المطلوبة على ما يلزم لتشغيل الحساب ومزامنة تقدم الحفظ والمراجعة.',
    },
    {
      title: '2. كلمات المرور والأمان',
      body: 'تُدار المصادقة بالكامل عبر Firebase Authentication، ولا تُخزّن كلمات المرور داخل قاعدة البيانات أبدًا. تُحمى سجلات المستخدمين بقواعد أمان تمنع أي مستخدم من الاطلاع على بيانات مستخدم آخر أو تعديلها.',
    },
    {
      title: '3. خصوصية الأطفال (براعم الإيمان)',
      body: 'صُمم قسم الأطفال ليعمل بأقل قدر ممكن من البيانات، دون إعلانات أو محادثات عامة أو موقع جغرافي، مع رمز ولي أمر مشفّر محليًا وموافقة ولي الأمر للملفات السحابية.',
    },
    {
      title: '4. التسجيلات الصوتية',
      body: 'لا تُرفع تسجيلات التسميع الصوتية إلى خوادم خارجية، بل تبقى محليًا داخل جهاز المستخدم للمراجعة وإعادة التسجيل مع إمكانية حذفها فورًا.',
    },
    {
      title: '5. حذف الحساب والبيانات',
      body: 'يتوفر للمستخدم المسجّل خيار واضح من صفحة الحساب لحذف بياناته وسجلات تقدمه وحسابه بالكامل، كما يمكن للزائر مسح بياناته المحلية من المتصفح في أي وقت.',
    },
    {
      title: '6. الذكاء الاصطناعي والمصادر الشرعية',
      body: 'لا يُستخدم الذكاء الاصطناعي لتوليد أو تعديل النص القرآني أو التفسير أو الأحاديث أو الأحكام الشرعية، وتلتزم المنصة بعرض النصوص من مصادرها الموثقة فقط.',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">الحماية والخصوصية</p>
      <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
        سياسة الخصوصية في HIFZ by AMIR – حِفْظ بواسطة أمير
      </h1>
      <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
        التزاماتنا الأساسية تجاه بيانات الكبار والأطفال والتسجيلات الصوتية.
      </p>

      <div className="mt-10 divide-y divide-[#DCE3EE] border-y border-[#DCE3EE] dark:divide-[#1F3350] dark:border-[#1F3350]">
        {clauses.map((c) => (
          <section key={c.title} className="py-6">
            <h2 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{c.title}</h2>
            <p className="mt-2 text-sm leading-8 text-[#3E5168] dark:text-[#B8C7DB]">{c.body}</p>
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
        <p className="text-xs font-medium text-[#52667D] dark:text-[#94A9C4]">تقدم البناء الفعلي</p>
        <h1 className="mt-2 pt-1 font-editorial text-3xl font-bold leading-[1.5] text-[#0D1B2E] sm:text-4xl dark:text-[#F1F5FA]">
          خطة المراحل التنفيذية (12 مرحلة)
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
          ننفّذ المنصة على مراحل متدرجة واضحة؛ لا ننتقل لمرحلة خارجية أو نفعّل خدمة سحابية قبل موافقتك.
        </p>
      </div>

      <div className="mt-10 divide-y divide-[#DCE3EE] rounded-xl border border-[#DCE3EE] bg-[#FFFFFF] dark:divide-[#1F3350] dark:border-[#1F3350] dark:bg-[#0E1C31]">
        {ROADMAP_PHASES.map((item) => (
          <div key={item.phase} className="flex flex-col gap-2 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex gap-4">
              <span className="font-mono text-sm font-medium text-[#9A6E1B] tabular-nums shrink-0 pt-0.5 dark:text-[#E0BC6D]">
                {String(item.phase).padStart(2, '0')}
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#0D1B2E] dark:text-[#F1F5FA]">{item.title}</h2>
                <p className="mt-1 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">{item.description}</p>
              </div>
            </div>
            <span
              className={`text-xs font-medium whitespace-nowrap shrink-0 sm:pt-1 ${
                item.status === 'done'
                  ? 'text-[#12694D] dark:text-[#5CC4A0]'
                  : item.status === 'active'
                    ? 'text-[#9A6E1B] dark:text-[#E0BC6D]'
                    : 'text-[#5A6E85] dark:text-[#8398B5]'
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
