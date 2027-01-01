# تقرير اختبارات خزانة الكنوز — HIFZ TREASURE VAULT TEST REPORT

## 1. الاختبارات الآلية المنفّذة فعليًا (Automated Tests)

| الأمر / الاختبار | النتيجة | ما الذي تم التحقق منه |
|---|---|---|
| `compile_applet` (`vite build`) | **PASS** | بناء الإنتاج نظيف بالكامل دون أخطاء تجميع |
| `lint_applet` (`tsc --noEmit`) | **PASS** | صفر أخطاء TypeScript في جميع ملفات `src/` و`scripts/` |
| `npx tsx scripts/run-treasure-vault-tests.ts` | **PASS (13/13)** | سلامة الـ52 معرّفًا، بقاء النص العربي بالتشكيل 100% verbatim مع ارتفاع SVG ديناميكي في بطاقات الأذكار الـ3 وبطاقات السيرة الـ3، تميّز الـ9 أشكال الهندسية بنيويًا (بعد تجريد الألوان)، توليد الـ7 بطاقات `media_link`، توليد الـ3 بطاقات `library_reference` بروابط رسمية آمنة، رفض XSS في `validateSvgMarkup`، صلاحية بنية ملف PDF 1.4، صلاحية ملف ZIP بثلاثة عناصر ومطابقة CRC32، قفل `sapphire-calm`/`rose-obsidian` بالملكية، تكافؤ الأوضاع الثلاثة في `RoyalTasbihViews.tsx`، وجود حراس `packStyles` و`needs_review` محليًا، وحفظ الملكية عند استعادة الافتراضي |
| `npx tsx scripts/run-dhikr-journey-tests.ts` | **PASS** | رحلة الذكر، الأذكار، المحطات، الصناديق الخمسة الغامضة، منع التكرار، عزل المستخدمين، والكتالوج |
| `npx tsx scripts/run-platform-tests.ts` | **PASS** | المراحل 1–23 وفحص الأمان وعدم وجود الدوال المحظورة في `src/` |
| `npx eslint firestore.rules` | **PASS** | صفر أخطاء ESLint في قواعد الأمان المحلية |
| `sha256sum data/quran/tanzil-uthmani-v1.1.txt public/quran/quran-uthmani.json` | **PASS** | مطابقة كاملة: `18c719bb3ba26d32ef457f40dad77cd28c4c5a34156833e26a8e5fcfdd246fb1` و`9617199a38274c6fe324955d206db64ac042fb962df5407f860c115aa6c4ef77` |

## 2. اختبارات لم تُنفَّذ بعد (لا يُدَّعى نجاحها)

- **اختبار المتصفح التفاعلي (Browser E2E):** رسم `Canvas` لتحويل SVG إلى PNG/JPG/PDF، تجربة التنزيل الفعلي لملف `.zip`، معاينة الخط العربي داخل المتصفح بعد `document.fonts.ready`، والتحقق من عدم وجود قص في المودال على شاشة `360px`.
- **اختبار الأجهزة الحقيقية (Android Chrome / iOS Safari / PWA Standalone):** اختبار الأداء البصري للمسبحة ثلاثية الأبعاد، تنزيل الملفات على iOS Safari، والوضعين الفاتح والداكن.
- **Firebase Emulator Suite:** اختبار `firestore.rules` فعليًا ضد قواعد `packStyles` و`needs_review` (يتطلب Java 17+/21+ و`@firebase/rules-unit-testing`).
- **نشر قواعد Firestore الحية:** لم يتم تنفيذ أي نشر، ولا يزال مطلوبًا بموافقة المالك بعد اختبار المحاكي.
