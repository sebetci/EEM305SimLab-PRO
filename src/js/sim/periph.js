/**
 * @file        src/js/sim/periph.js
 * @summary     Simülasyon ekranının sağ sütunundaki sekmeler: Osilatör, Timer, Kesme, ADC, DAC, PWM (Portlar simView.js'te).
 * @description Her `render…` fonksiyonu o adımdaki işlemci kopyasından (`st` = STEPS[cur].cpu) HTML üretir; hesap yapmaz,
 *              değerleri emülatörün yardımcılarından (A51.adcConfig, A51.pwmChannels …) okur. Düğme ve giriş kutuları
 *              `data-act` niteliği taşır; tıklamaları simView.js yakalar ve modelin fonksiyonlarını çağırır
 *              (model.trigger, model.setSignal; saat değişikliği ayarlar üzerinden).
 *              Grafikler (ADC işareti, DAC çıkışı, PWM dalga şekli, osilatör) satır içi SVG'dir; renkler CSS değişkenlerinden gelir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.5.0 (2026-12-01)
 */

/** Kısa iki dilli metin. @param {string} en @param {string} tr @returns {string} */
const LT = (en, tr) => L(T2(en, tr));

/** Süre metni (seçili dilde). @param {number} us @returns {string} */
const fmtT = us => L(A51.fmtUs(us));

/** Sayıyı seçili dilde yazar. @param {number} x @param {number} [d] @returns {string} */
const num = (x, d = 3) => (+x.toFixed(d)).toLocaleString(lang(), { maximumFractionDigits: d });

/**
 * Bir byte'ı bit tablosu satırı olarak çizer.
 * @param {string} name - Register adı.
 * @param {number} addr
 * @param {number} v
 * @param {string[]} names - Bit adları (7 … 0).
 * @returns {string}
 */
function bitRow(name, addr, v, names) {
  return "<tr><th>" + name + " <small>" + h2x(addr) + "h</small></th>" + names.map((nm, i) => '<td class="' + (v >> (7 - i) & 1 ? "hi" : "lo") + '"><small>' + nm + "</small><br>" + (v >> (7 - i) & 1) + "</td>").join("") + "<td>" + h2x(v) + "h</td></tr>";
}

/**
 * Basit çizgi grafiği (SVG).
 * @param {Array<{pts: number[][], cls: string, step?: boolean, dots?: boolean}>} series - Noktalar [x, y].
 * @param {number[]} xr - [xmin, xmax].
 * @param {number[]} yr - [ymin, ymax].
 * @param {{w?: number, h?: number, yLabel?: string, xLabel?: string, marker?: number}} [o]
 * @returns {string}
 */
function plot(series, xr, yr, o = {}) {
  const W = o.w || 300, H = o.h || 110, L0 = 30, R0 = 6, T0 = 8, B0 = 16;
  const X = x => L0 + (x - xr[0]) / ((xr[1] - xr[0]) || 1) * (W - L0 - R0), Y = y => T0 + (1 - (y - yr[0]) / ((yr[1] - yr[0]) || 1)) * (H - T0 - B0);
  let g = '<svg class="plot" viewBox="0 0 ' + W + " " + H + '"><rect x="' + L0 + '" y="' + T0 + '" width="' + (W - L0 - R0) + '" height="' + (H - T0 - B0) + '" class="pbg"/>';
  [yr[0], (yr[0] + yr[1]) / 2, yr[1]].forEach(y => { g += '<text x="' + (L0 - 3) + '" y="' + (Y(y) + 3) + '" class="ax" text-anchor="end">' + num(y, 2) + "</text>"; });
  g += '<text x="' + L0 + '" y="' + (H - 3) + '" class="ax">' + (o.x0 || "") + '</text><text x="' + (W - R0) + '" y="' + (H - 3) + '" class="ax" text-anchor="end">' + (o.x1 || "") + "</text>";
  series.forEach(s => {
    if (!s.pts.length) return;
    if (s.dots) { s.pts.forEach(p => { g += '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="2.6" class="' + s.cls + '"/>'; }); return; }
    let d = "M" + X(s.pts[0][0]) + " " + Y(s.pts[0][1]);
    for (let i = 1; i < s.pts.length; i++) d += (s.step ? " L" + X(s.pts[i][0]) + " " + Y(s.pts[i - 1][1]) : "") + " L" + X(s.pts[i][0]) + " " + Y(s.pts[i][1]);
    g += '<path d="' + d + '" class="' + s.cls + '"/>';
  });
  if (o.marker !== undefined) g += '<line x1="' + X(o.marker) + '" x2="' + X(o.marker) + '" y1="' + T0 + '" y2="' + (H - B0) + '" class="mk"/>';
  return g + "</svg>";
}

