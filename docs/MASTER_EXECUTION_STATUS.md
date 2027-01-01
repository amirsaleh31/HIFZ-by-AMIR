# حالة التنفيذ الشامل — HIFZ by AMIR (محلي فقط)

> تم تنفيذ جميع التعديلات محليًا دون أي Push أو Deploy أو تعديل على Firebase الحية أو Vercel أو GitHub.

## ملخص ما تم استكماله محليًا
- توحيد عقد مفاتيح التخزين المحلي (`src/lib/local-data-isolation.ts`) ومزامنته مع النسخ الاحتياطي/الاستعادة (`src/lib/data-freedom.ts`) والتنظيف الانتقائي عند تسجيل الخروج (`AuthPage.tsx`) دون المساس ببيانات `guest` أو حسابات المستخدمين الآخرين.
- إضافة التحديث الحي للواجهة عند استعادة النسخة الاحتياطية عبر حدث `hifz:data-restored` في `App.tsx` ولوحة `DataFreedomAndAccessibilityPanel.tsx`.
- تقوية قواعد Firestore محليًا (`firestore.rules` — **لم تُنشر**):
  - دعم `request.auth.token.admin == true` مع بديل إيميل المالك فقط.
  - فصل بيانات المراجعين (`reviewedByUid`, `reviewerNote`) إلى `content_reviews_audit` الخاصة بالموظفين.
  - إزالة `inviteCode` من الوثيقة العامة لـ `study_groups` ووضعها في `private/access` مع `join_proofs/{memberUid}` وفرض حد `maxMembers` الذري عبر `getAfter()`.
  - فرض الرتابة التصاعدية (`>=`) لتقدم التحديات، وإضافة حقول توثيق موافقة ولي الأمر (`parentalConsentVersion`, `parentalConsentAt`).
  - تنظيف متسلسل للبيانات عند حذف الحساب في `AuthContext.tsx` و`study-groups.ts`.
- ترقية رمز ولي الأمر في `kids-progress.ts` و`KidsParentDashboard.tsx` إلى PBKDF2-HMAC-SHA256 بملح عشوائي (100 ألف تكرار)، قبول 4–6 أرقام، قفل مؤقت بعد 5 محاولات خاطئة، مع ترقية تلقائية للرموز القديمة عند الفتح.
- إضافة سقف يومي في ذاكرة العملية لكل من `/api/assistant` (`ASSISTANT_DAILY_CAP` افتراضيًا 150) و`/api/ask-religion` (`ASK_DAILY_CAP` افتراضيًا 120) مع ترويسة `X-RateLimit-Scope: process-memory-only` دون ادعاء وجود محدد موزع.
- ربط النقر على كل سورة في خريطة الـ114 سورة (`HifzIntelligencePanel.tsx` → `DashboardPage.tsx` → `App.tsx`) لفتح السورة المطلوبة مباشرة داخل صفحة الحفظ.
- معالجة الملاحظات التحريرية والعلمية في الأذكار دون المساس بحالة `pending_review` وإنشاء سجل المراجعة الشرعية البشرية `docs/ADHKAR_HUMAN_REVIEW_REGISTER.md`.

## ما يتطلب إجراءً خارجيًا أو بشريًا أو أجهزة حقيقية
1. نشر قواعد `firestore.rules` المحدثة محليًا إلى المشروع الحي (بعد موافقة المالك الصريحة).
2. تعيين Custom Claim (`admin: true`) لحساب المالك في Firebase Admin خارج التطبيق.
3. مراجعة شرعية بشرية موقعة لجميع العناصر الـ136 وملف القرآن الكريم (`humanSpecialistReviewStatus: "pending"`).
4. اختبار فعلي على أجهزة iOS Safari وAndroid Chrome (تثبيت PWA، وضع الطيران، الميكروفون، Web Speech API، وتشغيل/إيقاف الصوت).
5. محدد معدل طلبات موزع (Redis/Cloudflare/WAF) قبل استقبال حركة مستخدمين كثيفة.
6. توثيق قانوني لهوية ولي الأمر (إن لزم قانونيًا في بلد الاستخدام).

---

## التدقيق الأمني التكميلي المستقل (FINAL SECURITY VERIFICATION)

> **نطاق التدقيق:** فحص مستقل للقراءة فقط دون تعديل كود التطبيق أو قواعد `firestore.rules` أو ملفات القرآن الكريم، ودون أي Push أو Deploy أو تعديل على Firebase الحية أو Vercel أو GitHub.

### 1. حالة اختبار Firebase Emulator (تصريح صريح)
- **اختبارات Firestore Emulator لم تُنفَّذ فعليًا.** المراجعة كانت **قراءة ثابتة للكود وفحص ESLint فقط**، ولا تُعد بديلًا عن اختبارات التشغيل الفعلية.
- **العوائق البيئية المرصودة:**
  - `java`: غير متوفر في البيئة (`which java` لم يُرجع مسارًا).
  - `firebase.json` و`.firebaserc`: غير موجودَين في المشروع.
  - `@firebase/rules-unit-testing`: غير مثبّت في `package.json`.
  - مجلد `~/.cache/firebase/emulators`: غير موجود.
  - أداة `firebase` مثبّتة (`15.39.0`) و`node` (`v22.24.0`)، ولا يوجد `package-lock.json` (يوجد `bun.lock` لذا لم يُنفَّذ `npm audit`).

