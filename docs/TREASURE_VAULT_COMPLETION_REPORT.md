# تقرير إكمال خزانة الكنوز — HIFZ TREASURE VAULT COMPLETION REPORT

> **المشروع:** HIFZ by AMIR (حِفْظ بواسطة أمير)  
> **النطاق:** تطوير محلي عالي الجودة دون أي نشر أو دفع إلى Git أو تعديل على Firebase الحية.  
> **الحالة العامة:** **`READY FOR HUMAN TESTING`** (مكتمل تقنيًا محليًا وجاهز للاختبار البشري وعلى الأجهزة الحقيقية قبل أي إطلاق عام).

---

## 1. ملخص تنفيذي للإصلاحات المنفّذة

| المحور | المشكلة السابقة | الإصلاح الفعلي المنفَّذ | الملفات |
|---|---|---|---|
| التفاف النص العربي واقتطاع الأحاديث | دالة `wrapArabicLines` كانت تقطع الكلمات عند تجاوز `maxLines` وتقتطع `sourceRefAr` و`gradeAr` و`sourcesAr` | استبدالها بـ `wrapArabicWords` الخالية من الاقتطاع مع حساب طول الأحرف الأساسية (تجاهل التشكيل في قياس العرض فقط دون حذف أي حركة) وحساب **ارتفاع SVG ديناميكي** يتسع لكل النصوص الكاملة | `src/lib/treasure-vault-assets.ts` |
| تميّز الأشكال الهندسية للخلفيات | 4 أشكال هندسية فقط موزعة على 9 أسماء | تنفيذ **9 تكوينات هندسية متجهة مستقلة بالكامل** (`royal-arch`, `emerald-star`, `dawn-geometry`, `sapphire-rings`, `imperial-mashrabiya`, `arabesque-medallion`, `andalusian-dome`, `kufic-lattice`, `star-rosette`) + زخارف زوايا | `src/lib/treasure-vault-assets.ts` |
| صيغ التصدير والتنزيل | SVG فقط | إضافة وحدة `treasure-vault-exports.ts` صفرية التبعيات والمدفوعات: **PNG**، **JPG** (مع خلفية مصمتة)، **PDF 1.4** حقيقي محلي، **ZIP** (CRC32 + STORE) لحزم الخلفيات، إضافةً إلى `SVG` المحقق أمنيًا | `src/lib/treasure-vault-exports.ts`, `src/components/dhikr/TreasureVaultCabinet.tsx` |
| باقات الخلفيات `wallpaper_pack` | تنزيل متتابع بـ `setTimeout` دون معاينة العناصر الثلاثة ودون دعم `packStyles` في السحابة/القواعد | عرض معاينة حية لجميع العناصر الـ3 ومقاساتها + تنزيل **ZIP واحد** (SVG أو PNG) + أزرار تنزيل فردية صريحة + دعم `packStyles` في `fetchDhikrGiftsCatalog` و`saveDhikrGiftAdmin` و`firestore.rules` المحلية | `src/lib/dhikr-tasbih-engine.ts`, `src/components/dhikr/TreasureVaultCabinet.tsx`, `firestore.rules` |
| قفل أنماط البطاقات `card_style` | اللوحات الأربع متاحة للجميع دون التحقق من الملكية | بقاء الذهبي والزمردي مجانيين/افتراضيين للجميع، وقفل `sapphire-calm` و`rose-obsidian` بملكية `sapphire-ivory` و`rose-obsidian` في الواجهة وفي `saveGiftCustomization` | `src/lib/treasure-vault-assets.ts`, `src/lib/dhikr-tasbih-engine.ts`, `src/components/dhikr/TreasureVaultCabinet.tsx` |
| عناصر `media_link` (7 عناصر) | مجرد روابط لصفحات مجانية | إضافة بطاقات خطط قراءة وتدبر واستماع منظمة ومصادقة الصياغة (`CURATED_PATHWAY_GUIDES`) قابلة للمعاينة والتنزيل بـ SVG/PNG/JPG/PDF مع إيضاح أنها إحالات لأقسام مجانية | `src/lib/treasure-vault-assets.ts`, `src/lib/treasure-vault-catalog.ts` |
| مراجع المكتبة `library_reference` (3 عناصر) | رابط المصدر الرسمي غير قابل للنقر داخل المعاينة | إضافة بطاقة مرجعية قابلة للتنزيل + رابط رسمي قابل للنقر محقق بـ `isSafeGiftUrl` داخل `TreasurePreviewModal` ونافذة الكشف في `MysteryTreasureBoxes` | `src/components/dhikr/TreasureVaultCabinet.tsx`, `src/components/dhikr/MysteryTreasureBoxes.tsx` |
| تكافؤ أوضاع المسبحة الثلاثة | `counter_shape`/`counter_frame` في الدائري فقط، و`tap_effect` غائب في ثلاثي الأبعاد | تطبيق الثلاثة بشكل متسق في الأوضاع الثلاثة (`royal-circular`, `royal-3d-beads`, `royal-watch`) مع الحفاظ على العداد الواحد واحترام `reduceMotion` و`pageVisible` + تصدير `CollectibleMiniPreview` | `src/components/dhikr/RoyalTasbihViews.tsx` |
| لوحة المشرف ومراجعة المحتوى | غياب حقول `wallpaperStyle` و`packStyles` و`unlockThemeId` و`unlockTitleAr` والمعاينة الحية وحاجز نشر `needs_review` | إضافة الحقول الأربعة + معاينة حية قبل الحفظ + منع نشر أي عنصر `rightsStatus === 'needs_review'` في الواجهة والمحرك وقواعد `firestore.rules` المحلية + توضيح أن سجل التدقيق محلي للجهاز فقط | `src/components/admin/DhikrGiftsAdminPanel.tsx`, `src/lib/dhikr-tasbih-engine.ts`, `firestore.rules` |
| مزامنة التعارضات المحلية/السحابية | كان الدمج يعمل فقط عند `remote.clientUpdatedAtMs > local` | توحيد الدمج دائمًا عند وجود `remote.payloadJson` بعمل Union لـ `cabinet` و`mysteryBoxHistory` وحفظ أي صندوق مقفل محليًا | `src/lib/dhikr-tasbih-engine.ts` |

## 2. ما لم يتغيّر (حماية المشروع الأصلي)
- لم يُحذف أو يُعد تسمية أي معرّف من معرّفات الكتالوج الـ52.
- لم تُعدّل ملفات القرآن/Tanzil أو بصمات SHA-256.
- لم تُضف أي خدمات مدفوعة أو اشتراكات أو إعلانات أو Cloud Functions.
- لم تُنفّذ أي أوامر Git أو نشر أو تعديل على Firebase الحية.
