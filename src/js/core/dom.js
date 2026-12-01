/**
 * @file        src/js/core/dom.js
 * @summary     Sayfaya (DOM) erişim ve sayı biçimlendirme için küçük yardımcılar.
 * @description Programın hemen her dosyası bu yardımcıları kullanır. Burada tanımlanan
 *              adlar (`$`, `app`, `ic`, `escHtml`, `h2x`, `bin8`) bütün sayfada geçerlidir.
 *              İkonların çizim verisi `vendor/lucide/icons.js` dosyasındaki `LUCIDE_ICONS`
 *              nesnesinden okunur.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * `document.getElementById` kısaltması.
 * @param {string} id - Elemanın `id` değeri.
 * @returns {HTMLElement|null} Bulunan eleman; yoksa `null`.
 * @example $("bNext").disabled = true;
 */
const $ = id => document.getElementById(id);

/**
 * Sayfaların çizildiği kök eleman (`index.html` içindeki `<div id="app">`).
 * Her sayfa bu elemanın içini (`app.innerHTML`) baştan yazar.
 * @type {HTMLElement}
 */
const app = $("app");

/**
 * İkon adı > `<svg>` etiketinin iç çizim kodu.
 * `LUCIDE_ICONS` yüklenemediyse boş nesne kullanılır; bu durumda ikonlar görünmez ama program çalışır.
 * @type {Object<string, string>}
 */
const ICONS = typeof LUCIDE_ICONS === "object" ? LUCIDE_ICONS : {};

/**
 * Bir Lucide ikonunu satır içi SVG olarak döndürür.
 * Renk `currentColor` olduğu için ikon, içinde bulunduğu yazının rengini alır.
 * @param {string} n - İkon adı (ör. `"play"`); `vendor/lucide/icons.js` içinde bulunmalıdır.
 * @param {string} [cls] - SVG'ye eklenecek ek CSS sınıfı.
 * @returns {string} HTML metni; ad bulunamazsa boş metin.
 * @example '<button>' + ic("play") + "Çalıştır</button>"
 */
const ic = (n, cls) => ICONS[n] ? '<svg class="ic' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[n] + "</svg>" : "";

/**
 * Metni HTML içine güvenle yazmak için `&` ve `<` karakterlerini kaçışlar.
 * Kullanıcının yazdığı ya da dışarıdan gelen metinler `innerHTML`'e eklenmeden önce bundan geçirilir.
 * @param {*} x - Herhangi bir değer (metne çevrilir).
 * @returns {string} Kaçışlanmış metin.
 */
const escHtml = x => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;");

/**
 * Sayıyı iki haneli büyük harfli onaltılık metne çevirir (yalnızca düşük 8 bit).
 * @param {number} n - Sayı.
 * @returns {string} Örn. `10` > `"0A"`, `300` > `"2C"`.
 */
const h2x = n => (n & 255).toString(16).toUpperCase().padStart(2, "0");

/**
 * Onaltılık bir byte'ı 4'erli gruplanmış ikilik metne çevirir.
 * @param {string} h - Onaltılık byte (ör. `"A5"`).
 * @returns {string} Örn. `"A5"` > `"1010 0101"`.
 */
const bin8 = h => parseInt(h, 16).toString(2).padStart(8, "0").replace(/(\d{4})(\d{4})/, "$1 $2");