### 2. نتائج الاختبارات والفحوصات المُنفَّذة فعليًا
| الفحص | الأمر | النتيجة |
| --- | --- | --- |
| قواعد Firestore (ثابت) | `npx eslint firestore.rules` | نجح (`ESLINT_RULES_EXIT=0`) |
| فحص TypeScript | `npm run lint` (`tsc --noEmit`) | نجح (`TSC_EXIT=0`) |
| بناء الإنتاج | `npm run build` (`vite build`) | نجح (`BUILD_EXIT=0`، ملاحظة حجم حزمة `index-CvtqZLoy.js` بحجم `1,595.18 kB` غير مانعة) |
| الاختبارات الأساسية | `npm test` (`tsx scripts/run-tests.ts`) | نجح (`TEST_EXIT=0`) |
| اختبارات المنصة المتكاملة | `npx tsx scripts/run-platform-tests.ts` | نجح (`PLATFORM_TEST_EXIT=0`) |
| سلامة القرآن (Tanzil الخام) | `sha256sum data/quran/tanzil-uthmani-v1.1.txt` | مطابق: `18c719bb3ba26d32ef457f40dad77cd28c4c5a34156833e26a8e5fcfdd246fb1` |
| سلامة القرآن (JSON) | `sha256sum public/quran/quran-uthmani.json` | مطابق: `9617199a38274c6fe324955d206db64ac042fb962df5407f860c115aa6c4ef77` |
| حالة المراجعة البشرية للقرآن | `public/quran/quran-manifest.json` | `humanSpecialistReviewStatus: "pending"` |
| فحص الأسرار | بحث في `src` و`server.ts` و`.env.example` | لم تُرصد مفاتيح مسرّبة أو متغيرات `VITE_*KEY`؛ `GEMINI_API_KEY` مقصور على ملفات الخادم |

### 3. الثغرات والفجوات الفعلية المكتشفة حسب الخطورة

#### مرتفعة (HIGH)
1. **تجاوز حارس منع الاعتماد الذاتي للمحتوى (`src/lib/content-governance.ts:392` مقابل `firestore.rules:701`):**
   - الكود يعيد كتابة `authorUid` إلى `'editorial_catalog_source'` عندما يساوي `params.reviewerUid`، ما يعطّل شرط منع الاعتماد الذاتي في قاعدة `content_review_history`.
   - كما أن `content_reviews` نفسه (`firestore.rules:610-615`) لا يتضمن أصلًا حارس منع الاعتماد الذاتي.
2. **إمكانية إعادة الانضمام لمجموعة خاصة باستخدام إثبات قديم (`firestore.rules:989`):**
   - عند إنشاء `members/{memberUid}` في مجموعة `private_invite`، تتحقق القاعدة من `existsAfter(.../join_proofs/$(memberUid))` فقط دون مطابقة `inviteCode` داخل الإثبات مع `private/access` الحالي؛ لذا يمكن لمستند `join_proofs` قديم بعد تدوير رمز الدعوة السماح بإعادة الانضمام دون الرمز الجديد.
3. **إمكانية اختلال `memberCount` في مجموعات الدراسة (`firestore.rules:899` و`996`):**
   - فرع تحديث المعلم يسمح بتعيين `memberCount` لأي رقم بين `1` و`maxMembers`، وفرع حذف العضو لا يفرض إنقاص العداد بـ `-1`، ما يسمح بفقدان تزامن العدد.
4. **إمكانية تجاوز محدد معدل الطلبات عبر ترويسة IP قابلة للتزوير (`server.ts:24,41`):**
   - الخادم يأخذ أول قيمة من `x-forwarded-for` مباشرة دون ضبط `trust proxy` في Express، ما يتيح تزوير عنوان IP وتجاوز سقف الدقيقة في الذاكرة إذا لم يُزِل الوسيط الأمامي الترويسة.
5. **تقدم المستخدم والشارات والنقاط مكتوبة من العميل وليست محصّنة ضد التلاعب (`firestore.rules:774-801` و`420-447`):**
   - يمكن للعميل إنشاء سجل تحدٍ بقيمة `progressCount: 365` مباشرةً أو تعديل `memorizedAyahs` و`badgesCount` في `family_accounts` ضمن الحدود الرقمية، لعدم وجود خادم موثوق يكتبها.

#### متوسطة (MEDIUM)
6. **ابتلاع أخطاء الكتابة السحابية في المجموعات (`src/lib/study-groups.ts:436-439, 755-758, 820-823, 893-896`):**
   - عند فشل الحفظ في Firestore (مثلاً بسبب رفض الصلاحية)، يُرجع الكود `{ ok: true }` مع حفظ محلي فقط، فتبدو العملية ناجحة للمستخدم رغم فشلها السحابي.
7. **دوال قديمة تقرأ `inviteCode` من الوثيقة العامة (`src/lib/study-groups.ts:930, 943, 1013`):**
   - `lookupPrivateGroupByIdAndCode` تقرأ `x.inviteCode` من `study_groups` العامة التي لم تعد تحويه، فلا تعمل مع المجموعات الخاصة السحابية.
8. **عدم اكتمال تنظيف بيانات الأجهزة المشتركة عند تسجيل الخروج (`src/lib/local-data-isolation.ts:70-90, 141-168`):**
   - `clearUserLocalData` يمسح المفاتيح المربوطة بـ `uid` فقط، وتبقى مفاتيح عامة غير مربوطة بمستخدم (`hifz_study_groups_v1` وقد تحوي `inviteCode`، و`hifz-ask-religion-history-v1`، و`hifz-mushaf-progress-v1`) مرئية للمستخدم التالي على المتصفح نفسه.
