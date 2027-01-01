# القيود الأمنية والتقنية المعروفة — HIFZ TREASURE VAULT SECURITY & LIMITATIONS

## 1. قيود السحب العشوائي والملكية (Client-Side vs Server-Side)
- لأن المشروع **لا يستخدم Cloud Functions أو خدمات مدفوعة**، فإن توليد السحب العشوائي (`selectFairRandomIndex`) وحفظ قفل الصندوق (`lockMysteryBoxSelection`) وفتح المقتنيات (`card_style`, `theme`, `counter_shape`...) كلها عمليات **Client-Side** داخل المتصفح باستخدام **Web Crypto API (`crypto.getRandomValues`)** مع `rejection sampling`.
- يمنع التطبيق التكرار والأخطاء غير المقصودة ويعزل البيانات محليًا وسحابيًا لكل مستخدم، لكن **لا ندّعي** مقاومة التلاعب من مستخدم يمتلك صلاحيات DevTools ويعدّل حالته المحلية بنفسه.
- يوجد احتياطي `Math.random()` وحيد داخل `selectFairRandomIndex` فقط في حال تشغيله في بيئة قديمة تفتقر إلى `globalThis.crypto.getRandomValues`.

## 2. حالة قواعد Firestore الحية والمحلية
- تم تحديث **`firestore.rules` محليًا فقط** (دون أي نشر إلى Firebase الحية) لإضافة:
  - السماح بحقل `packStyles` (قائمة بحد أقصى 3 عناصر) داخل `dhikr_gifts_catalog`.
  - منع إنشاء أو تحديث أي هدية بحالة `rightsStatus == 'needs_review'` إذا كانت `active == true` أو `status == 'published'`.
- **تنبيه تشغيلي:** إلى حين موافقة المالك ونشر القواعد المحدّثة بعد اختبارها على Firebase Emulator، سيبقى حفظ `packStyles` السحابي مرفوضًا من القواعد القديمة المنشورة حاليًا (مع عمل التطبيق محليًا بسلاسة).

## 3. تضمين الخطوط العربية في ملفات SVG المستقلة
- يستخدم التطبيق خطوط Google Fonts (`Amiri`, `IBM Plex Sans Arabic`) عبر `<link>` في `index.html`.
- لا يحتوي المستودع على ملفات `.ttf` / `.woff2` محلية، و**لم نقم بإعادة توزيع أي خطوط غير مرخصة** داخل ملفات SVG المصدَّرة.
- ملفات **SVG المستقلة** تعتمد على الخطوط المثبتة على جهاز المستخدم (`'IBM Plex Sans Arabic', 'Amiri', 'Traditional Arabic', 'Segoe UI', system-ui, sans-serif`).
- عند تصدير **PNG / JPG / PDF** داخل المتصفح، ينتظر المصدّر `document.fonts.ready` (بمهلة آمنة 1.2 ثانية) ليرسم الخطوط المحمّلة إن كان الجهاز متصلًا بالإنترنت، ولذلك يُنصح بـ PNG/JPG/PDF للطباعة والمشاركة الموثوقة.

## 4. سجل تدقيق المشرف في `DhikrGiftsAdminPanel`
- سجل التوزيع ومحاولات الصرف المكرر المعروض حاليًا في لوحة المشرف **محلي خاص بجهاز وحساب المشرف فقط** (لا يمثّل إحصاءات عامة لجميع المستخدمين)، وقد وُضّح ذلك صراحةً في واجهة اللوحة احترامًا لخصوصية المستخدمين وعدم وجود خدمة تجميع خادمية.

## 5. التراخيص والمراجعة البشرية
- لا تُنشئ بطاقات `media_link` أو `library_reference` أي نصوص دينية جديدة أو كتب محمية معادة الرفع؛ جميع الروابط الخارجية محكومة بـ `isSafeGiftUrl`.
- تبقى المراجعة البشرية لمطابقة الأذكار وتراخيص روابط المكتبة الخارجية (`docs/ADHKAR_HUMAN_REVIEW_REGISTER.md`, `docs/HUMAN_REVIEW_REGISTER_136.md`) مطلوبة قبل الإطلاق العام.
