/**
 * @file        src/js/sim/animations.js
 * @summary     Simülasyon adımlarının animasyonları (GSAP ve MotionPathPlugin).
 * @description Her `render()`'ın sonunda {@link animateStep} çağrılır. GSAP yüklenemezse ya da
 *              Ayarlar'da animasyon kapalıysa hiçbir şey yapmaz; bu durumda veri akışı okları CSS ile
 *              kesikli çizgi animasyonu olarak görünür (`body.gsapOn` sınıfı eklenmez, bkz. core/router.js).
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Bir adımın animasyonlarını başlatır:
 *  1. Önceki adımdan kalan sonsuz döngüdeki paket animasyonlarını durdurur (`window.__pktTl`).
 *  2. Değişen register kartlarını (`#regs .reg.changed`, `#watch .wReg.changed`) kısa bir
 *     büyüme efektiyle vurgular.
 *  3. Veri akışı SVG'sindeki her `path.anim` okunun üzerine etiketli bir paket ekler ve onu
 *     ok boyunca tekrar tekrar hareket ettirir.
 * @param {HTMLElement} flowEl - Veri akışı diyagramının kutusu (`#flow`).
 * @returns {void}
 */
function animateStep(flowEl) {
  (window.__pktTl || []).forEach(x => x.kill());
  window.__pktTl = [];
  if (!(window.gsap && settings.animation)) return;
  gsap.fromTo("#regs .reg.changed, #watch .wReg.changed", { scale: 1.08 }, { scale: 1, duration: 0.5, ease: "back.out(2.5)" });
  const svg = flowEl.querySelector("svg"), NS = "http://www.w3.org/2000/svg";
  if (!svg || !window.MotionPathPlugin) return;
  svg.querySelectorAll("path.anim[data-l]").forEach((path, i) => {
    const l = path.getAttribute("data-l"); if (!l) return;
    const w = 16 + l.length * 7.4;
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "pkt");
    g.innerHTML = '<rect x="' + (-w / 2) + '" y="-10" width="' + w + '" height="20" rx="10" fill="var(--chg)"/><text x="0" y="4" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--card)">' + escHtml(l) + "</text>";
    svg.appendChild(g);
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6, delay: i * 0.3 });
    // Paket yol boyunca ilerler ve hedefte bekler (etiket her an görünür kalır)
    tl.fromTo(g, { opacity: 0.35 }, { opacity: 1, duration: 0.2 })
      .to(g, { duration: 1.1, ease: "power1.inOut", motionPath: { path, align: path, alignOrigin: [0.5, 0.5] } }, 0);
    window.__pktTl.push(tl);
  });
}