9. **تنظيف ناقص عند حذف الحساب (`src/lib/study-groups.ts:1053-1096` و`src/context/AuthContext.tsx:538-612`):**
   - `cleanupStudentGroupRecords` يعتمد على القائمة المحلية فقط (يفوّت العضويات السحابية من جهاز جديد ولا يُنقص `memberCount`).
   - `deleteStudyGroupWithChildren` مقيّد بـ `limit(100)` ويتجاهل أخطاء حذف الأبناء.
   - `deleteQueryPaginated` يتوقف عند 2,000 وثيقة لكل مجموعة، ولا تُمسح قواعد IndexedDB المحلية (`hifz_mushaf_assets`، `hifz_offline_surahs`، `hifz_audio_segments`، `hifz_local_recitations`).
   - ملاحظة إيجابية: `src/pages/AuthPage.tsx:481-497` يستدعي `auth.currentUser?.delete()` بعد `deleteAllUserData()` ويعالج `auth/requires-recent-login` بتسجيل الخروج وإشعار المستخدم.
10. **ابتلاع أخطاء سجل التدقيق وقراءة حقول قديمة (`src/lib/content-governance.ts:265-266, 367-369, 399-401`):**
    - قد ينجح تحديث `content_reviews` بينما يفشل صمتًا تسجيل `content_reviews_audit` أو `content_review_history`.
    - ما زال الكود يقرأ `reviewerNote` و`reviewedByUid` من `content_reviews` لدعم أي مستندات قديمة حتى تنظيف القاعدة الحية.
11. **محدد معدل طلبات داخل ذاكرة العملية فقط (`src/server/assistant-core.ts:18,43,131` و`src/server/ask-religion-core.ts:74,286,571`):**
    - يُصفَّر عند إعادة التشغيل ولا يُشارك بين عدة نسخ خادم، كما أن `ask-religion-core.ts` يضع ترويسة `X-RateLimit-Scope` على استجابة `429` فقط دون بقية الاستجابات.
12. **قفل محاولات رمز ولي الأمر في حالة الواجهة فقط (`src/components/kids/KidsParentDashboard.tsx:64-65`):**
    - رغم قوة تجزئة PBKDF2-HMAC-SHA256، فإن عداد الـ5 محاولات والقفل الزمني يُحفظان في `useState` ويُصفّران بإعادة تحميل الصفحة، ويبقى الرمز في `localStorage` (قفل راحة محلي لا حماية تشفيرية صلبة). وموافقة ولي الأمر (`parentalConsentVersion: 'v1.0-local-notice'`) هي إقرار محلي بتاريخ خادم لا تحققًا قانونيًا من الهوية.
13. **عدم فحص `admin` Custom Claim في العميل (`src/context/AuthContext.tsx:126,302`):**
    - يتحقق العميل من `ADMIN_EMAIL` الموثق فقط، بينما `firestore.rules:33-38` يدعم أيضًا `request.auth.token.admin == true` مع بقاء إيميل المالك بديلًا مؤقتًا يجب إزالته بعد تفعيل Claim.
14. **تضمين معرّف المستخدم والبريد داخل رسالة الخطأ المُلقاة (`src/lib/firestore-errors.ts:75`):**
    - سجل `console.error` آمن ومُنقّح (`safeLog`)، لكن `throw new Error(JSON.stringify(errInfo))` يضم `userId` و`email` داخل نص الاستثناء.

### 4. ما لم يُختبر (يجب استكماله قبل الإطلاق العام)
- تشغيل اختبارات قواعد Firestore الفعلية على Emulator بعد توفير Java و`firebase.json` و`@firebase/rules-unit-testing`.
- التحقق من نشر القواعد المحدثة على المشروع الحي (لم تُنشر بعد).
- المراجعة الشرعية البشرية الموقعة للقرآن الكريم والعناصر الـ136 المصنفة `pending_review`.
- اختبار حقيقي على أجهزة iOS Safari وAndroid Chrome (PWA، وضع الطيران، الميكروفون، التسميع، الصوت).
- التحقق من محدد معدل طلبات موزع وضبط الوسيط العكسي الفعلي في الإنتاج.

### 5. القرار النهائي
- **الإطلاق العام للجمهور: `NO-GO`** إلى حين إغلاق البوابات الحرجة التالية:
  1. إصلاح الثغرات المرتفعة (خصوصًا `content-governance.ts:392`، و`join_proofs` في `firestore.rules:989`، ومزامنة `memberCount`، وترويسة `x-forwarded-for` في `server.ts`).
  2. تشغيل اختبارات Firestore Emulator فعلية ثم نشر القواعد المحدثة بموافقة المالك.
  3. إتمام المراجعة الشرعية البشرية والاختبار على أجهزة حقيقية.
- **الاستمرار في التطوير والاختبار الداخلي المحلي: `CONDITIONAL GO`.**

---

## حالة معالجة الثغرات الأمنية (SECURITY REMEDIATION)

> **نطاق التنفيذ:** معالجة جميع الثغرات المرتفعة (HIGH) ومعظم المتوسطة (MEDIUM) داخل **المشروع الأصلي نفسه محليًا فقط** — دون أي Push أو Deploy أو تعديل على Firebase الحية أو Vercel أو GitHub، ودون المساس بنص القرآن الكريم أو ملفات Tanzil أو بصمات SHA-256 أو محرك التسميع والمراجعة، ودون إضافة أي خدمة مدفوعة أو اشتراكات أو إعلانات.

