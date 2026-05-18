# Manga Auto Translator

نظام ترجمة تلقائية للمانغا والمانهوا — خادم API + امتداد Chrome.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — تشغيل خادم الترجمة (port 8080)
- `pnpm run typecheck` — فحص TypeScript لجميع الحزم

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- OCR: Tesseract.js (مُعالج كـ external في esbuild)
- Translation: MyMemory Free API (بدون مفتاح API)
- Build: esbuild (ESM bundle)
- Extension: Chrome Manifest V3 + html2canvas

## Where things live

- `artifacts/api-server/src/routes/translate.ts` — نقاط النهاية: `/api/translate-image`, `/api/translate-page`, `/api/languages`
- `artifacts/api-server/src/services/ocr.ts` — خدمة OCR (Tesseract.js)
- `artifacts/api-server/src/services/translation.ts` — خدمة الترجمة (MyMemory API)
- `extension/` — امتداد Chrome الجاهز للتحميل
- `manga-translator-extension.tar.gz` — ملف الامتداد المضغوط

## API Endpoints

- `GET  /api/languages` — قائمة جميع اللغات المدعومة
- `POST /api/translate-image` — ترجمة صورة واحدة (Image Mode)
- `POST /api/translate-page` — ترجمة صفحة كاملة (Full Page Mode)

## Architecture decisions

- Tesseract.js مُستثنى من esbuild bundling لأنه يستخدم Worker Threads
- MyMemory API مجاني بدون مفتاح، حد 1000 كلمة/طلب مع تقسيم تلقائي للنصوص الطويلة
- الامتداد يكتشف الوضع تلقائياً (Image vs Full Page) بناءً على تخطيط الصفحة
- خلفية الامتداد (background.js) تجلب الصور عبر background service worker لتجاوز CORS

## Supported Languages

- 56 لغة هدف (عربي، إنجليزي، فرنسي، إسباني، ألماني، روسي، ياباني، كوري، وغيرها)
- 6 لغات OCR مصدر: Auto, English, Japanese, Korean, Chinese Simplified, Chinese Traditional

## User preferences

- اللغة الافتراضية للترجمة: العربية (ar)
- اللغة الافتراضية للمصدر: Auto (eng+jpn+kor+chi_sim)

## Gotchas

- يجب تشغيل `pnpm approve-builds` بعد تثبيت tesseract.js
- tesseract.js يجب أن يكون في قائمة external في build.mjs
- لاختبار الـ API استخدم `localhost:80` وليس المنفذ المباشر

## Pointers

- See the `pnpm-workspace` skill for workspace structure