// === Osilatör ===

/**
 * Osilatör sekmesi: çekirdek ve kristal seçimi, süreler ve son komutun zamanlama diyagramı.
 * @param {Object} ctx - { model, s (adım), v }
 * @returns {string}
 */
function renderOsc(ctx) {
  const k = A51.coreOf(), f = ctx.s.row >= 0 ? ctx.model.FLASH[ctx.s.row].form : null, n = f ? A51.cyclesOf(f) : 1;
  let h = '<div class="oscCtl"><label>' + LT("Core", "Çekirdek") + ' <select data-act="core">' + Object.keys(A51.CORES).map(id => '<option value="' + id + '"' + (id === A51.CLOCK.core ? " selected" : "") + ">" +
      (id === "aduc841" ? LT("ADuC841 (single-cycle 8052)", "ADuC841 (tek çevrimli 8052)") : LT("Classic 8051 (12 clocks/cycle)", "Klasik 8051 (12 saat/cycle)")) + "</option>").join("") + "</select></label>" +
    '<label>' + LT("Crystal", "Kristal") + ' <input data-act="mhz" type="number" min="0.032" max="40" step="0.0001" value="' + A51.CLOCK.mhz + '"> MHz</label></div>' +
    '<div class="presets">' + A51.XTAL_PRESETS.map(x => '<button data-act="preset" data-mhz="' + x + '" class="' + (x === A51.CLOCK.mhz ? "on" : "") + '">' + num(x, 4) + "</button>").join("") + "</div>";
  if (A51.CLOCK.mhz > k.maxMHz) h += '<div class="warnBox">' + LT(A51.CLOCK.mhz + " MHz exceeds the maximum of " + k.name + " (" + k.maxMHz + " MHz).", A51.CLOCK.mhz + " MHz, " + k.name + " için en yüksek değeri (" + k.maxMHz + " MHz) aşıyor.") + "</div>";
  const row = (a, b, c) => "<tr><th>" + a + "</th><td>" + b + '</td><td class="muted">' + (c || "") + "</td></tr>";
  h += '<table class="kv">' + row(LT("Clock period", "Saat periyodu"), fmtT(A51.clockUs()), "T = 1 / f") +
    row("1 cycle", fmtT(A51.cycleUs()), k.clocksPerCycle + " " + LT("clock periods", "saat periyodu")) +
    row(LT("Peak speed", "En yüksek hız"), num(A51.CLOCK.mhz / k.clocksPerCycle) + " MIPS", LT("1-cycle instructions", "1 cycle'lık komutlar")) +
    row(LT("This instruction", "Bu komut"), f ? f.spec + " · " + n + " cycle = " + fmtT(n * A51.cycleUs()) : "—", "") +
    row(LT("Elapsed", "Geçen süre"), (ctx.v.cyc || 0) + " cycle · " + fmtT(ctx.v.t || 0), LT("since reset", "reset'ten beri")) + "</table>";
  // Manuel modda son komutun zamanlama diyagramı; otomatik modda yerine canlı grafik (sim/scope.js) çizilir
  if (!ctx.auto) h += oscDiagram(n, k);
  h += '<div class="portNote">' + (k.clocksPerCycle === 12
    ? LT("Classic 8051: 1 cycle = 12 clock periods = 6 states (S1–S6) × 2 phases; ALE pulses twice per cycle (f/6).", "Klasik 8051: 1 cycle = 12 saat periyodu = 6 durum (S1–S6) × 2 faz; ALE her cycle'da iki kez darbe verir (f/6).")
    : LT("ADuC841: single-cycle core, 1 cycle = 1 clock period; the core runs directly from the crystal (max 20 MHz at 5 V). ALE is high in the first half of an instruction's first cycle (data sheet).",
         "ADuC841: tek çevrimli çekirdek, 1 cycle = 1 saat periyodu; çekirdek doğrudan kristalden çalışır (5 V'ta en fazla 20 MHz). ALE, komutun ilk cycle'ının ilk yarısında 1'dir (veri sayfası).")) +
    " " + LT("A crystal change applies from this step on; a core change restarts Code Lab.", "Kristal değişikliği bu adımdan itibaren geçerlidir; çekirdek değişikliği Code Lab'ı baştan başlatır.") + "</div>";
  return h;
}