### 1. ما تم إصلاحه محليًا بالفعل

#### الثغرات المرتفعة (HIGH)
1. **منع الاعتماد الذاتي للمحتوى وتأمين سجل التدقيق (`src/lib/content-governance.ts`، `firestore.rules`، `src/pages/AdminPage.tsx`):**
   - إزالة إعادة كتابة `authorUid` إلى `'editorial_catalog_source'` عند تطابقه مع `reviewerUid`.
   - إضافة دالة `validateContentReviewDecision()` التي ترفض صراحةً الاعتماد بالذكاء الاصطناعي أو غياب `authorUid` أو الاعتماد الذاتي.
   - إضافة حارس منع الاعتماد الذاتي على `content_reviews` نفسه (`incoming().status != 'approved' || incoming().authorUid != request.auth.uid`)، مع إلزام كتابة `content_reviews_audit/$(itemId)` ذريًا (`existsAfter` و`getAfter` متطابقان مع `reviewedByUid` و`status` و`request.time`).
   - تحويل `saveContentReviewDecision()` إلى دفعة ذرية واحدة (`writeBatch`) تكتب `content_reviews` و`content_reviews_audit` و`content_review_history` معًا دون ابتلاع الأخطاء، وعرض رسالة الخطأ للمراجع في `AdminPage.tsx`.
2. **تأمين `join_proofs` ومنع إعادة الاستخدام بعد تدوير رمز الدعوة (`firestore.rules`، `src/lib/study-groups.ts`):**
   - ربط إنشاء `join_proofs/{memberUid}` بالمجموعات النشطة `private_invite` وبمطابقة `inviteCode` مع `private/access` مع منع تعديل الإثبات (`allow update: if false`).
   - اشتراط `existsAfter(join_proofs)` + مطابقة `inviteCode` مع `private/access` الحالي + `createdAt == request.time` عند إنشاء العضوية، دون كشف `private/access` للطلاب أو العامة.
   - إضافة `rotateGroupInviteCode()` للمعلم/المدير لتدوير الرمز السري داخل `private/access`.
3. **حماية اتساق `memberCount` في مجموعات الدراسة (`firestore.rules`، `src/lib/study-groups.ts`):**
   - إزالة `memberCount` من قائمة الحقول المسموح بتعديلها مباشرةً في تحديث إعدادات المعلم مع اشتراط `maxMembers >= existing().memberCount`.
   - دعم حقل `lastRemovedUid` الاختياري لربط إنقاص `-1` بحذف العضو فعليًا في دفعة ذرية واحدة (`exists(members/lastRemovedUid) && !existsAfter(members/lastRemovedUid)`).
   - اشتراط إنقاص `memberCount` بـ `-1` أو حذف المجموعة بالكامل عند حذف وثيقة العضو.
4. **معالجة ترويسة IP ومحدد معدل الطلبات (`src/server/client-ip.ts`، `server.ts`، `.env.example`):**
   - تجاهل `X-Forwarded-For` تمامًا عندما يكون `TRUST_PROXY` غير مضبوط أو `0` (الاعتماد على عنوان المقبس فقط).
   - عند تفعيل `TRUST_PROXY` صراحةً: ضبط `app.set('trust proxy', hops)` وقراءة العنوان من أقصى اليمين خارج القفزات الموثوقة مع رفض الترويسات المشوّهة.
   - توثيق `TRUST_PROXY` و`ASSISTANT_DAILY_CAP` و`ASK_DAILY_CAP` في `.env.example` دون أي أسرار.
5. **تقييد كتابة الشارات والتقدم السحابي (`firestore.rules`، `src/pages/MemorizePage.tsx`، `src/lib/guest-store.ts`، `src/lib/platform-sync.ts`):**
   - قفل إنشاء `achievements` على `isAdmin()` فقط ومنع تعديلها (`allow update: if false`)، وإزالة كتابة العميل المباشرة لها من `MemorizePage.tsx` و`guest-store.ts`.
   - ضبط `family_accounts` عند الإنشاء على `memorizedAyahs == 0 && badgesCount == 0`، وعند التعديل بزيادات رتيبة محدودة (`<= dailySmallGoal` للآيات و`<= 10` للشارات).
   - ضبط `challenge_participations` على `0..1` عند الإنشاء وزيادة رتيبة `<= +1` بفارق زمني لا يقل عن 10 ثوانٍ عند التعديل، مع مواءمة المزامنة في `platform-sync.ts`.
   - **حد معماري صريح على باقة Spark المجانية:** بدون خادم Admin SDK خارجي، تبقى سجلات الحفظ والمراجعة والأذكار الشخصية (`memorization_progress` و`revision_records` و`dhikr_progress`) سجلات مُبلَّغ عنها من العميل بطبيعتها.

