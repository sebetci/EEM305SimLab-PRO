/**
 * @file        src/js/main.js
 * @summary     Programın başlangıç noktası.
 * @description `index.html` bütün `.js` dosyalarını sırayla yükler; bu dosya EN SON yüklenir.
 *              Bu noktada diğer dosyalardaki bütün fonksiyonlar tanımlanmış olur ve program başlatılır:
 *                1. Kütüphane ayarları (GSAP animasyon eklentisi).
 *                2. `startRouter()`: adres çubuğuna bakıp ilk sayfayı çizer ve olayları bağlar (core/router.js).
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

// GSAP: boş hedef uyarılarını kapat, hareket yolu eklentisini kaydet
if (window.gsap) { gsap.config({ nullTargetWarn: false }); if (window.MotionPathPlugin) gsap.registerPlugin(MotionPathPlugin); }

startRouter();