/**
 * Zamanlama diyagramı: XTAL1 (giriş işareti), cycle sınırları ve ALE (çıkış işareti).
 * @param {number} n - Komutun cycle sayısı.
 * @param {Object} k - Çekirdek.
 * @returns {string}
 */
function oscDiagram(n, k) {
  const clocks = Math.min(n * k.clocksPerCycle, 48), W = 300, X0 = 58, dx = (W - X0 - 4) / clocks, H = 18, yX = 6, yC = 36, yA = 64;
  const lo = y => y + H - 4;
  let xtal = "M" + X0 + " " + lo(yX);
  for (let i = 0; i < clocks; i++) { const x = X0 + i * dx; xtal += " L" + x + " " + yX + " L" + (x + dx / 2) + " " + yX + " L" + (x + dx / 2) + " " + lo(yX) + " L" + (x + dx) + " " + lo(yX); }
  let ale, y;
  if (k.clocksPerCycle === 12) {
    y = lo(yA); ale = "M" + X0 + " " + y;
    for (let i = 0; i < clocks; i++) { const ny = [1, 2, 7, 8].includes(i % 12) ? yA : lo(yA), x = X0 + i * dx; if (ny !== y) { ale += " L" + x + " " + y + " L" + x + " " + ny; y = ny; } }
  } else { ale = "M" + X0 + " " + yA + " L" + (X0 + dx / 2) + " " + yA + " L" + (X0 + dx / 2) + " " + lo(yA); y = lo(yA); }
  ale += " L" + (X0 + clocks * dx) + " " + y;
  let cyc = "";
  const per = k.clocksPerCycle;
  for (let j = 0; j * per < clocks; j++) {
    const x = X0 + j * per * dx, w = Math.min(per, clocks - j * per) * dx;
    cyc += '<rect x="' + x + '" y="' + yC + '" width="' + w + '" height="' + (H - 4) + '" class="cyc' + (j % 2) + '"/><text x="' + (x + w / 2) + '" y="' + (yC + 10) + '" class="ct">C' + (j + 1) + "</text>";
  }
  return '<svg class="oscSvg" viewBox="0 0 ' + W + ' 86"><text x="2" y="' + (yX + 10) + '" class="lb">XTAL1 ' + LT("(in)", "(giriş)") + '</text><path d="' + xtal + '" class="sig in"/>' +
    '<text x="2" y="' + (yC + 10) + '" class="lb">Cycle</text>' + cyc + '<text x="2" y="' + (yA + 10) + '" class="lb">ALE ' + LT("(out)", "(çıkış)") + '</text><path d="' + ale + '" class="sig out"/></svg>';
}

// === Timer'lar ===