#### الثغرات المتوسطة (MEDIUM)
6. **إيقاف ابتلاع أخطاء الكتابة السحابية في المجموعات (`src/lib/study-groups.ts`):** إرجاع `{ ok: false, errorAr }` عند فشل الحفظ في Firestore في دوال الإنشاء والواجبات والتسليمات والمراجعة.
7. **إزالة قراءة `inviteCode` من الوثيقة العامة (`src/lib/study-groups.ts`):** تنظيف `listAccessibleStudyGroups` و`lookupPrivateGroupByIdAndCode` و`joinPrivateCloudGroupByIdAndCode`.
8. **عزل وتنظيف بيانات الأجهزة المشتركة (`src/lib/local-data-isolation.ts`، `src/lib/study-groups.ts`، `src/lib/religious-qa.ts`، `src/lib/mushaf-storage.ts`):**
   - ربط مفاتيح `hifz_study_groups_v1:` و`hifz-ask-religion-history-v1:` و`hifz-mushaf-progress-v1:` و`hifz-parent-pin-lockout-v1:` بنطاق المستخدم عبر `getScopedStorageKey()` مع إبقاء نطاق `guest` متوافقًا وإضافة الثلاثة الأولى للنسخ الاحتياطي (واستثناء قفل رمز ولي الأمر).
   - إعادة `activeLocalScope` إلى `'guest'` عند تسجيل الخروج/المسح وإضافة `clearUserIndexedDbStores()` لحذف مخازن المستخدم المحلية مع **الحفاظ** على `hifz_verified_quran_v1`.
9. **توسيع تنظيف حذف الحساب (`src/lib/study-groups.ts`، `src/context/AuthContext.tsx`، `firestore.rules`):**
   - إضافة قاعدة `collectionGroup` لـ `members` (`match /{path=**}/members/{memberUid}`) لدعم اكتشاف العضويات السحابية من أي جهاز وإنقاص `memberCount` ذريًا عند حذف حساب الطالب.
   - توسيع `deleteStudyGroupWithChildren()` لمعالجة أكثر من 100 وثيقة وحذف `members` و`join_proofs` والمجموعة ذريًا.
   - استدعاء `clearUserIndexedDbStores()` داخل `deleteAllUserData()`.
10. **إيقاف قراءة حقول المراجعة القديمة من الوثيقة العامة (`src/lib/content-governance.ts`):** قصر قراءة المراجعين والملاحظات على `content_reviews_audit`.
11. **توحيد ترويسة نطاق محدد الطلبات (`src/server/ask-religion-core.ts`):** إرجاع `X-RateLimit-Scope: process-memory-only` في استجابات النجاح والخطأ كذلك وليس `429` فقط.
12. **جعل قفل محاولات رمز ولي الأمر مستمرًا عبر إعادة التحميل (`src/lib/kids-progress.ts`، `src/components/kids/KidsParentDashboard.tsx`):** تخزين عداد المحاولات والقفل المتصاعد (`60s → 300s → 900s` بعد 5 محاولات) محليًا لكل نطاق مستخدم مع توضيح أنه قفل راحة محلي لا تحقق قانوني من الهوية.
13. **فحص `admin` Custom Claim في العميل (`src/context/AuthContext.tsx`، `src/lib/rbac.ts`):** التحقق من `getIdTokenResult().claims.admin === true` مع بقاء إيميل المالك الموثق بديلًا مؤقتًا حتى تفعيل الـ Claim خارج التطبيق، وتصفير الحالة عند تسجيل الخروج.

#### ملاحظة باقية أُغلقت لاحقًا في جولة الإكمال الشامل
- **البند 14 (`src/lib/firestore-errors.ts:75`):** **أُغلق بالكامل** — تم استبدال `throw new Error(JSON.stringify(errInfo))` برسالة منقّحة لا تتضمن `userId` أو `email` أو `providerInfo`.

### 2. استكمال جولة الإكمال الشامل النهائية (ULTIMATE MASTER COMPLETION)
- **توحيد حماية عنوان IP في دوال الخادم السحابي (`api/ask-religion.ts`، `api/assistant.ts`):** استبدال القراءة المباشرة للطرف الأيسر من `x-forwarded-for` بمحلّل `resolveTrustedClientIp` المشترك مع `server.ts`، وإضافة سقف حجم جسم الطلب `64 KB` في `api/ask-religion.ts`.
- **تضييق معالجة الأخطاء في حذف المجموعة (`src/lib/study-groups.ts`):** عدم تجاهل أي خطأ سوى `not-found` عند حذف `private/access` حتى لا تختفي أخطاء الصلاحيات.
- **تفعيل زر تدوير رمز الدعوة في الواجهة (`src/pages/ChallengesPage.tsx`):** ربط دالة `rotateGroupInviteCode` بزر ظاهر للمعلم داخل المجموعات الخاصة (`private_invite`) لإبطال الرمز القديم وإثباتاته فورًا مع إظهار حالة التحميل والرسالة الفعلية للنجاح أو الفشل.
- **إنشاء سجل المراجعة الشرعية البشرية الكامل (`docs/HUMAN_REVIEW_REGISTER_136.md`):** حصر جميع العناصر الـ136 آليًا من `buildGovernedCatalog()` (`aqidah: 14`, `worship: 23`, `prophets: 25`, `seerah_kids: 20`, `manners: 17`, `adhkar: 17`, `games: 20`) بحالة `pending_review` وأعمدة مراجع/تاريخ/نتيجة فارغة عمدًا دون أي اعتماد آلي.
- **إنشاء قائمة الإطلاق النهائية (`docs/FINAL_LAUNCH_CHECKLIST.md`):** قائمة تحقق عملية تغطي البوابات الآلية والمحاكي والأجهزة الحقيقية الأربعة والمراجعة الشرعية والنشر على نفس المشروع والنطاق (`https://hifz-by-amir.vercel.app/`).

