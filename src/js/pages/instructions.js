/**
 * @file        src/js/pages/instructions.js
 * @summary     Komut Seti sayfası (`#/instructions`): arama kutusu ve grup filtresiyle 111 komutun tablosu.
 * @description Emülatörün desteklediği biçimler "SİMÜLE", diğerleri "BAŞVURU" etiketiyle işaretlenir.
 *              Filtre durumu sayfalar arasında gezinirken korunur.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Arama ve grup filtresi. Sayfa yeniden açıldığında son filtre korunur.
 * @type {{q: string, g: string}}
 */
let isaFilter = { q: "", g: "all" };

/**
 * Komut Seti sayfasını `#app` içine çizer ve arama/filtre olaylarını bağlar.
 * @returns {void}
 */
function renderInstructions() {
  const simSpecs = new Set(A51.SPECS);
  // Kılavuz yazımını emülatör yazımına çevirir (#data > #imm, direct > dir …): "SİMÜLE" kontrolü için
  const toSpec = x => x.replace("#data16", "#imm16").replace(/#data/g, "#imm").replace(/direct/g, "dir").replace("addr11", "a11").replace("addr16", "a16");
  const total = ISA.reduce((n, g) => n + g.fam.reduce((m, f) => m + f[1].length, 0), 0);
  app.innerHTML =
    '<div class="wrap isaWrap"><div class="card"><h1>' + ic("book-open") + t("isaTitle") + '</h1><p class="lead">' + t("isaLead").replace("{n}", total) + "</p>" +
    '<div class="isaLegend">' + t("isaLegend") + "</div></div>" +
    '<div class="isaBar"><div class="isaSearch">' + ic("search") + '<input id="isaQ" type="search" placeholder="' + t("isaSearch") + '" value="' + escHtml(isaFilter.q) + '"></div>' +
    '<div class="seg" id="isaG">' + [["all", t("isaAll")]].concat(ISA.map(g => [g.g, L(g.title)])).map(([k, l]) => '<button data-g="' + k + '" class="' + (isaFilter.g === k ? "on" : "") + '">' + l + "</button>").join("") + "</div>" +
    '<span class="isaCount" id="isaCount"></span></div><div id="isaBody"></div></div>';

  /** Filtreye uyan komutları tabloya yeniden çizer (sayfa iskeleti değişmez). */
  const draw = () => {
    const q = isaFilter.q.trim().toUpperCase();
    let shown = 0, html = "";
    ISA.forEach(grp => {
      if (isaFilter.g !== "all" && isaFilter.g !== grp.g) return;
      let rows = "";
      grp.fam.forEach(([mn, list]) => {
        const key = grp.g === "bool" && ["ANL", "ORL", "MOV"].includes(mn) ? mn + "_bool" : mn;
        const desc = ISA_DESC_EXTRA[key] || A51.DESC[mn] || { en: "", tr: "" };
        const hits = list.filter(r => !q || r[0].toUpperCase().includes(q) || r[5].toUpperCase().includes(q) || L(desc).toUpperCase().includes(q) || r[1].includes(q));
        if (!hits.length) return;
        shown += hits.length;
        rows += '<tr class="famRow"><td colspan="7"><span class="famName mono">' + mn + "</span>" + escHtml(L(desc)) + "</td></tr>";
        hits.forEach(r => {
          const sim = simSpecs.has(toSpec(r[0]));
          rows += '<tr><td class="mono isaSyn">' + r[0] + '</td><td class="mono isaOp">' + escHtml(r[5]) + '</td><td class="mono">' + r[1] + '</td><td class="num">' + r[2] + '</td><td class="num">' + r[3] + '</td><td class="mono isaFlags">' + (r[4] || "—") +
            "</td><td>" + (sim ? '<span class="b stack">' + t("isaSim") + "</span>" : '<span class="b stale">' + t("isaRef") + "</span>") + "</td></tr>";
        });
      });
      if (rows) html += '<div class="card isaGroup"><h2>' + L(grp.title) + '</h2><table class="isaTbl"><tr><th>' + t("isaColIns") + "</th><th>" + t("isaColOp") + "</th><th>Opcode</th><th>" + t("bytes") + "</th><th>" + t("isaColCyc") + "</th><th>" + t("isaColFlags") + "</th><th>" + t("isaColSim") + "</th></tr>" + rows + "</table></div>";
    });
    $("isaBody").innerHTML = html || '<div class="card" style="color:var(--muted)">' + t("isaNone") + "</div>";
    $("isaCount").textContent = shown + " / " + total;
  };
  $("isaQ").oninput = e => { isaFilter.q = e.target.value; draw(); };
  $("isaG").querySelectorAll("button").forEach(b => b.onclick = () => { isaFilter.g = b.dataset.g; $("isaG").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
  draw();
  if (window.gsap && settings.animation) gsap.from(".isaGroup", { y: 14, opacity: 0, duration: 0.4, stagger: 0.05, ease: "power2.out", clearProps: "transform,opacity" });
}
