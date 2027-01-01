# جرد أصول خزانة الكنوز (52 كنزًا) — HIFZ TREASURE VAULT ASSET INVENTORY

> **إجمالي العناصر:** `52` معرّفًا فريدًا محفوظًا بالكامل دون حذف أو إعادة تسمية.  
> **الأحكام:** **`READY`** = جاهز تقنيًا ومُختبر محليًا | **`PARTIALLY READY`** = جاهز تقنيًا لكن يعتمد على أصول/روابط خارجية أو مراجعة بشرية أو خط الجهاز عند التصدير كـ SVG.  
> **ملاحظة:** جميع الاختبارات المنفّذة محلية في Node.js/TypeScript (`run-treasure-vault-tests.ts`, `run-dhikr-journey-tests.ts`). المعاينة على متصفح وجهاز حقيقي لم تُنفَّذ آليًا بعد.

---

## ملخص العدّ الفعلي

| الفئة | العدد | الحالة التقنية المحلية | التصدير / التفعيل المتاح |
|---|---:|---|---|
| خلفيات الهاتف (`wallpaper_mobile`) | 3 | **READY** (3 أشكال هندسية مستقلة) | SVG / PNG / JPG / PDF + تخصيص الاسم واللوحة |
| خلفيات الكمبيوتر (`wallpaper_desktop`) | 2 | **READY** (أشكال هندسية مستقلة) | SVG / PNG / JPG / PDF + تخصيص |
| لوحات فنية رقمية (`art_panel`) | 2 | **READY** (أشكال هندسية مستقلة) | SVG / PNG / JPG / PDF + تخصيص |
| زخارف هندسية وتصاميم (`geometry_design`) | 2 | **READY** (أشكال هندسية مستقلة) | SVG / PNG / JPG / PDF + تخصيص |
| بطاقات أذكار موثقة (`verified_dhikr_card`) | 3 | **READY** تقنيًا (نص كامل بالتشكيل دون اقتطاع) | SVG / PNG / JPG / PDF + مصدر ودرجة كاملان (تبقى المراجعة البشرية لمطابقة الأذكار بندًا عامًا في سجل المراجعة) |
| شهادات تقدير قابلة للتخصيص (`certificate`) | 2 | **READY** | SVG / PNG / JPG / PDF + اسم مخصص اختياري |
| باقات خلفيات متناسقة (`wallpaper_pack`) | 2 | **READY** محليًا (معاينة 3 عناصر + ZIP) | ZIP (SVG / PNG) + تنزيل فردي لكل مقاس (حفظ `packStyles` سحابيًا يتطلب نشر القواعد المحلية المحدّثة) |
| بطاقات السيرة التعليمية (`seerah_card`) | 3 | **READY** تقنيًا (نص كامل دون اقتطاع) | SVG / PNG / JPG / PDF |
| مراجع المكتبة (`library_reference`) | 3 | **PARTIALLY READY** (بطاقة مرجعية جاهزة؛ الروابط الرسمية تخضع لمراجعة التراخيص البشرية) | SVG / PNG / JPG / PDF + رابط رسمي محقق وقابل للنقر |
| بطاقات خطط الدراسة والوصول السريع (`media_link`) | 7 | **READY** كبطاقات إرشادية + وصول لأقسام مجانية | SVG / PNG / JPG / PDF + فتح القسم الداخلي المجاني |
| مقتنيات داخل التطبيق (`collectible`) | 23 | **READY** (مع معاينة حية `CollectibleMiniPreview` + تكافؤ الأوضاع الثلاثة + قفل `card_style`) | تفعيل فوري واستعادة للافتراضي |
| **الإجمالي** | **52** | **49 READY تقنيًا + 3 PARTIALLY READY (مراجع خارجية/تراخيص)** | — |

## قائمة المعرّفات الـ52 المحفوظة