/** @param {Object} ctx @returns {string} */
function renderTimers(ctx) {
  const c = ctx.st, tm = c.sfr[0x89], tc = c.sfr[0x88];
  let h = '<table class="bits">' + bitRow("TMOD", 0x89, tm, ["GATE", "C/T", "M1", "M0", "GATE", "C/T", "M1", "M0"]) + bitRow("TCON", 0x88, tc, ["TF1", "TR1", "TF0", "TR0", "IE1", "IT1", "IE0", "IT0"]);
  if (A51.coreOf().aduc) h += bitRow("T2CON", 0xC8, c.sfr[0xC8], ["TF2", "EXF2", "RCLK", "TCLK", "EXEN2", "TR2", "CNT2", "CAP2"]);
  h += "</table>";
  [0, 1].forEach(k => {
    const cfg = A51.timerConfig(c, k), runs = A51.timerRuns(c, k), left = A51.countsToOverflow(c, k), th = c.sfr[0x8C + k], tl = c.sfr[0x8A + k];
    h += '<div class="tCard' + (runs ? " run" : "") + '"><b>Timer ' + k + "</b> · " + LT("mode", "mod") + " " + cfg.mode + " (" + L(A51.TIMER_MODES[cfg.mode]) + ") · " +
      (runs ? '<span class="ok">' + LT("running", "çalışıyor") + "</span>" : '<span class="muted">' + LT("stopped", "durdu") + "</span>") +
      '<br><span class="mono">TH' + k + " = " + h2x(th) + "h · TL" + k + " = " + h2x(tl) + "h · TF" + k + " = " + (tc >> (5 + 2 * k) & 1) + "</span><br>" +
      (cfg.ct ? LT("counter: 1→0 edges on T" + k + " (P3." + (4 + k) + ")", "sayaç: T" + k + " (P3." + (4 + k) + ") pinindeki 1→0 geçişleri") : LT("timer: +1 every cycle", "zamanlayıcı: her cycle +1")) +
      (cfg.gate ? " · GATE: INT" + k : "") + (cfg.mode !== 3 ? " · " + LT("to overflow: ", "taşmaya: ") + left + (cfg.ct ? "" : " cycle = " + fmtT(left * A51.cycleUs())) : "") + "</div>";
  });
  if (A51.coreOf().aduc) {
    const t2 = c.sfr[0xC8], v = c.sfr[0xCD] << 8 | c.sfr[0xCC], rc = c.sfr[0xCB] << 8 | c.sfr[0xCA], runs = A51.t2Runs(c);
    h += '<div class="tCard' + (runs ? " run" : "") + '"><b>Timer 2</b> · ' + (t2 & 1 ? LT("16-bit capture", "16 bit yakalama") : LT("16-bit auto-reload", "16 bit otomatik yükleme")) + " · " +
      (runs ? '<span class="ok">' + LT("running", "çalışıyor") + "</span>" : '<span class="muted">' + LT("stopped", "durdu") + "</span>") +
      '<br><span class="mono">TH2:TL2 = ' + h2x(v >> 8) + h2x(v & 255) + "h · RCAP2 = " + h2x(rc >> 8) + h2x(rc & 255) + "h</span><br>" +
      (t2 >> 1 & 1 ? LT("counter: 1→0 edges on T2 (P1.0)", "sayaç: T2 (P1.0) pinindeki 1→0 geçişleri") : LT("timer: +1 every cycle", "zamanlayıcı: her cycle +1")) +
      (t2 >> 3 & 1 ? " · EXEN2: T2EX (P1.1)" : "") + (!(t2 >> 1 & 1) ? " · " + LT("to overflow: ", "taşmaya: ") + (0x10000 - v) + " cycle = " + fmtT((0x10000 - v) * A51.cycleUs()) : "") + "</div>";
  }
  return h;
}

// === Kesmeler ===

/** @param {Object} ctx @returns {string} */
function renderIrq(ctx) {
  const c = ctx.st, ea = c.sfr[0xA8] >> 7 & 1, pend = A51.pendingIrq(c);
  let h = '<div class="small">EA = <b class="' + (ea ? "ok" : "bad") + '">' + ea + "</b> · " +
    (c.isr.length ? LT("running ISR: ", "çalışan kesme: ") + c.isr.map(l => l ? LT("high", "yüksek") : LT("low", "düşük")).join(" → ") : LT("no ISR running", "çalışan kesme yok")) +
    (pend ? ' · <b class="bad">' + LT("pending: ", "bekleyen: ") + pend.id + "</b>" : "") + "</div>";
  h += '<table class="irqTab"><tr><th>' + LT("Source", "Kaynak") + "</th><th>" + LT("Vector", "Vektör") + "</th><th>" + LT("Flag", "Bayrak") + "</th><th>" + LT("En.", "İzin") + "</th><th>" + LT("Pri.", "Önc.") + "</th><th></th></tr>";
  A51.irqSources().forEach(s => {
    const st = A51.irqState(c, s), ext = s.itBit !== null, edge = ext && (c.sfr[0x88] >> s.itBit & 1);
    const btn = !ctx.model.trigger ? "" : '<button class="trig" data-act="irq" data-id="' + s.id + '">' + (!ext ? s.id + " ← 1" : edge ? LT("pulse", "darbe") : LT("toggle pin", "pin ↕")) + "</button>";
    h += "<tr" + (pend === s ? ' class="pend"' : "") + "><td><b>" + s.id + '</b><br><small class="muted">' + L(s.name) + (ext ? " · " + (edge ? LT("edge", "kenar") : LT("level", "seviye")) : "") + "</small></td><td>" + h4x(s.vec) + 'h</td><td class="' + (st.flag ? "hi" : "lo") + '">' + st.flag +
      '</td><td class="' + (st.enabled ? "hi" : "lo") + '">' + st.enabled + "</td><td>" + (st.high ? "H" : "L") + "</td><td>" + btn + "</td></tr>";
  });
  h += "</table>" + '<div class="portNote">' + LT("A request is accepted between two instructions if its flag, EA and its enable bit are 1 and its priority is above the running ISR. Same level order follows ADuC841 Table 39. Response: " + A51.coreOf().irqCycles + " cycles. Triggering applies at this step; later steps are recomputed.",
    "Bir istek, bayrağı, EA ve izin biti 1 ve önceliği çalışan kesmeden yüksekse iki komut arasında kabul edilir. Aynı seviyede sıra ADuC841 Table 39'a göredir. Yanıt süresi: " + A51.coreOf().irqCycles + " cycle. Tetikleme bu adımda uygulanır; sonraki adımlar yeniden hesaplanır.") + "</div>";
  return h;
}

