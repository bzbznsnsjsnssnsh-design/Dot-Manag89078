import { useState } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const DOWNLOAD_URL = `${window.location.origin}${BASE}/api/extension/download`;

const FEATURES = [
  { icon: "🤖", title: "تلقائي 100%", desc: "يعمل بدون أي إعدادات — فقط ثبّت وافتح أي موقع مانغا" },
  { icon: "🌍", title: "56 لغة", desc: "عربي، إنجليزي، ياباني، كوري، فرنسي، روسي وأكثر" },
  { icon: "⚡", title: "وضعان ذكيان", desc: "صورة بصورة للمانغا، وصفحة كاملة للمانهوا التمريري" },
  { icon: "🎨", title: "لون مخصص", desc: "اختر لون النص والخلفية ليناسب ذوقك" },
  { icon: "🔒", title: "خاصية CORS", desc: "يتجاوز قيود CORS تلقائياً لجلب أي صورة" },
  { icon: "↩️", title: "Fallback ذكي", desc: "إذا فشل أحد الأوضاع ينتقل للآخر تلقائياً" },
];

const STEPS = [
  { n: "1", text: "حمّل ملف الامتداد بالضغط على الزر أدناه" },
  { n: "2", text: 'افتح Chrome واذهب إلى chrome://extensions' },
  { n: "3", text: 'فعّل "Developer Mode" في الزاوية اليمنى العليا' },
  { n: "4", text: 'اضغط "Load unpacked" واختر مجلد extension المستخرج' },
  { n: "5", text: "افتح أي موقع مانغا وستبدأ الترجمة تلقائياً!" },
];

const SITES = [
  "onlinesololevelingmanga.com",
  "mangakakalot.com",
  "manganato.com",
  "webtoon.com",
  "manhwatop.com",
];