### 3. ملخص حالة المنظومة الفعلية (دون نسب تقديرية مضللة)
- **القرآن الكريم والمصحف النصي والحفظ والمراجعة والتسميع:** مكتملة ومختبرة آليًا (`Tanzil v1.1`، 114 سورة، 6,236 آية، 604 صفحات نصية، 8 قراء، توحيد القارئ الافتراضي، التسميع المباشر `SpeechRecognition` مع حماية الصدى ومنع تخطي الكلمات، SM-2، `HIFZ Intelligence`، `Rescue`).
- **المصحف المصوّر (604 صفحات صور):** يعمل تدريجيًا عبر الشبكة أو IndexedDB؛ الصور غير مدمجة داخل `public/mushaf/` محليًا.
- **المحتوى الديني والأذكار:** 38 سجل ذكر (32 ظاهرًا بمرجع مصدري موثق وبانتظار توقيع بشري، و6 موقوفة في `docs/ADHKAR_HUMAN_REVIEW_REGISTER.md`). الـ136 عنصرًا المحكومة كلها `pending_review` في `docs/HUMAN_REVIEW_REGISTER_136.md`. هياكل العلوم الشرعية المتقدمة (`ADVANCED_PLANNED_SYLLABI`) مخطّطة جزئيًا.
- **براعم الإيمان والأطفال ولوحة ولي الأمر:** مكتملة محليًا (الأعمار 4–15، 25 نبيًا دون تجسيد أو حوارات مخترعة، PBKDF2-HMAC-SHA256 مع قفل محاولات متصاعد مستمر عبر إعادة التحميل، توثيق موافقة ولي الأمر محليًا).
- **الأسرة والمجموعات والمعلم والتحديات والمكافآت:** مكتملة (مع زر تدوير رمز الدعوة، عزل `private/access`، ذرية `memberCount`، هدايا مجانية 100% دون شراء/إعلانات). قيود الباقة المجانية Spark موثقة: السجلات الشخصية مُبلَّغ عنها من العميل، ولا توجد إشعارات خلفية عند إغلاق التطبيق (Web Push / FCM).
- **الذكاء الاصطناعي:** معزول على الخادم (`/api/assistant` و`/api/ask-religion`) بضوابط ضد توليد آيات أو فتاوى، مع ترويسة `X-RateLimit-Scope: process-memory-only` وتحديد معدل طلبات في الذاكرة وسقف يومي.
- **PWA وOffline وإمكانية الوصول:** مكتملة محليًا (`dist/sw.js`، RTL، وضع داكن/فاتح، أحجام الخطوط، التباين العالي، وضع التركيز، دعم كبار السن، النسخ الاحتياطي والاستعادة مع تحديث الواجهة الحي).

### 4. نتائج الاختبارات والفحوصات المُنفَّذة فعليًا بعد جميع الإصلاحات
| الفحص | الأمر | النتيجة |
| --- | --- | --- |
| اختبارات المنصة + حزمة معالجة الأمان وجاهزية الإطلاق | `npx tsx scripts/run-platform-tests.ts` | نجح (`PLATFORM_TEST_EXIT=0`) |
| الاختبارات الأساسية وسلامة القرآن | `npm test` | نجح (`TEST_EXIT=0`) |
| فحص قواعد Firestore (ثابت) | `npx eslint firestore.rules` | نجح (`ESLINT_RULES_EXIT=0`) |
| فحص TypeScript | `lint_applet` (`tsc --noEmit`) | نجح دون أخطاء |
| بناء الإنتاج | `compile_applet` (`vite build`) | نجح (`Build succeeded - the applet is compiled`) |
| سلامة القرآن (Tanzil الخام) | `sha256sum data/quran/tanzil-uthmani-v1.1.txt` | مطابق: `18c719bb3ba26d32ef457f40dad77cd28c4c5a34156833e26a8e5fcfdd246fb1` |
| سلامة القرآن (JSON) | `sha256sum public/quran/quran-uthmani.json` | مطابق: `9617199a38274c6fe324955d206db64ac042fb962df5407f860c115aa6c4ef77` |

### 5. الاختبارات غير المُنفَّذة وأسبابها (تصريح صريح)
- **اختبارات Firebase Emulator (`tests/firestore.rules.test.ts`):** لم تُنفَّذ فعليًا في هذه البيئة لغياب `java` وعدم تثبيت `@firebase/rules-unit-testing` وعدم وجود `~/.cache/firebase/emulators`.
- **اختبارات الأجهزة الحقيقية (Android Chrome / Android PWA / iOS Safari / iOS PWA):** لم تُنفَّذ لعدم توفر أجهزة فعلية داخل البيئة؛ القائمة الكاملة في `docs/FINAL_LAUNCH_CHECKLIST.md`.
- **فحص المزامنة الفعلية بين حسابين وجهازين على قاعدة حية:** مؤجل لما بعد تشغيل المحاكي ونشر `firestore.rules` بموافقة المالك.