// === ADC ===

/** @param {Object} ctx @returns {string} */
function renderAdc(ctx) {
  const c = ctx.st, g = A51.adcConfig(c), m = ctx.model, sel = ctx.ui.adcCh ?? g.ch, sigs = m.signals ? m.signals() : [];
  let h = '<table class="bits">' + bitRow("ADCCON1", 0xEF, c.sfr[0xEF], ["MD1", "EXT", "CK1", "CK0", "AQ1", "AQ0", "T2C", "EXC"]) +
    bitRow("ADCCON2", 0xD8, c.sfr[0xD8], ["ADCI", "DMA", "CCONV", "SCONV", "CS3", "CS2", "CS1", "CS0"]) + "</table>";
  const code = ((c.sfr[0xDA] & 0x0F) << 8) | c.sfr[0xD9];
  h += '<div class="small">' + (g.on ? '<span class="ok">' + LT("ADC on", "ADC açık") + "</span>" : '<span class="bad">' + LT("ADC off (MD1 = 0)", "ADC kapalı (MD1 = 0)") + "</span>") +
    " · " + LT("clock", "saat") + " f/" + g.div + " = " + num(A51.CLOCK.mhz / g.div) + " MHz · " + LT("conversion", "dönüşüm") + " " + A51.adcClocks(c) + " " + LT("ADC clk", "ADC saati") + " = " + fmtT(A51.adcConvUs(c)) +
    " · " + LT("channel", "kanal") + " " + g.ch + (c.adc.busy ? ' · <b class="bad">BUSY</b>' : "") +
    '<br><span class="mono">ADCDATAH:L = ' + h2x(c.sfr[0xDA]) + h2x(c.sfr[0xD9]) + "h → " + LT("channel ", "kanal ") + (c.sfr[0xDA] >> 4) + ", " + LT("code ", "kod ") + code + " = " + num(code / 4096 * A51.ADC_VREF) + " V</span></div>";
  h += '<div class="sigRow"><select data-act="adcCh">' + [0, 1, 2, 3, 4, 5, 6, 7].map(k => '<option value="' + k + '"' + (k === sel ? " selected" : "") + ">ADC" + k + " (P1." + k + ")</option>").join("") + "</select>" +
    (m.setSignal ? '<input data-act="sig" class="mono" value="' + escHtml(sigs[sel] || "0") + '" spellcheck="false" title="' + LT("Signal model in volts; t = time in seconds", "Volt cinsinden işaret modeli; t = saniye") + '">' : "") + "</div>";
  if (m.setSignal) h += '<div class="presets">' + [["DC", "1.25"], ["sin", "1.25 + 1*sin(2*pi*1000*t)"], ["□", "2.5*(sq(2*pi*500*t)+1)/2"], ["△", "1.25 + 1.2*tri(2*pi*500*t)"], ["⟋", "1.25 + 1.2*saw(2*pi*500*t)"]]
    .map(([n, e]) => '<button data-act="sigPreset" data-expr="' + e + '">' + n + "</button>").join("") + "</div>" + (ctx.ui.sigErr ? '<div class="warnBox">' + escHtml(ctx.ui.sigErr) + "</div>" : "");
  // Grafik: seçili kanalın işareti ve dönüşüm anları (son 20 örnek ya da son 2 ms)
  const ev = (m.engine ? m.engine.events : []).filter(e => e.k === "adc" && e.ch === sel && e.t <= ctx.v.t + 1e-9);
  const tNow = ctx.v.t || 0, t0 = Math.max(0, ev.length > 1 ? Math.min(ev[Math.max(0, ev.length - 20)].t, tNow - 50) : tNow - 2000), t1 = Math.max(tNow, t0 + 10);
  const r = A51.compileSignal(sigs[sel] || "0"), curve = [];
  for (let i = 0; i <= 160; i++) { const tt = t0 + (t1 - t0) * i / 160; curve.push([tt, r.fn ? r.fn(tt / 1e6) : 0]); }
  h += plot([{ pts: curve, cls: "s1" }, { pts: ev.filter(e => e.t >= t0).map(e => [e.t, e.code / 4096 * A51.ADC_VREF]), cls: "s2", dots: true }], [t0, t1], [0, A51.ADC_VREF], { x0: fmtT(t0), x1: fmtT(t1), marker: tNow });
  h += '<div class="portNote">' + LT("Line: input signal; dots: converted samples (code × 2.5 V / 4096); vertical line: now. Input range 0…2.5 V (VREF), 12 bits, 1 LSB = 0.61 mV.",
    "Çizgi: giriş işareti; noktalar: dönüştürülen örnekler (kod × 2,5 V / 4096); dikey çizgi: şimdi. Giriş aralığı 0…2,5 V (VREF), 12 bit, 1 LSB = 0,61 mV.") + "</div>";
  return h;
}

