# استوديو اختبار التسرب | Leak-Off Test Studio (LOT / FIT / XLOT)

محاكي تفاعلي ثنائي اللغة (**عربي / إنكليزي**) لهندسة النفط والحفر يشرح عملية **اختبار التسرب (Leak-Off Test)** من الألف إلى الياء: مسرح **3D** كامل ببرج الحفر ومانع الانفجار ولوحة **Koomey** وطاقم العمل، ومقطع **2D** هيدروليكي تشريحي، ومنحنى ضخ حيّ، وفاحص معدات، ومعادلات موثّقة، واختبار تشخيصي، وتقرير **A4** جاهز للطباعة.

---

## الروابط المباشرة | Quick Links

| المنصة | الرابط |
|---|---|
| **نسخة الويب + PWA أوفلاين (Cloudflare)** | https://leak-off-test-studio.pages.dev |
| **تحميل تطبيق الأندرويد مباشرة (`APK`)** | https://github.com/Omar-Yilmaz/leak-off-test-studio/releases/latest/download/LOT-Studio-Android.apk |
| **صفحة الإصدارات (Releases)** | https://github.com/Omar-Yilmaz/leak-off-test-studio/releases/latest |

---

## طريقة التثبيت على الموبايل | Mobile Installation

### أندرويد (`APK`)
1. اضغط على رابط التحميل المباشر أعلاه لتنزيل ملف **`LOT-Studio-Android.apk`**.
2. افتح الملف من مدير الملفات واضغط **تثبيت (Install)**.
3. إذا ظهرت رسالة أمان للتثبيت من المتصفح، اسمح لمرة واحدة (**Allow from this source**).
4. يعمل التطبيق بوضع شاشة كاملة داكن مع دعم تسريع الرسوميات ثلاثية الأبعاد (`hardwareAccelerated`).

### آيفون وأندرويد (تطبيق ويب أوفلاين PWA)
1. افتح رابط الموقع: https://leak-off-test-studio.pages.dev
2. من قائمة المتصفح اختر **إضافة إلى الشاشة الرئيسية / Add to Home Screen** (أو **Install App**).
3. تُحفظ نماذج الـ 3D المضغوطة (`Draco`) والواجهة للعمل بدون إنترنت.

---

## المزايا الرئيسية | Key Features

- **المسرح 3D:** برج حفر كامل (`8.4 m`) مع سلم خارجي بقفص أمان (API-4F / OSHA)، وكشافات مثبتة بأذرع كانتليفر، ومانع انفجار حلقي ومزدوج تشريحي، ووحدة تسميت بلوحة تحكم وعتلة، ولوحة **Koomey** بذراعَي تحكم مستقلّين (`ANNULAR BOP` و`PIPE RAMS`)، وأنابيب متصلة بحلقات سريان، و4 شخصيات متحركة تتفاعل فعلياً مع الصمامات والعتلات.
- **المقطع 2D:** شرح هيدروليكي تفاعلي لحركة الصمامات والمضخة وتطوّر الشق عند حذاء البطانة.
- **مختبر المنحنى (Plot Lab):** محاكاة حية (`LOT` / `FIT` / `XLOT`) مع وضع ضخ يدوي وتقييم فوري وتبديل وحدات `API` / `SI`.
- **فاحص المعدات والمعادلات:** 16 معدة بمرجعها الوظيفي + معادلات واضحة + اختبار تشخيصي بتوليد أرقام متجددة + تقرير **A4** للطباعة.
- **محسّن للموبايل:** ضغط **Draco** لنماذج الـ 3D (`-62%`: `1.23 MB` فقط)، تقسيم تحميل التبويبات (`React.lazy`)، أزرار تنقّل سريعة للكاميرا على الشاشات الصغيرة، وحماية البطارية عند وضع التطبيق في الخلفية.

---

## التشغيل والتطوير المحلي | Local Development

```bash
npm install
npm run dev       # Dev server
npm run test      # Unit tests (Vitest)
npm run build     # TypeScript check + production PWA build
npm run deploy:cf # Deploy to Cloudflare Workers Static Assets
npm run android:sync # Sync dist/ into Capacitor Android project
```

---

## Author & License

**Omar Yilmaz** — Department of Petroleum Engineering, University of Kirkuk ([GitHub](https://github.com/Omar-Yilmaz))  
Licensed under the [MIT License](./LICENSE).
