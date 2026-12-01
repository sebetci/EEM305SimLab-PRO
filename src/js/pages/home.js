/**
 * @file        src/js/pages/home.js
 * @summary     Ana sayfa (`#/`): ders bilgisi kartı ve simülasyon kartları.
 * @description Kartlar `config/simulations.js` > `SIMULATIONS` listesinden üretilir.
 *              `"ready"` durumundaki kartlar tıklanınca kendi adreslerine gider.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Ana sayfayı `#app` içine çizer.
 * @returns {void}
 */
function renderHome() {
  app.innerHTML =
    '<div class="wrap"><div class="card"><div class="tags" style="margin-bottom:14px">' +
    '<span class="tag mono" style="font-weight:700;color:var(--accent)">' + COURSE.code + '</span><span class="tag">' + L(COURSE.name) +
    '</span><span class="tag">' + t("instructor") + ": " + COURSE.instructor + '</span><span class="tag">' + L(COURSE.uni) + "</span></div>" +
    "<h1>" + t("heroTitle") + '</h1><p class="lead">' + t("heroSub") + "</p></div>" +
    '<div class="secTitle">' + t("sims") + '</div><div class="grid">' +
    SIMULATIONS.map(s =>
      '<div class="simCard ' + s.status + '" data-route="' + (s.route || "") + '">' +
      '<div class="cardTop"><span class="cardIcon">' + ic(s.icon) + '</span><span class="status ' + s.status + '">' + (s.status === "ready" ? t("ready") : t("soon")) + "</span></div>" +
      '<div class="title">' + L(s.title) + '</div><div class="desc">' + L(s.desc) + "</div>" +
      '<div class="tags">' + s.tags.map(x => '<span class="tag mono">' + x + "</span>").join("") + "</div></div>").join("") +
    "</div></div>";
  app.querySelectorAll(".simCard.ready").forEach(c => c.onclick = () => location.hash = c.dataset.route);
  if (window.gsap && settings.animation) {
    gsap.from(".wrap > .card", { y: 12, opacity: 0, duration: 0.45, ease: "power2.out" });
    gsap.from(".simCard", { y: 18, opacity: 0, duration: 0.45, stagger: 0.06, delay: 0.1, ease: "power2.out", clearProps: "transform,opacity" });
  }
}