// === DAC ===

/** @param {Object} ctx @returns {string} */
function renderDac(ctx) {
  const c = ctx.st;
  let h = '<table class="bits">' + bitRow("DACCON", 0xFD, c.sfr[0xFD], ["MODE", "RNG1", "RNG0", "CLR1", "CLR0", "SYNC", "PD1", "PD0"]) + "</table>";
  [0, 1].forEach(k => {
    const g = A51.dacConfig(c, k);
    h += '<div class="small"><b>DAC' + k + "</b> · " + (g.on ? LT("on", "açık") : LT("off", "kapalı")) + " · " + g.bits + " bit · 0…" + num(g.range, 1) + " V" + (g.clr ? "" : " · CLR = 0 (0 V)") +
      ' · <span class="mono">' + LT("code ", "kod ") + g.code + " → " + num(c.dac.v[k]) + " V</span></div>";
  });
  const ev = (ctx.model.engine ? ctx.model.engine.events : []).filter(e => e.k === "dac" && e.t <= ctx.v.t + 1e-9);
  const tNow = ctx.v.t || 0, t0 = ev.length ? Math.max(0, Math.min(ev[Math.max(0, ev.length - 30)].t, tNow) - 1) : 0, t1 = Math.max(tNow, t0 + 10);
  const series = [0, 1].map(k => { const pts = [[t0, 0]]; ev.forEach(e => { if (e.t >= t0) pts.push([e.t, k ? e.v1 : e.v0]); else pts[0] = [t0, k ? e.v1 : e.v0]; }); pts.push([t1, c.dac.v[k]]); return { pts, cls: k ? "s2" : "s1", step: true }; });
  const ymax = Math.max(2.5, ...series.flatMap(s => s.pts.map(p => p[1])));
  h += plot(series, [t0, t1], [0, ymax], { x0: fmtT(t0), x1: fmtT(t1), marker: tNow });
  h += '<div class="portNote"><span class="key1">━ DAC0</span> <span class="key2">━ DAC1</span> · ' + LT("Write DACxH first, then DACxL: with SYNC = 1 the output changes when DACxL is written. For the 0…VREF range the ADC must be on. AVDD is assumed to be 5 V.",
    "Önce DACxH, sonra DACxL yazın: SYNC = 1 iken çıkış DACxL yazılınca değişir. 0…VREF aralığı için ADC açık olmalıdır. AVDD 5 V kabul edilmiştir.") + "</div>";
  return h;
}

