/**
 * @file        src/js/pages/about.js
 * @summary     Hakkında sayfası (`#/about`): proje açıklaması, iletişim, güvenlik ve kaynaklar.
 * @description İçerik `config/course.js` (`PROJECT`, `RESOURCES`) ve `i18n/uiText.js` (`secItems`)
 *              dosyalarından gelir; metni değiştirmek için bu sayfaya değil o dosyalara bakılır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Hakkında sayfasını `#app` içine çizer.
 * @returns {void}
 */
function renderAbout() {
  app.innerHTML = '<div class="wrap" style="max-width:820px"><div class="card">' +
    "<h2>" + ic("info") + t("aboutProject") + '</h2><p style="margin:0 0 22px;font-size:16px">' + L(PROJECT.about) + "</p>" +
    "<h2>" + ic("mail") + t("contact") + '</h2><a class="mono" href="mailto:' + PROJECT.email + '">' + PROJECT.email + "</a></div>" +
    '<div class="card" style="margin-top:16px"><h2>' + ic("shield-check") + t("security") + '</h2><ul class="resL">' + t("secItems").map(x => "<li>" + x + "</li>").join("") + "</ul></div>" +
    '<div class="card" style="margin-top:16px"><h2>' + ic("library") + t("resources") + "</h2>" +
    '<div class="resH">' + t("resLibs") + '</div><table class="libTbl">' + RESOURCES.libs.map(l => '<tr><td><a href="' + l.url + '" target="_blank" rel="noopener">' + l.name + '</a></td><td class="mono">' + l.ver + "</td><td>" + l.lic + "</td><td>" + L(l.use) + "</td></tr>").join("") + "</table>" +
    '<p class="resP" style="margin-top:8px;color:var(--muted);font-size:13.5px">' + L(RESOURCES.libsNote) + "</p>" +
    '<div class="resH">' + t("resRefs") + '</div><ol class="resL">' + RESOURCES.refs.map(r => "<li>" + L(r.text) + "</li>").join("") + "</ol>" +
    '<div class="resH">' + t("resWeb") + '</div><ul class="resL">' + RESOURCES.web.map(r => '<li><a href="' + r.url + '" target="_blank" rel="noopener">' + r.text + "</a></li>").join("") + "</ul>" +
    "</div></div>";
}