1. `gift_vis_royal_arch` — `wallpaper_mobile` (`royal-arch`) — READY
2. `gift_vis_emerald_star` — `wallpaper_mobile` (`emerald-star`) — READY
3. `gift_vis_sapphire_rings` — `wallpaper_mobile` (`sapphire-rings`) — READY
4. `gift_vis_dawn_geometry` — `wallpaper_desktop` (`dawn-geometry`) — READY
5. `gift_vis_imperial_mashrabiya` — `wallpaper_desktop` (`imperial-mashrabiya`) — READY
6. `gift_art_arabesque` — `art_panel` (`arabesque-medallion`) — READY
7. `gift_art_andalusian` — `art_panel` (`andalusian-dome`) — READY
8. `gift_geo_kufic_lattice` — `geometry_design` (`kufic-lattice`) — READY
9. `gift_geo_star_rosette` — `geometry_design` (`star-rosette`) — READY
10. `gift_dhikr_sayyid_istighfar` — `verified_dhikr_card` (`dh-v-sayyid-istighfar`) — READY تقنيًا (100% verbatim)
11. `gift_dhikr_asbahna` — `verified_dhikr_card` (`dh-v-asbahna-full`) — READY تقنيًا (100% verbatim)
12. `gift_dhikr_bika_asbahna` — `verified_dhikr_card` (`dh-v-bika-asbahna`) — READY تقنيًا (100% verbatim)
13. `gift_cert_royal` — `certificate` — READY
14. `gift_cert_emerald` — `certificate` — READY
15. `gift_knw_library` — `library_reference` (`lib-quran-tanzil`) — PARTIALLY READY (رابط خارجي `qurancomplex.gov.sa` للمصدر الرسمي)
16. `gift_knw_lib_muyassar` — `library_reference` (`lib-tafsir-muyassar`) — PARTIALLY READY (مراجعة ترخيص بشرية + رابط رسمي)
17. `gift_knw_lib_bukhari` — `library_reference` (`lib-hadith-bukhari`) — PARTIALLY READY (رابط رسمي/داخلي ومراجعة ترخيص)
18. `gift_knw_seerah` — `media_link` (`#/seerah` pathway card) — READY
19. `gift_knw_tafsir` — `media_link` (`#/tafsir` pathway card) — READY
20. `gift_knw_hadith` — `media_link` (`#/hadith` pathway card) — READY
21. `gift_pack_royal_obsidian` — `wallpaper_pack` (3 styles + ZIP) — READY محليًا
22. `gift_pack_emerald_calm` — `wallpaper_pack` (3 styles + ZIP) — READY محليًا
23. `gift_seerah_nasab` — `seerah_card` (`nasab`) — READY تقنيًا (100% verbatim)
24. `gift_seerah_birth` — `seerah_card` (`birth`) — READY تقنيًا (100% verbatim)
25. `gift_seerah_revelation` — `seerah_card` (`revelation`) — READY تقنيًا (100% verbatim)
26. `gift_med_reciters` — `media_link` (`#/reciters` pathway card) — READY
27. `gift_med_listen` — `media_link` (`#/listen` pathway card) — READY
28. `gift_med_courses` — `media_link` (`#/courses` pathway card) — READY
29. `gift_med_tajweed` — `media_link` (`#/tajweed` pathway card) — READY
30. `gift_mot_theme_emerald` — `collectible` (`theme: emerald-night`) — READY
31. `gift_mot_theme_ivory` — `collectible` (`theme: ivory-dawn`) — READY
32. `gift_mot_theme_sapphire` — `collectible` (`theme: sapphire-calm`) — READY
33. `gift_mot_theme_rose` — `collectible` (`theme: obsidian-rose`) — READY
34. `gift_mot_title_persister` — `collectible` (`title: المثابر`) — READY
35. `gift_col_shape_octagon` — `collectible` (`counter_shape: octagonal-medallion`) — READY
36. `gift_col_shape_mihrab` — `collectible` (`counter_shape: mihrab-arch`) — READY
37. `gift_col_shape_rosette` — `collectible` (`counter_shape: scalloped-rosette`) — READY
38. `gift_col_frame_filigree` — `collectible` (`counter_frame: double-filigree`) — READY
39. `gift_col_frame_star` — `collectible` (`counter_frame: star-crown`) — READY
40. `gift_col_frame_bezel` — `collectible` (`counter_frame: royal-bezel`) — READY
41. `gift_col_fx_ripple` — `collectible` (`tap_effect: gold-ripple`) — READY
42. `gift_col_fx_shimmer` — `collectible` (`tap_effect: halo-shimmer`) — READY
43. `gift_col_cover_velvet` — `collectible` (`cabinet_cover: velvet-night`) — READY
44. `gift_col_cover_emerald` — `collectible` (`cabinet_cover: emerald-archive`) — READY
45. `gift_col_mile_seals` — `collectible` (`milestone_style: royal-seals`) — READY
46. `gift_col_mile_timeline` — `collectible` (`milestone_style: minimal-timeline`) — READY
47. `gift_col_prof_gold` — `collectible` (`profile_frame: gold-wreath`) — READY
48. `gift_col_prof_emerald` — `collectible` (`profile_frame: emerald-seal`) — READY
49. `gift_col_bg_mashrabiya` — `collectible` (`journey_bg: subtle-mashrabiya`) — READY
50. `gift_col_bg_sanctuary` — `collectible` (`journey_bg: radial-sanctuary`) — READY
51. `gift_col_card_sapphire` — `collectible` (`card_style: sapphire-ivory`, gated!) — READY
52. `gift_col_card_rose` — `collectible` (`card_style: rose-obsidian`, gated!) — READY