### 6. البوابات الخارجية والبشرية المتبقية قبل الإطلاق العام
1. تشغيل اختبارات `tests/firestore.rules.test.ts` فعليًا على Firebase Emulator والتحقق من نجاحها.
2. نشر قواعد `firestore.rules` المحدثة إلى المشروع الحي بعد موافقة المالك الصريحة.
3. تعيين Custom Claim (`admin: true`) لحساب المالك عبر Firebase Admin خارج التطبيق، ثم إزالة بديل الإيميل المؤقت.
4. ضبط `TRUST_PROXY=1` (وفق عدد القفزات الموثوقة) على منصة الاستضافة وتوفير محدد معدل طلبات موزع (Redis/Cloudflare/WAF) قبل الحركة الكثيفة.
5. إتمام المراجعة الشرعية البشرية الموقعة لملف القرآن (`public/quran/quran-manifest.json`) وجميع العناصر الـ136 (`docs/HUMAN_REVIEW_REGISTER_136.md`) والأذكار الموقوفة (`docs/ADHKAR_HUMAN_REVIEW_REGISTER.md`).
6. حسم قرار المالك بشأن روابط `islamhouse.com` السبعة في `src/lib/islamic-library.ts`، وقرار استضافة صور المصحف الـ604 (`VITE_MUSHAF_CDN_URL` أو محليًا).
7. تنفيذ اختبارات الأجهزة الحقيقية الأربعة الموثقة في `docs/FINAL_LAUNCH_CHECKLIST.md`.

### 7. إغلاق جولة التسليم النهائي (ABSOLUTE FINAL COMPLETION & HANDOVER)
- **منع الرفض غير المعالج في `src/pages/AdminPage.tsx`:** تسجيل الخطأ بشكل منقّح مع إبقاء رسالة الرفض العربية واضحة للمراجع دون رمي استثناء غير معالج.
- **تصفير كامل لحالة لوحة ولي الأمر عند تبديل الحساب (`src/pages/KidsPage.tsx` و`src/components/kids/KidsParentDashboard.tsx`):** إضافة `key={user?.uid ?? 'guest'}` وإعادة ضبط `unlocked` ومسودات الرمز والقفل عند تغيّر المستخدم فقط (دون إخفاء رسالة نجاح حفظ الرمز الجديد).
- **وثائق التسليم المعتمدة:**
  - `docs/FINAL_PROJECT_HANDOVER.md` (التقرير النهائي الشامل).
  - `docs/FINAL_OWNER_ACTIONS.md` (الإجراءات الخارجية المستحيلة داخل بيئة التطوير فقط).
  - `docs/FINAL_LAUNCH_CHECKLIST.md` (قائمة جاهزية الإطلاق المفصولة تقنيًا وأمنيًا وشرعيًا وعلى الأجهزة).
  - `docs/HUMAN_REVIEW_REGISTER_136.md` و`docs/ADHKAR_HUMAN_REVIEW_REGISTER.md` (سجلات المراجعة البشرية).
- **آخر تحقق آلي مُنفَّذ بعد التعديل:** `PLATFORM_TEST_EXIT=0` · `TEST_EXIT=0` · `ESLINT_RULES_EXIT=0` · `tsc --noEmit` ناجح · `vite build` ناجح · بصمات SHA-256 للقرآن مطابقة تمامًا.

### 8. القرار النهائي
- **الجاهزية التقنية المحلية:** مكتملة.
- **الإطلاق العام للجمهور على `https://hifz-by-amir.vercel.app/`:** **`NO-GO`** إلى حين إتمام بنود `docs/FINAL_OWNER_ACTIONS.md`.






### 9. منظومة «رحلة الذكر — DHIKR JOURNEY» (ترقية `#/dhikr` الحالية دون تكرار)
- **التنفيذ المحلي الكامل:**
  - `src/lib/dhikr-tasbih-engine.ts`: الأذكار الـ8 الأساسية المطلوبة (محمية من الحذف)، الأذكار الشخصية المخصصة المنفصلة عن القائمة الموثقة، المفضلة وإعادة الترتيب، عداد ذكي مع تراجع وإعادة تعيين مؤكدة ودعم أرقام كبيرة، أهداف شخصية قابلة للتعديل والإيقاف (مبتدئ / متوسط / متقدم / مخصص) ومحطات متكيفة وتحديات اختيارية (يوم/أسبوع/شهر)، منظومة صناديق الهدايا غير المكررة ضمن الدورة الحالية (16 هدية مجانية موزعة على 4 فئات: خلفيات SVG مولدة أصلية، بطاقات معرفية، ثيمات وألقاب غير دينية وشهادات تقدير SVG، ومسارات صوتية/تعليمية داخلية)، تدوير دورة جديدة مع حفظ كامل سجل «خزانة هداياي»، فحص أمان الروابط، صوت Web Audio اختياري، مزامنة سحابية اختيارية، وإدارة كتالوج الهدايا للمشرف.
  - `src/components/dhikr/DhikrTasbihJourney.tsx`: واجهة فاخرة بالأسود الملكي والذهب (متوافقة مع الوضعين الفاتح والداكن وRTL) تضم الشاشات الـ11 المترابطة كاملةً.
  - `src/pages/DhikrPage.tsx`: مبدّل نظيف بين «رحلة الذكر والتسبيح الذكي» و«الأذكار المأثورة اليومية الموثقة» مع الحفاظ على 100% من الأذكار الموثقة السابقة.
  - `src/components/admin/DhikrGiftsAdminPanel.tsx` مدمج داخل `src/pages/AdminPage.tsx` (تحت صلاحية `access.canManagePlatform` فقط، دون لوحة إدارة مكررة).
  - `src/pages/HomePage.tsx` و`src/lib/navigation-config.ts` و`src/App.tsx`: بطاقة وصول بارزة لرحلة الذكر من الرئيسية وتمرير `onNavigate`.
  - `src/lib/local-data-isolation.ts`: تسجيل `hifz_dhikr_tasbih_v1:` و`hifz_dhikr_tasbih_notified_v1:` لعزل المستخدم والنسخ الاحتياطي.
  - `firestore.rules` (تحديث محلي فقط — غير منشور): إضافة قواعد `dhikr_gifts_catalog` (كتابة/حذف للمشرف المعتمد فقط مع تحقق من الروابط) و`dhikr_tasbih_state` (وصول مالك الحساب الموثق فقط).
  - `scripts/run-dhikr-journey-tests.ts`: مجموعة اختبارات آلية مخصصة تغطي جميع ثوابت العداد والتراجع والأهداف والصناديق وعدم التكرار والدورة الجديدة والأمان والعزل.
