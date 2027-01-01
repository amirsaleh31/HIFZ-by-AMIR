# قائمة جاهزية الإطلاق النهائية — HIFZ by AMIR

> **الرابط المعتمد للمشروع المنشور سابقًا:** `https://hifz-by-amir.vercel.app/`  
> **تفاصيل التسليم الكاملة:** `docs/FINAL_PROJECT_HANDOVER.md`  
> **إجراءات المالك الخارجية فقط:** `docs/FINAL_OWNER_ACTIONS.md`

---

## 1. الجاهزية التقنية المحلية (مكتملة ومُختبرة فعليًا)
- [x] `npm test` — نجاح جميع الاختبارات الأساسية وسلامة القرآن وبصمات SHA-256 (`TEST_EXIT=0`).
- [x] `npx tsx scripts/run-platform-tests.ts` — نجاح المراحل 1–23 وحزمة الأمان وجاهزية الإطلاق (`PLATFORM_TEST_EXIT=0`).
- [x] `tsc --noEmit` (`lint_applet`) — صفر أخطاء TypeScript.
- [x] `vite build` (`compile_applet`) — نجاح بناء الإنتاج.
- [x] بصمة القرآن الخام (`data/quran/tanzil-uthmani-v1.1.txt`): `18c719bb3ba26d32ef457f40dad77cd28c4c5a34156833e26a8e5fcfdd246fb1`.
- [x] بصمة القرآن JSON (`public/quran/quran-uthmani.json`): `9617199a38274c6fe324955d206db64ac042fb962df5407f860c115aa6c4ef77`.
- [x] زر تدوير رمز الدعوة (`rotateGroupInviteCode`) مفعّل في `src/pages/ChallengesPage.tsx`.
- [x] معالجة أخطاء لوحة المراجعة في `src/pages/AdminPage.tsx` دون رفض غير معالج.
- [x] إعادة ضبط حالة لوحة ولي الأمر بالكامل عند تبديل الحساب (`KidsPage.tsx` و`KidsParentDashboard.tsx`).
- [x] التطبيق مجاني 100% دون اشتراكات أو إعلانات أو خدمات مدفوعة.

---

## 2. الجاهزية الأمنية والخصوصية
### مكتمل ومُختبر محليًا
- [x] `npx eslint firestore.rules` — نجح (`ESLINT_RULES_EXIT=0`).
- [x] تنقيح `src/lib/firestore-errors.ts` من `userId` و`email` و`providerInfo` في الاستثناءات والسجلات.
- [x] توحيد التحقق الآمن من عنوان IP في `server.ts` و`api/ask-religion.ts` و`api/assistant.ts` مع سقف طلب `64 KB`.
- [x] عزل مفاتيح المستخدمين ومخازن IndexedDB (مع حفظ `hifz_verified_quran_v1`).
- [x] تجاهل أخطاء حذف `private/access` مقتصر على `not-found` فقط.
- [x] قفل محاولات رمز ولي الأمر المتصاعد مستمر عبر إعادة التحميل.

### يحتاج تنفيذًا خارجيًا قبل الإطلاق العام
- [ ] تشغيل `tests/firestore.rules.test.ts` فعليًا عبر Firebase Emulator (يتطلب Java 17+/21+ و`@firebase/rules-unit-testing`).
- [ ] نشر قواعد `firestore.rules` المحدثة إلى `ai-studio-hifz-5bf7faf1-49b0-4fd8-9ee9-3dd4bd46ba21` بعد موافقة المالك.
- [ ] تعيين Custom Claim (`admin: true`) عبر Firebase Admin وإزالة بديل الإيميل المؤقت لاحقًا.
- [ ] ضبط `TRUST_PROXY` وتوفير محدد معدل طلبات موزع (Redis/Cloudflare/WAF) في الإنتاج.

---

## 3. الجاهزية الشرعية والمحتوى البشري (لم تبدأ بشريًا بعد)
- [ ] توقيع مختص قرآني على `public/quran/quran-manifest.json` (`humanSpecialistReviewStatus: "pending"`).
- [ ] مراجعة واعتماد الـ136 عنصرًا في `docs/HUMAN_REVIEW_REGISTER_136.md` دون أي اعتماد آلي.
- [ ] البت البشري في الأذكار الـ6 الموقوفة ومطابقة الـ32 الظاهرة في `docs/ADHKAR_HUMAN_REVIEW_REGISTER.md`.
- [ ] اعتماد أو استبدال روابط `islamhouse.com` السبعة في `src/lib/islamic-library.ts` ومراجعة تراخيص الكتب `bibliographic_pending_license`.

---

## 4. اختبارات الأجهزة الحقيقية (لم تُنفَّذ بعد — لا تُعلّم إلا بعد تجربة فعلية)

### Android Chrome
- [ ] التحقق من RTL والوضعين الفاتح والداكن وشاشة `360px` دون تمرير أفقي.
- [ ] تسجيل الدخول والخروج وتبديل الحسابين دون تسرب أي بيانات أو حالة لوحة ولي الأمر.
- [ ] منح/رفض الميكروفون واختبار التسميع المباشر والسكوت والتوقف عند مغادرة الصفحة.
- [ ] تبديل القارئ الافتراضي والتأكد من توقف السابق وحفظ الاختيار.
- [ ] وضع الطيران: المصحف النصي، البحث، حفظ الموضع، استعادة نسخة JSON، ورسالة الصفحة المصوّرة غير المنزّلة.

### Android PWA Standalone
- [ ] التثبيت على الشاشة الرئيسية وفتحه كنافذة مستقلة والتحقق من عدم تداخل الشريط السفلي والمشغل.
- [ ] العمل دون إنترنت وظهور تنبيه التحديث عند توفر نسخة جديدة.

### iOS Safari
- [ ] التحقق من الخطوط العربية وعدم قص الحقول عند فتح لوحة المفاتيح.
- [ ] اختبار إذن الميكروفون و`webkitSpeechRecognition` وتوثيق أي قيد فعلي.
- [ ] اختبار الصوت عند إطفاء الشاشة والتبديل بين التطبيقات ووضع الطيران.

### iOS PWA Standalone
- [ ] «مشاركة ← إضافة إلى الشاشة الرئيسية» والتحقق من الشعار (`apple-touch-icon.png`).
- [ ] الفتح المستقل، القراءة دون إنترنت، وحفظ/استعادة البيانات المحلية.

---

## 5. قرار الجاهزية النهائي
- **تقنيًا (محليًا):** مكتمل وجاهز للانتقال لاختبارات المحاكي والأجهزة الحقيقية.
- **الإطلاق العام للجمهور (`https://hifz-by-amir.vercel.app/`):** **`NO-GO`** حتى إغلاق البنود غير المعلّمة في الأقسام 2 و3 و4.
