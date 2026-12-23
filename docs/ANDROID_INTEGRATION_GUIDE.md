# دليل ربط تطبيق Android المستقل (Kotlin + Jetpack Compose) بمنصة HIFZ by AMIR – حِفْظ بواسطة أمير

تشارك نسخة الموقع وتطبيق Android **نفس مشروع Firebase ونفس قاعدة البيانات وقواعد الحماية ونفس ملف النص القرآني وبصمته الرقمية**.

## 1. بيانات الربط المشتركة (نفس قاعدة الموقع تمامًا)
- **Firebase Project ID:** `intense-fabric-p3x0l`
- **Firestore Database ID:** `ai-studio-hifz-5bf7faf1-49b0-4fd8-9ee9-3dd4bd46ba21`
- **قواعد الحماية:** `/firestore.rules` (منشورة ومطبّقة على جميع العملاء: Web وAndroid)
- **مخطط البيانات المرجعي:** `/firebase-blueprint.json`

> مهمة: عند إنشاء Firebase Firestore instance في Kotlin، مرّر اسم قاعدة البيانات صراحةً ولا تستخدم `(default)`:
> ```kotlin
> val db = FirebaseFirestore.getInstance(FirebaseApp.getInstance(), "ai-studio-hifz-5bf7faf1-49b0-4fd8-9ee9-3dd4bd46ba21")
> ```

## 2. خطوات الإعداد في Android Studio (مجاني تمامًا)
1. أنشئ مشروع **Empty Activity (Jetpack Compose)** باللغة **Kotlin** وتطبيق اسم `HIFZ by AMIR – حِفْظ بواسطة أمير` واستخدم الأيقونتين `/public/hifz-icon.svg` (فاتح) و`/public/hifz-icon-dark.svg` (داكن).
2. داخل Firebase Console لنفس المشروع `intense-fabric-p3x0l`:
   - أضف تطبيق Android وسجّل Package Name (مثل `app.hifz.quran`) و`SHA-1`.
   - حمّل ملف `google-services.json` وضعه داخل مجلد `app/`.
3. أضف الحزم المجانية في `build.gradle.kts`:
   - `firebase-bom`
   - `firebase-auth`
   - `firebase-firestore`
   - `androidx.media3:media3-exoplayer` (لتشغيل تلاوة `EveryAyah.com` والتحكم بالسرعة والتكرار)
4. انسخ الملفين التاليين كما هما دون تعديل إلى `app/src/main/assets/quran/`:
   - `public/quran/quran-uthmani.json`
   - `public/quran/quran-manifest.json`
5. شغّل فحص **SHA-256** باستخدام `MessageDigest.getInstance("SHA-256")` عند فتح المصحف؛ إذا اختلفت البصمة عن `bundleSha256` داخل `quran-manifest.json` أوقف العرض فورًا (Fail-Closed).

## 3. هيكل المجلدات المقترح لـ Kotlin + Jetpack Compose
```text
app/src/main/java/app/hifz/quran/
├── data/
│   ├── firebase/HifzFirebaseProvider.kt      # Auth + Firestore (databaseId الصريح)
│   ├── quran/QuranVerifier.kt                # فحص SHA-256 قبل قراءة أي سورة
│   ├── audio/EveryAyahPlayer.kt              # ExoPlayer + تكرار الآية/النطاق والسرعة
│   └── local/LocalRecitationStore.kt         # حفظ تسجيلات الميكروفون محليًا فقط
├── ui/
│   ├── theme/HifzTheme.kt                    # نفس ألوان الويب (#1B5E4A / #F7F6F2 / #111614)
│   ├── screens/HomeScreen.kt
│   ├── screens/MemorizeScreen.kt
│   ├── screens/ReviewScreen.kt
│   ├── screens/ReciteScreen.kt
│   ├── screens/TajweedScreen.kt
│   ├── screens/KidsScreen.kt
│   └── screens/DashboardScreen.kt
└── MainActivity.kt
```

## 4. المجموعات المشتركة في Firestore
تُستخدم نفس الأسماء والحقول الموثقة في `/firebase-blueprint.json`:
`users`, `user_settings`, `memorization_progress`, `revision_records`, `recitation_sessions`, `quiz_attempts`, `achievements`, `family_accounts`, `notifications`, `tajweed_lessons`, `content_sources`, `system_logs`.

## 5. تنبيه ما قبل الإطلاق العام
- لا يُنشر تطبيق الويب ولا تطبيق Android للجمهور قبل **مراجعة بشرية متخصصة** لنص القرآن المعتمد، والتحقق من تفعيل **Email/Password** في Firebase Console إذا رغبت به بجانب Google Sign-In.
