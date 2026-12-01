/**
 * @file        src/js/core/keyboard.js
 * @summary     Sayfaya özel klavye kısayolları için tek bir merkezî dinleyici.
 * @description Sayfada yalnızca bir `keydown` dinleyicisi vardır. O anda açık olan sayfa,
 *              kendi işleyicisini {@link setKeyHandler} ile kaydeder. `core/router.js` her sayfa
 *              değişiminde işleyiciyi `null` yapar; böylece eski sayfanın kısayolları yeni
 *              sayfada çalışmaz. Simülasyon ekranı < > Home End tuşlarını bu yolla dinler.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * O anda geçerli olan klavye işleyicisi; hiçbir sayfa kısayol kullanmıyorsa `null`.
 * @type {?function(KeyboardEvent): void}
 */
let handler = null;

/**
 * Klavye işleyicisini değiştirir. Önceki işleyici devre dışı kalır.
 * @param {?function(KeyboardEvent): void} fn - Yeni işleyici; kısayolları kapatmak için `null`.
 * @returns {void}
 * @example setKeyHandler(e => { if (e.key === "ArrowRight") go(1); });
 */
const setKeyHandler = fn => { handler = fn; };

// Tek global dinleyici: her tuş basışını o anki işleyiciye iletir
document.addEventListener("keydown", e => { if (handler) handler(e); });
