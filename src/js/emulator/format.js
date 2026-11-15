/**
 * @file        src/js/emulator/format.js
 * @summary     Emülatörün kullandığı onaltılık (hex) biçimlendirme yardımcıları.
 * @description Emülatör ekrana dokunmadığı için `core/dom.js`'teki `h2x` yerine bu dosyadaki
 *              kendi yardımcılarını kullanır. Dışarıya `A51.h2` ve `A51.h4` olarak açılır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * 8 bitlik değeri iki haneli büyük harfli onaltılık metne çevirir.
 * @param {number} n - Sayı (yalnızca düşük 8 bit kullanılır).
 * @returns {string} Örn. `0x5` > `"05"`.
 */
const h2 = n => (n & 255).toString(16).toUpperCase().padStart(2, "0");

/**
 * 16 bitlik değeri dört haneli büyük harfli onaltılık metne çevirir.
 * @param {number} n - Sayı (yalnızca düşük 16 bit kullanılır).
 * @returns {string} Örn. `0x30` > `"0030"`.
 */
const h4 = n => (n & 0xFFFF).toString(16).toUpperCase().padStart(4, "0");
