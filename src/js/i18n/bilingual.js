/**
 * @file        src/js/i18n/bilingual.js
 * @summary     İki dilli (İngilizce/Türkçe) metin nesnesi oluşturan yardımcı.
 * @description Programdaki uzun açıklama metinleri `T2("English", "Türkçe")` biçiminde yazılır ve
 *              ekrana basılırken `core/settings.js` içindeki `L()` ile seçili dile çevrilir.
 *              Emülatörün (`emulator/`) dışarıdan kullandığı tek dosya budur.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */
/**
 * İki dilli metin.
 * @typedef  {Object} Bilingual
 * @property {string} en  İngilizce metin.
 * @property {string} tr  Türkçe metin.
 */

/**
 * İki dilli metin nesnesi oluşturur.
 * @param {string} en - İngilizce metin.
 * @param {string} tr - Türkçe metin.
 * @returns {Bilingual} `{ en, tr }` nesnesi.
 * @example L(T2("Step", "Adım"))  // seçili dile göre "Step" ya da "Adım"
 */
const T2 = (en, tr) => ({ en, tr });