// === PWM ===

/** @param {Object} ctx @returns {string} */
function renderPwm(ctx) {
  const c = ctx.st, g = A51.pwmConfig(c), ch = A51.pwmChannels(c);
  const MODES = [T2("off", "kapalı"), T2("single, variable resolution", "tek, değişken çözünürlük"), T2("twin 8-bit", "ikiz 8 bit"), T2("twin 16-bit", "ikiz 16 bit"),
    T2("dual NRZ 16-bit Σ-Δ DAC", "çift NRZ 16 bit Σ-Δ DAC"), T2("dual 8-bit", "çift 8 bit"), T2("dual RZ 16-bit Σ-Δ DAC", "çift RZ 16 bit Σ-Δ DAC"), T2("reserved", "ayrılmış")];
  const CLK = [T2("f/DF/15", "f/DF/15"), T2("f/DF", "f/DF"), T2("external P3.4 (not simulated)", "harici P3.4 (modellenmez)"), T2("f", "f")];
  let h = '<table class="bits">' + bitRow("PWMCON", 0xAE, c.sfr[0xAE], ["SNGL", "MD2", "MD1", "MD0", "CDIV1", "CDIV0", "CSEL1", "CSEL0"]) + "</table>";
  h += '<div class="small">' + LT("mode", "mod") + " " + g.mode + ": " + L(MODES[g.mode]) + " · " + LT("clock", "saat") + " " + L(CLK[g.csel]) + (g.csel < 2 ? " (DF = " + g.df + ")" : "") + " / " + g.cdiv +
    " = " + (g.hz ? num(g.hz / 1e3) + " kHz" : "—") + '<br><span class="mono">PWM0 = ' + h2x(c.sfr[0xB2]) + h2x(c.sfr[0xB1]) + "h · PWM1 = " + h2x(c.sfr[0xB4]) + h2x(c.sfr[0xB3]) + "h</span></div>";
  const period = Math.max(...ch.map(x => x ? x.period : 0));
  ch.forEach((x, k) => {
    if (!x) { h += '<div class="small muted">PWM' + k + " (" + g.pins[k] + "): " + LT("not used", "kullanılmıyor") + "</div>"; return; }
    const duty = x.sd !== undefined ? x.sd : (Math.min(x.to, x.period) - Math.min(x.from, x.period)) / x.period;
    h += '<div class="small"><b>PWM' + k + "</b> → " + g.pins[k] + " · " + LT("period ", "periyot ") + x.period + " = " + fmtT(x.period / g.hz * 1e6) + " (" + num(g.hz / x.period) + " Hz) · " + LT("duty ", "görev oranı ") + num(duty * 100, 1) + " %</div>";
  });
  if (period && g.hz) {
    const span = ch.some(x => x && x.sd !== undefined) ? 64 : Math.min(3 * period, 200000), N = Math.min(span, 600), series = [];
    ch.forEach((x, k) => {
      if (!x) return;
      const pts = [];
      for (let i = 0; i <= N; i++) { const n = Math.floor(i * span / N), tUs = c.pwm.startUs + n / g.hz * 1e6 + 1e-9; pts.push([n, A51.pwmLevel(c, k, tUs) * 0.8 + (k ? 0 : 1.1)]); }
      series.push({ pts, cls: k ? "s2" : "s1", step: true });
    });
    h += plot(series, [0, span], [0, 2], { x0: "0", x1: span + " " + LT("counts", "sayım") });
  }
  h += '<div class="portNote"><span class="key1">━ PWM0</span> <span class="key2">━ PWM1</span> · ' + LT("Writing PWMCON resets the PWM counter. PWM outputs override the port pins (CFG841.PWPO selects P2.6/P2.7 or P3.4/P3.3). In this simulation register changes take effect immediately.",
    "PWMCON'a yazmak PWM sayacını sıfırlar. PWM çıkışları port pinlerinin yerine geçer (CFG841.PWPO: P2.6/P2.7 ya da P3.4/P3.3). Bu simülasyonda register değişiklikleri hemen etkili olur.") + "</div>";
  return h;
}

/** 16 bit değeri 4 haneli hex yazar. @param {number} n @returns {string} */
const h4x = n => (n & 0xFFFF).toString(16).toUpperCase().padStart(4, "0");