export default function App() {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(DOWNLOAD_URL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen" dir="rtl">
      {/* ── HERO ── */}
      <section className="relative overflow-hidden py-24 px-4">
        {/* Glow bg */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 50% -10%, rgba(124,58,237,0.25) 0%, transparent 70%)",
          }}
        />

        <div className="relative mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-purple-800/40 bg-purple-950/30 px-5 py-2 text-sm text-purple-300">
            <span>✨</span>
            <span>مجاني — بدون اشتراك — بدون إعداد</span>
          </div>

          <h1 className="mb-4 text-5xl font-black leading-tight tracking-tight text-white sm:text-6xl">
            ترجم المانغا
            <br />
            <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
              بضغطة واحدة
            </span>
          </h1>

          <p className="mx-auto mb-10 max-w-xl text-lg text-muted-foreground leading-relaxed">
            امتداد Chrome يلتقط صفحة المانغا أو المانهوا، يرسلها للخادم، يترجمها، ويعرض الترجمة مباشرةً فوق الصورة.
          </p>

          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a
              href={DOWNLOAD_URL}
              className="group inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-purple-600 to-purple-700 px-8 py-4 text-lg font-bold text-white shadow-lg shadow-purple-900/40 transition hover:from-purple-500 hover:to-purple-600 hover:shadow-purple-800/50"
            >
              <span className="text-2xl">⬇</span>
              تحميل الامتداد
              <span className="rounded-lg bg-white/20 px-2 py-0.5 text-xs font-normal">
                v1.0
              </span>
            </a>

            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-6 py-4 text-sm text-muted-foreground transition hover:border-purple-700/50 hover:text-white"
            >
              {copied ? "✅ تم النسخ!" : "📋 نسخ رابط التحميل"}
            </button>
          </div>
        </div>
      </section>

      {/* ── DEMO VIDEO/IMAGE PLACEHOLDER ── */}
      <section className="mx-auto max-w-4xl px-4 pb-16">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-1 shadow-2xl shadow-purple-950/30">
          <div
            className="flex aspect-video items-center justify-center rounded-2xl"
            style={{ background: "linear-gradient(135deg,#12101f,#1e1630)" }}
          >
            <div className="text-center">
              <div className="mb-4 text-7xl">📖</div>
              <p className="text-xl font-bold text-purple-300">
                الإضافة تصور الصفحة → ترسلها → السيرفر يترجمها → ويرجعها فوق الصورة
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Image Mode &amp; Full Page Mode
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className="mx-auto max-w-5xl px-4 py-12">
        <h2 className="mb-10 text-center text-3xl font-black text-white">
          لماذا Manga Translator؟
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-border bg-card p-6 transition hover:border-purple-700/50"
            >
              <div className="mb-3 text-3xl">{f.icon}</div>
              <h3 className="mb-1 font-bold text-white">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── TWO MODES ── */}
      <section className="mx-auto max-w-5xl px-4 py-12">
        <h2 className="mb-10 text-center text-3xl font-black text-white">
          وضعان تلقائيان
        </h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-2xl border border-purple-800/40 bg-purple-950/20 p-8">
            <div className="mb-3 text-4xl">🖼️</div>
            <h3 className="mb-2 text-xl font-bold text-purple-300">Image Mode</h3>
            <p className="text-muted-foreground leading-relaxed text-sm">
              عند وجود صور مانغا منفصلة — كل صورة تُعالَج بشكل مستقل. OCR يقرأ النص، يترجمه، ويضعه فوق الصورة مباشرةً.
            </p>
            <div className="mt-4 rounded-xl bg-purple-950/40 p-3 font-mono text-xs text-purple-400">
              صور → OCR → ترجمة → تراكب لكل صورة
            </div>
          </div>
          <div className="rounded-2xl border border-pink-800/40 bg-pink-950/20 p-8">
            <div className="mb-3 text-4xl">📜</div>
            <h3 className="mb-2 text-xl font-bold text-pink-300">Full Page Mode</h3>
            <p className="text-muted-foreground leading-relaxed text-sm">
              للمانهوا التمريري الطويل — يلتقط الامتداد لقطة الصفحة كاملة، يرسلها للخادم، الخادم يعالج الكل دفعة واحدة.
            </p>
            <div className="mt-4 rounded-xl bg-pink-950/40 p-3 font-mono text-xs text-pink-400">
              لقطة الصفحة → OCR عالمي → ترجمة → تراكب كامل
            </div>
          </div>
        </div>
      </section>

      {/* ── INSTALL STEPS ── */}
      <section className="mx-auto max-w-2xl px-4 py-12">
        <h2 className="mb-10 text-center text-3xl font-black text-white">
          طريقة التثبيت
        </h2>
        <div className="space-y-4">
          {STEPS.map((s) => (
            <div
              key={s.n}
              className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-700 font-black text-white">
                {s.n}
              </div>
              <p className="pt-1 text-sm text-muted-foreground leading-relaxed">
                {s.text}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 text-center">
          <a
            href={DOWNLOAD_URL}
            className="inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-purple-600 to-purple-700 px-8 py-4 text-lg font-bold text-white shadow-lg shadow-purple-900/40 transition hover:from-purple-500 hover:to-purple-600"
          >
            <span className="text-2xl">⬇</span>
            تحميل الامتداد الآن — مجاناً
          </a>
        </div>
      </section>

      {/* ── SITES ── */}
      <section className="mx-auto max-w-3xl px-4 py-12">
        <h2 className="mb-6 text-center text-xl font-bold text-muted-foreground">
          يعمل على جميع مواقع المانغا والمانهوا
        </h2>
        <div className="flex flex-wrap justify-center gap-3">
          {SITES.map((site) => (
            <span
              key={site}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm text-muted-foreground"
            >
              🌐 {site}
            </span>
          ))}
          <span className="rounded-full border border-border bg-card px-4 py-2 text-sm text-muted-foreground">
            + أي موقع آخر ✨
          </span>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        <p>Manga Auto Translator — v1.0</p>
        <p className="mt-1 text-xs">56 لغة · وضعان تلقائيان · مجاني بالكامل</p>
      </footer>
    </div>
  );
}
