/**
 * @file        src/js/core/router.js
 * @summary     Adres çubuğundaki `#/...` kısmına göre hangi sayfanın çizileceğine karar verir.
 * @description Program tek bir HTML sayfasıdır; "sayfa değiştirmek", `<div id="app">` kutusunun
 *              içini baştan çizmek demektir. Sunucu gerekmez; dosya doğrudan açıldığında da çalışır.
 *
 *              | Adres                  | Ekran                              | Çizen dosya(lar)                             |
 *              |------------------------|------------------------------------|----------------------------------------------|
 *              | `#/`                   | Ana sayfa                          | pages/home.js                                |
 *              | `#/sim/call-stack`     | Alt Program Çağrıları simülasyonu  | sim/models/callStackModel.js + sim/simView.js|
 *              | `#/lab`                | Code Lab editörü                   | pages/lab.js                                 |
 *              | `#/lab/run`            | Code Lab programının simülasyonu   | lab/labModel.js + sim/simView.js             |
 *              | `#/instructions`       | Komut Seti                         | pages/instructions.js                        |
 *              | `#/settings`           | Ayarlar · Genel sekmesi            | pages/settings.js                            |
 *              | `#/settings/registers` | Ayarlar · Register'lar sekmesi     | pages/settings.js                            |
 *              | `#/about`, `#/developer` | Hakkında                         | pages/about.js                               |
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Sayfanın her ekranda ortak olan kısımlarını güncel ayarlara göre düzenler:
 * `<html>` dili ve teması, animasyon sınıfları, üst menü yazıları ve sayfa altı metni.
 * Dil ya da tema değiştiğinde ve işletim sistemi teması değiştiğinde çağrılır.
 * @returns {void}
 */
function applyChrome() {
  document.documentElement.lang = lang();
  document.documentElement.setAttribute("data-theme", effectiveTheme());
  document.body.classList.toggle("noAnim", !settings.animation);
  // gsapOn sınıfı varsa CSS'teki yedek ok animasyonu kapanır (bkz. src/css/05-sim.css)
  document.body.classList.toggle("gsapOn", !!(window.gsap && window.MotionPathPlugin && settings.animation));
  $("navHome").textContent = t("home");
  $("navDev").textContent = t("developer");
  $("navSet").textContent = t("settings");
  $("navIsa").textContent = t("instructions");
  $("footer").textContent = COURSE.code + " " + L(COURSE.name) + " · " + COURSE.instructor + " · " + L(COURSE.uni);
}

/**
 * Geçerli adrese bakar ve ilgili sayfayı `#app` içine baştan çizer.
 * Her çağrıda önce {@link applyChrome} çalışır ve önceki sayfanın klavye işleyicisi kaldırılır.
 * Adres değiştiğinde (`hashchange`) ve bir ayar değiştiğinde otomatik çağrılır.
 * @returns {void}
 */
function route() {
  applyChrome();
  setKeyHandler(null);
  const h = location.hash.replace(/^#/, "") || "/";
  ["navHome", "navDev", "navSet", "navIsa"].forEach(id => $(id).classList.remove("active"));
  document.body.classList.remove("simMode");
  // Ayarlar ve simülasyon dışındaki bir sayfaya geçilince "Simülasyona Dön" bilgisi unutulur
  if (!h.startsWith("/settings") && h !== "/sim/call-stack" && h !== "/lab/run") navState.returnTo = null;

  if (h === "/sim/call-stack") { document.body.classList.add("simMode"); SimView(app, buildCallStackModel()); return; }
  if (h === "/lab/run") {
    // Editörde derlenmiş model yoksa (ör. sayfa yenilendiyse) kayıtlı koddan yeniden üretilir;
    // kod hatalıysa editöre geri dönülür
    const m = labState.model || buildLabModel(getLabCode());
    if (m) { labState.model = m; document.body.classList.add("simMode"); SimView(app, m); return; }
    location.hash = "#/lab"; return;
  }
  window.scrollTo(0, 0);
  if (h === "/lab") { renderLab(); return; }
  if (h === "/about" || h === "/developer") { $("navDev").classList.add("active"); renderAbout(); return; }
  if (h === "/instructions") { $("navIsa").classList.add("active"); renderInstructions(); return; }
  if (h === "/settings" || h === "/settings/registers") { $("navSet").classList.add("active"); renderSettings(h === "/settings/registers" ? "registers" : "general"); return; }
  // Tanınmayan her adres ana sayfayı açar
  $("navHome").classList.add("active");
  renderHome();
}

/**
 * Yönlendiriciyi başlatır: olay dinleyicilerini bağlar ve ilk sayfayı çizer.
 * `main.js` tarafından bir kez çağrılır.
 *  - İşletim sisteminin açık/koyu teması değişince > {@link applyChrome}
 *  - Adres değişince (`hashchange`) > {@link route}
 *  - Bir ayar değişince > {@link route} (bkz. `onSettingsChange`, core/settings.js)
 * @returns {void}
 */
function startRouter() {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyChrome());
  window.addEventListener("hashchange", route);
  onSettingsChange(() => route());
  route();
}
