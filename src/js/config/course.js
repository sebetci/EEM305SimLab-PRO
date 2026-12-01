/**
 * @file        src/js/config/course.js
 * @summary     Ders ve proje bilgileri: ana sayfa etiketleri, sayfa altı ve "Hakkında" sayfası.
 * @description İki dilli metinler `{ en, tr }` nesnesi olarak tutulur ve ekrana `L()` ile basılır.
 *              Bir kütüphane eklenir ya da çıkarılırsa {@link RESOURCES}`.libs` listesi de güncellenir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Ders bilgisi. Ana sayfadaki etiketlerde ve sayfa altında (footer) gösterilir.
 * @type {{code: string, name: Bilingual, instructor: string, uni: Bilingual}}
 */
const COURSE = {
  code: "EEM305",
  name: { en: "Microprocessors", tr: "Mikroişlemciler" },
  instructor: "Prof. Dr. Şuayb Çağrı Yener",
  uni: { en: "Sakarya University", tr: "Sakarya Üniversitesi" }
};
/**
 * "Hakkında" sayfasındaki kaynak listeleri.
 * @type {Object}
 * @property {Array<{name: string, ver: string, lic: string, url: string, use: Bilingual}>} libs - Kullanılan hazır kütüphaneler.
 * @property {Bilingual} libsNote - Kütüphane tablosunun altındaki not.
 * @property {Array<{text: (string|Bilingual)}>} refs - Başvuru kaynakları (kitap, kılavuz, ders notu).
 * @property {Array<{text: string, url: string}>} web - Web teknolojileri bağlantıları.
 */
const RESOURCES = {
  libs: [
    { name: "CodeMirror 6", ver: "6.0.2", lic: "MIT", url: "https://codemirror.net/", use: { en: "Code editor in Code Lab (syntax highlighting, error markers, autocompletion)", tr: "Code Lab kod editörü (sözdizimi renklendirme, hata işaretleri, otomatik tamamlama)" } },
    { name: "Chart.js", ver: "4.6.1", lic: "MIT", url: "https://www.chartjs.org/", use: { en: "Timeline chart of SP and A across the simulation steps", tr: "Simülasyon adımları boyunca SP ve A zaman çizelgesi grafiği" } },
    { name: "GSAP + MotionPathPlugin", ver: "3.15.1", lic: "GSAP Standard License", url: "https://gsap.com/", use: { en: "Data-packet animations along the data-flow arrows and UI transitions", tr: "Veri akışı okları üzerindeki veri paketi animasyonları ve arayüz geçişleri" } },
    { name: "Lucide Icons", ver: "1.70.0", lic: "ISC", url: "https://lucide.dev/", use: { en: "Interface icons", tr: "Arayüz ikonları" } },
    { name: "Inter", ver: "variable", lic: "SIL OFL 1.1", url: "https://rsms.me/inter/", use: { en: "Interface typeface", tr: "Arayüz yazı tipi" } },
    { name: "JetBrains Mono", ver: "variable", lic: "SIL OFL 1.1", url: "https://www.jetbrains.com/lp/mono/", use: { en: "Monospaced typeface for code, addresses and bytes", tr: "Kod, adres ve byte'lar için eş aralıklı yazı tipi" } }
  ],
  libsNote: {
    en: "All libraries and fonts are stored in the vendor/ folder next to index.html, so the program works offline. The 8051 assembler and emulator were written from scratch for this project.",
    tr: "Tüm kütüphaneler ve yazı tipleri index.html'in yanındaki vendor/ klasöründedir; program internet bağlantısı olmadan çalışır. 8051 assembler ve emülatörü bu proje için sıfırdan yazılmıştır."
  },
  refs: [
    { text: "Intel Corporation, MCS® 51 Microcontroller Family User's Manual, Order No. 272383-002, 1994." },
    { text: "M. A. Mazidi, J. G. Mazidi, R. D. McKinlay, The 8051 Microcontroller and Embedded Systems: Using Assembly and C, 2nd ed., Pearson Prentice Hall, 2006." },
    { text: { en: "EEM305 Microprocessors lecture notes, Sakarya University.", tr: "EEM305 Mikroişlemciler ders notları, Sakarya Üniversitesi." } }
  ],
  web: [
    { text: "MDN Web Docs — Window.localStorage", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage" },
    { text: "MDN Web Docs — SVG", url: "https://developer.mozilla.org/en-US/docs/Web/SVG" }
  ]
};

/**
 * Proje açıklaması ve iletişim adresi ("Hakkında" sayfası).
 * @type {{email: string, about: Bilingual}}
 */
const PROJECT = {
  email: "sercan.sebetci@ogr.sakarya.edu.tr",
  about: {
    en: "Prepared by Sercan Sebetçi as a simulation tool for the EEM305 Microprocessors course taught by Prof. Dr. Şuayb Çağrı Yener.",
    tr: "Prof. Dr. Şuayb Çağrı Yener tarafından verilen EEM305 Mikroişlemciler dersi kapsamında bir simülasyon aracı olarak Sercan Sebetçi tarafından hazırlandı."
  }
};
