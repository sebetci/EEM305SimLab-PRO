/**
 * @file        src/js/core/navState.js
 * @summary     Sayfalar arası geçişte hatırlanması gereken geçici bilgi.
 * @description Simülasyon ekranından Ayarlar'a gidilip geri dönülürken kullanılır. Bilgi yalnızca
 *              sayfa açık kaldığı sürece tutulur; tarayıcı hafızasına yazılmaz.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Sayfalar arası gezinme durumu. Tek bir nesnedir ve alanları yerinde değiştirilir.
 * @type {{returnTo: ?string, restoreStep: boolean}}
 * @property {?string} returnTo - Simülasyondan Ayarlar'a gidildiyse simülasyonun adresi
 *           (`#/sim/...` ya da `#/lab/run`). Ayarlar sayfası bunu görünce "Simülasyona Dön" düğmesini gösterir.
 * @property {boolean} restoreStep - `true` ise simülasyon, "Kaldığın Yerden Devam" ayarı kapalı olsa
 *           bile son bakılan adımdan açılır (Ayarlar'dan geri dönüşte kullanılır).
 */
const navState = { returnTo: null, restoreStep: false };