- **ملاحظة شفافة:** لم تصل صورة مرجعية مرفقة ضمن الرسالة، لذا بُني التصميم وفق الوصف المطلوب (دوائر الأذكار الذهبية والعداد المركزي الفاخر بالأسود والذهب).
- **بوابات إضافية على المالك:** نشر `firestore.rules` المحدثة وتشغيل اختبار المحاكي بعد توفر Java، واختبار الهواتف الفعلية.

### 10. ترقية «HIFZ TREASURE VAULT — خزانة الكنوز» (داخل رحلة الذكر القائمة دون تكرار)
- **توزيع الكتالوج الفعلي (`52` كنزًا مجانيًا فريدًا دون أي إعلانات أو اشتراكات أو نصوص دينية مخترعة):**
  - **المجموعة الأولى — كنوز رقمية قابلة للتنزيل والاستخدام خارج/داخل التطبيق:** `29` كنزًا (خلفيات هاتف، خلفيات حاسوب، لوحات فنية، زخارف هندسية، بطاقات أذكار موثقة حرفيًا من `src/data/verifiedAdhkarAdditions.ts`، شهادات تقدير قابلة للتخصيص بالاسم والألوان والمقاس، مراجع مكتبة مرتبطة بـ `src/lib/islamic-library.ts`، باقتان متناسقتان من 3 مقاسات، بطاقات سيرة موثقة حرفيًا من `src/data/seerahContent.ts`، وروابط وسائط/تعلّم مرخصة).
  - **المجموعة الثانية — مقتنيات حصرية قابلة للتفعيل المباشر داخل التطبيق:** `23` مقتنى (ثيمات منها الثيم الجديد `obsidian-rose`، أشكال العداد المركزي، إطارات العداد الزخرفية، تأثيرات الضغط، أغلفة خزانة «كنوزي»، أنماط عرض المحطات، إطارات الملف الرمزي، خلفيات رحلة الذكر، أنماط البطاقات، وألقاب تحفيزية غير دينية) — كلها قابلة للإيقاف والرجوع للشكل الافتراضي بضغطة واحدة، دون أي أفضلية إدارية أو أمنية.
  - **المستويات الجمالية الـ5 (تنظيم بصري فقط وليست مراتب دينية):** اليومية (`11`) · المميزة (`14`) · النادرة (`11`) · الملكية (`11`) · الاستثنائية (`5`).
  - **التوزيع حسب الفئات:** بصرية (`11`) · معرفية (`12`) · تحفيزية ومقتنيات (`25`) · وسائط/صوتيات (`4`).
- **الملفات الجديدة والمعدّلة:**
  - `src/lib/treasure-vault-assets.ts` (الأنواع، السجلات الـ10، مولّدات SVG الآمنة المحمية ضد حقن XML، ومحولات البيانات الموثقة).
  - `src/lib/treasure-vault-catalog.ts` (الكتالوج الموحد ذو الـ52 كنزًا مع توافق خلفي كامل مع الـ16 معرّفًا السابقين).
  - `src/lib/dhikr-tasbih-engine.ts` (حماية تفعيل المقتنيات المملوكة فقط، دعم حالات النشر `published`/`hidden`/`in_review`، رصد الملكية السابقة عبر الدورات، التخصيص وسجل الاستخدام والبحث).
  - `src/components/dhikr/TreasureVaultChest.tsx` (صندوق كنز ثلاثي الأبعاد خفيف بالأسود الملكي والذهب، زر «تخطي الحركة»، احترام `prefers-reduced-motion`، وصوت اختياري).
  - `src/components/dhikr/TreasureVaultCabinet.tsx` (خزانة «كنوزي» مع البحث والفلترة ونافذة المعاينة الكاملة قبل الاختيار وبعده واستوديو التخصيص وتنزيل باقات الـ3 مقاسات).
  - `src/components/dhikr/DhikrTasbihJourney.tsx` (ربط الصندوق الجديد والمعاينة قبل الاختيار وتطبيق المقتنيات حيًا على العداد والمحطات والخلفية والملف الرمزي).
  - `src/components/admin/DhikrGiftsAdminPanel.tsx` (إضافة حقول المستوى، المجموعة، حالة النشر، نوع الملف، موضع/قيمة المقتنى، المرجع الموثق، وقابلية التخصيص مع فلاتر المستوى والحالة).
  - `firestore.rules` (تحديث محلي فقط — غير منشور — للتحقق من الحقول والقيم الجديدة).
  - `scripts/run-dhikr-journey-tests.ts` (توسيع الاختبارات لـ17 محورًا تغطي الكتالوج والحالات والتفعيل والملكية السابقة والتخصيص والمصادر والهروب من XML وقواعد الأمان).
- **المتبقي خارج بيئة التطوير (إجراءات المالك):** تشغيل اختبارات `tests/firestore.rules.test.ts` على Firebase Emulator، نشر `firestore.rules` الحية بعد الموافقة، واختبار الأجهزة الحقيقية (iOS/Android).

