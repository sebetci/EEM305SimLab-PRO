/**
 * @file        src/js/sim/timeline.js
 * @summary     Simülasyon ekranındaki "Zaman Çizelgesi · SP ve A" grafiği (Chart.js).
 * @description SP (sol eksen, dolgulu) ve A (sağ eksen, kesikli) değerlerini adım numarasına göre
 *              basamaklı çizgi olarak çizer. `stepMarker` eklentisi o anki adımı dikey bir çizgiyle
 *              işaretler. Grafiğe tıklanınca en yakın adıma gidilir. `SimView` her `render()`'da
 *              `chart.update("none")` çağırarak işaretçiyi yeniler.
 *
 *              Başka bir register'ı grafiğe eklemek için `datasets` dizisine yeni bir kayıt eklenir;
 *              değerler `STEPS[i].v` ya da `STEPS[i].v.regs` içinden okunabilir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/**
 * Zaman çizelgesi grafiğini oluşturur.
 * @param {HTMLCanvasElement} canvas - Grafiğin çizileceği `<canvas>` (`#tl`).
 * @param {Step[]} STEPS - Simülasyonun adımları.
 * @param {function(): number} getCur - O anki adım numarasını döndüren fonksiyon.
 * @param {function(number): void} onJump - Grafiğe tıklanınca adım numarasıyla çağrılır.
 * @returns {?Chart} Chart.js grafik nesnesi; Chart.js yüklenemediyse `null`.
 */
function createTimeline(canvas, STEPS, getCur, onJump) {
  let chart = null;
  if (window.Chart) {
    // Renkler CSS değişkenlerinden okunur: tema değişince grafik de yeni renklerle kurulur
    const css = getComputedStyle(document.documentElement), col = n => css.getPropertyValue(n).trim();
    const spData = STEPS.map((x, i) => ({ x: i, y: parseInt(x.v.sp, 16) })), aData = STEPS.map((x, i) => ({ x: i, y: parseInt(x.v.a, 16) }));
    const spMax = Math.max(...spData.map(d => d.y)), spMin = Math.min(...spData.map(d => d.y));
    const tick = { color: col("--muted"), font: { size: 9.5, family: "JetBrains Mono Var, Consolas, monospace" } };
    // Chart.js eklentisi: veriler çizildikten sonra o anki adıma dikey çizgi ve nokta çizer
    const marker = { id: "stepMarker", afterDatasetsDraw(ch) {
      // Canlı motorda grafik adım listesinden geride kalabilir: işaretçi grafikteki son veriyle sınırlanır
      const i = Math.min(getCur(), spData.length - 1), x = ch.scales.x.getPixelForValue(i), { top, bottom } = ch.chartArea, c = ch.ctx;
      c.save(); c.strokeStyle = col("--pc"); c.lineWidth = 2; c.beginPath(); c.moveTo(x, top); c.lineTo(x, bottom); c.stroke();
      c.fillStyle = col("--pc"); c.beginPath(); c.arc(x, ch.scales.y.getPixelForValue(spData[i].y), 3.5, 0, Math.PI * 2); c.fill(); c.restore();
    } };
    chart = new Chart(canvas, {
      type: "line",
      data: { datasets: [
        { label: "SP", data: spData, stepped: true, borderColor: col("--accent"), backgroundColor: col("--accentBg"), fill: "start", yAxisID: "y", pointRadius: 0, borderWidth: 2 },
        { label: "A", data: aData, stepped: true, borderColor: col("--chg"), borderDash: [4, 3], yAxisID: "y1", pointRadius: 0, borderWidth: 1.5 }
      ] },
      options: {
        animation: false, responsive: true, maintainAspectRatio: false, parsing: true, normalized: true,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { position: "top", align: "end", labels: { boxWidth: 12, boxHeight: 2, color: col("--muted"), font: { size: 10.5 } } },
          tooltip: { callbacks: { title: it => t("step") + " " + it[0].parsed.x, label: c => c.dataset.label + " = " + h2x(c.parsed.y) + "h" } }
        },
        scales: {
          x: { type: "linear", min: 0, max: Math.max(1, STEPS.length - 1), ticks: { ...tick, precision: 0, maxTicksLimit: 8 }, grid: { display: false }, border: { color: col("--border") } },
          y: { position: "left", suggestedMin: Math.max(0, spMin - 1), suggestedMax: spMax + 1, ticks: { ...tick, color: col("--accent"), precision: 0, maxTicksLimit: 4, callback: v => h2x(v) + "h" }, grid: { color: col("--border") }, border: { display: false } },
          y1: { position: "right", min: 0, max: 255, ticks: { ...tick, color: col("--chg"), maxTicksLimit: 3, callback: v => h2x(v) + "h" }, grid: { display: false }, border: { display: false } }
        },
        onClick: (e, els, ch) => { const x = Math.round(ch.scales.x.getValueForPixel(e.x)); if (!isNaN(x)) onJump(Math.min(STEPS.length - 1, Math.max(0, x))); }
      },
      plugins: [marker]
    });
  }
  return chart;
}
