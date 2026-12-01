/**
 * @file        src/js/sim/scope.js
 * @summary     Canlı sinyal grafiği (otomatik mod, Osilatör sekmesi): XTAL1, ALE, PWM çıkışları ve port pinleri.
 * @description Bir mantık analizörü gibi çizer. Sağ kenar "şimdi"dir; pencere son {@link SCOPE_REAL_MS} ms'lik
 *              ekran süresine karşılık gelen simülasyon zamanıdır:
 *
 *                  pencere (µs) = 8 s × 1 000 000 / ölçek        (×1 000 000 ölçekte son 8 µs)
 *
 *              - XTAL1 ve ALE hesaplanarak çizilir. ALE: klasik 8051'de f/6 (her cycle'da iki darbe); ADuC841'de her
 *                komutun ilk yarım saat periyodu.
 *              - PWM (ADuC841): PWMCON'a göre iki kanalın çıkışı A51.pwmLevel ile, adımlardan bağımsız olarak
 *                hesaplanır (PWM komutlardan çok daha hızlı değişebilir). Frekans ve görev oranı yazılır.
 *              - Port pinleri adımlardan okunur (`step.cpu` → A51.pinLevel). Gösterilenler: programın kullandığı
 *                pinler ve pencerede seviyesi değişen pinler (PWM'in sürdüğü pinler hariç; onlar PWM satırındadır).
 *                Düzenli 1/0 olan pinin (yazılımla PWM, kare dalga) frekansı ve görev oranı ölçülür.
 *              - Bir işaret ekranda periyot başına 3 pikselden sıksa tek tek çizilemez: bant olarak çizilir, frekansı yazılır.
 *              Bu dosya işlemcinin durumunu değiştirmez, yalnızca çizer.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.5.0 (2026-12-01)
 */

/** Grafik penceresinin ekran süresi (ms). @type {number} */
const SCOPE_REAL_MS = 8000;

/** Gösterilen en fazla port pini satırı. @type {number} */
const SCOPE_MAX_PINS = 8;

/** Port adresleri (P0…P3). @type {number[]} */
const SCOPE_PORTS = [0x80, 0x90, 0xA0, 0xB0];

/** Frekansı okunur metne çevirir. @param {number} hz @returns {string} */
function fmtHz(hz) {
  if (hz >= 1e6) return num(hz / 1e6, 4) + " MHz";
  if (hz >= 1e3) return num(hz / 1e3, 3) + " kHz";
  return num(hz, 2) + " Hz";
}

/** Bir adımdaki dört portun pin seviyeleri. @param {Step} s @returns {number[]} */
const scopePins = s => SCOPE_PORTS.map(a => s.cpu ? A51.pinLevel(s.cpu, a) : 0xFF);

/**
 * Grafiği çizer.
 * @param {HTMLCanvasElement} cv
 * @param {HTMLElement} infoEl - Grafiğin altındaki açıklama.
 * @param {{steps: Step[], cur: number, tNow: number, scale: number, portUse: ?Object}} o
 *  - tNow: sağ kenarın simülasyon zamanı (µs) · scale: zaman ölçeği (negatif: sabit hız, adım başına |scale| ms)
 * @returns {void}
 */
function drawScope(cv, infoEl, o) {
  const { steps, cur, tNow } = o, st = steps[cur].cpu;
  // Pencere genişliği: sabit hızda son adımların ortalama süresinden
  let win;
  if (o.scale > 0) win = SCOPE_REAL_MS * 1000 / o.scale;
  else {
    let n = 0, sum = 0;
    for (let k = cur; k > 0 && n < 20; k--) { const d = (steps[k].v.t || 0) - (steps[k - 1].v.t || 0); if (d > 0) { sum += d; n++; } }
    win = SCOPE_REAL_MS / -o.scale * (n ? sum / n : A51.cycleUs());
  }
  const tStart = tNow - win;

  // Penceredeki adımlar (en eskisi pencerenin başından önceki son adım)
  let k0 = cur;
  while (k0 > 0 && (steps[k0].v.t || 0) > tStart) k0--;
  const seen = [];
  for (let k = k0; k <= cur; k++) seen.push({ t: steps[k].v.t || 0, v: scopePins(steps[k]), prevT: k > 0 ? steps[k - 1].v.t || 0 : 0 });

  // PWM (ADuC841): sürülen pinler satırlardan çıkarılır, PWM satırı olarak çizilir
  const pwmRows = [];
  let pwmMask = {};
  if (st && A51.coreOf().aduc && st.sfr[0xAE] >> 4 & 7) {
    const g = A51.pwmConfig(st), ch = A51.pwmChannels(st);
    ch.forEach((c, k) => {
      if (!c) return;
      const pin = g.pins[k], a = pin.startsWith("P2") ? 0xA0 : 0xB0;
      pwmMask[a] = (pwmMask[a] || 0) | 1 << +pin.slice(3);
      const duty = c.sd !== undefined ? c.sd : (c.to - c.from) / c.period;
      pwmRows.push({ k, name: "PWM" + k + " " + pin, hz: g.hz, period: c.period, from: c.from, to: c.to, duty, sd: c.sd !== undefined });
    });
  }

  // Gösterilecek port pinleri
  const pins = [];
  SCOPE_PORTS.forEach((a, p) => {
    for (let bit = 7; bit >= 0; bit--) {
      if ((pwmMask[a] || 0) >> bit & 1) continue;
      const u = o.portUse && o.portUse[a], used = u && A51.pinRole(u, bit) !== "free";
      const moved = seen.some(x => (x.v[p] >> bit & 1) !== (seen[0].v[p] >> bit & 1));
      if (used || moved) pins.push({ p, bit, name: A51.PORTS[a] + "." + bit });
    }
  });
  pins.splice(SCOPE_MAX_PINS);

  // Tuval boyutu
  const LBL = 78, ROW = 24, TOP = 18, rows = 2 + pwmRows.length + pins.length;
  const W = Math.max(220, cv.parentElement.clientWidth), H = TOP + rows * ROW + 4, dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px"; }
  const g = cv.getContext("2d"), css = getComputedStyle(document.body);
  const C = { grid: css.getPropertyValue("--border").trim() || "#e2e8f0", muted: css.getPropertyValue("--muted").trim() || "#64748b",
    xtal: "#2563eb", ale: "#c2410c", pwm: "#9333ea", pin: "#16a34a", now: "#7c3aed" };
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const plotW = W - LBL - 6, X = t => LBL + (t - tStart) / win * plotW;
  const t0 = Math.max(tStart, 0), x0 = X(t0);   // reset'ten (t = 0) önce işaret yok: o bölge taranır
  const yHi = r => TOP + r * ROW + 5, yLo = r => TOP + r * ROW + ROW - 5;

  // Zaman ekseni
  g.font = "10px 'JetBrains Mono', monospace"; g.textBaseline = "alphabetic";
  for (let q = 0; q <= 4; q++) {
    const x = LBL + q * plotW / 4;
    g.strokeStyle = C.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(x + .5, TOP - 2); g.lineTo(x + .5, H - 2); g.stroke();
    g.fillStyle = C.muted; g.textAlign = q === 4 ? "right" : q === 0 ? "left" : "center";
    g.fillText(q === 4 ? L(T2("now", "şimdi")) : "−" + L(A51.fmtUs(win * (4 - q) / 4)), x, 11);
  }
  if (t0 > tStart) { g.fillStyle = C.grid + "66"; g.fillRect(LBL, TOP, x0 - LBL, H - TOP - 2); }
  const label = (r, text, color) => { g.fillStyle = color; g.font = "600 11px Inter, sans-serif"; g.textAlign = "left"; g.fillText(text, 2, yLo(r) - 2); };
  const band = (r, color, text) => {
    g.fillStyle = color + "22"; g.fillRect(x0, yHi(r), X(tNow) - x0, yLo(r) - yHi(r));
    g.fillStyle = color; g.font = "10px 'JetBrains Mono', monospace"; g.textAlign = "left"; g.fillText(text, x0 + 6, yLo(r) - 3);
  };
  /** Periyodik işaret: `off` anından başlayarak her T periyodunda [a, b) aralığında 1. */
  const periodic = (r, T, a, b, color, bandText, off = 0, from = t0) => {
    if (plotW * T / win < 3) return band(r, color, bandText);
    g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath();
    let y = yLo(r); g.moveTo(Math.max(x0, X(from)), y);
    for (let n = Math.floor((from - off) / T); off + n * T < tNow; n++) {
      [[off + n * T + a, yHi(r)], [off + n * T + b, yLo(r)]].forEach(([t, ny]) => { if (t < from || t > tNow) return; const x = X(t); g.lineTo(x, y); g.lineTo(x, ny); y = ny; });
    }
    g.lineTo(X(tNow), y); g.stroke();
  };
  /** Basamak işaret: lv(t) her `edges` anında değişebilir. */
  const stepLine = (r, color, edges, lv) => {
    g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath();
    let y = lv(t0) ? yHi(r) : yLo(r); g.moveTo(x0, y);
    edges.forEach(t => { if (t <= t0 || t > tNow) return; const ny = lv(t) ? yHi(r) : yLo(r); if (ny !== y) { const x = X(t); g.lineTo(x, y); g.lineTo(x, ny); y = ny; } });
    g.lineTo(X(tNow), y); g.stroke();
  };

  // XTAL1 (giriş)
  const T = A51.clockUs(), k = A51.coreOf();
  label(0, "XTAL1", C.xtal);
  periodic(0, T, 0, T / 2, C.xtal, num(A51.CLOCK.mhz, 4) + " MHz · T = " + L(A51.fmtUs(T)) + L(T2(" (too fast to draw at this scale)", " (bu ölçekte tek tek çizilemez)")));

  // ALE (çıkış)
  label(1, "ALE", C.ale);
  if (k.clocksPerCycle === 12) periodic(1, 6 * T, T, 3 * T, C.ale, "f/6 = " + fmtHz(A51.CLOCK.mhz * 1e6 / 6) + L(T2(" (too fast to draw at this scale)", " (bu ölçekte tek tek çizilemez)")));
  else {
    const starts = seen.filter(x => x.t > x.prevT && x.prevT >= t0).map(x => x.prevT);
    if (starts.length > plotW / 3) band(1, C.ale, L(T2("a T/2 pulse at the start of every instruction", "her komutun başında T/2'lik darbe")));
    else {
      g.strokeStyle = C.ale; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, yLo(1));
      starts.forEach(t0 => { const x0 = X(t0), x1 = Math.max(x0 + 1.5, X(t0 + T / 2)); g.lineTo(x0, yLo(1)); g.lineTo(x0, yHi(1)); g.lineTo(x1, yHi(1)); g.lineTo(x1, yLo(1)); });
      g.lineTo(X(tNow), yLo(1)); g.stroke();
    }
  }

  // PWM çıkışları (ADuC841)
  const info = [];
  pwmRows.forEach((w, i) => {
    const r = 2 + i, cntUs = 1e6 / w.hz, perUs = w.period * cntUs;
    label(r, w.name, C.pwm);
    const txt = "f = " + fmtHz(1e6 / perUs) + " · " + L(T2("duty ", "görev oranı ")) + "%" + num(w.duty * 100, 1);
    info.push("<b>PWM" + w.k + "</b>: " + txt + (w.sd ? " (Σ-Δ)" : ""));
    // Darbe genişliği modu: periyot başında 1 (from…to sayımları); Σ-Δ modu sayım sayım hesaplanır
    const on = Math.max(t0, st.pwm.startUs);
    if (!w.sd) periodic(r, perUs, w.from * cntUs, w.to * cntUs, C.pwm, txt, st.pwm.startUs, on);
    else if (win / cntUs <= 6000) {
      const edges = [];
      for (let n = Math.floor((on - st.pwm.startUs) / cntUs); n * cntUs + st.pwm.startUs <= tNow; n++) edges.push(st.pwm.startUs + n * cntUs);
      stepLine(r, C.pwm, edges, t => A51.pwmLevel(st, w.k, t + 1e-9) === 1);
    } else band(r, C.pwm, txt);
  });

  // Port pinleri
  pins.forEach((pin, i) => {
    const r = 2 + pwmRows.length + i;
    label(r, pin.name, C.pin);
    const lv = t => { let x = seen[0]; for (const s of seen) { if (s.t <= t) x = s; else break; } return x.v[pin.p] >> pin.bit & 1; };
    stepLine(r, C.pin, seen.map(s => s.t), lv);
    // Düzenli değişen pin: son tam periyot (yükselen → düşen → yükselen kenar)
    const edges = [];
    for (let j = seen.length - 1; j > 0 && edges.length < 3; j--) {
      const a = seen[j].v[pin.p] >> pin.bit & 1, b = seen[j - 1].v[pin.p] >> pin.bit & 1;
      if (a !== b) edges.push({ t: seen[j].t, up: a === 1 });
    }
    if (edges.length === 3 && edges[0].t > edges[2].t) {
      const per = edges[0].t - edges[2].t, high = edges[2].up ? edges[1].t - edges[2].t : edges[0].t - edges[1].t;
      info.push("<b>" + pin.name + "</b>: f = " + fmtHz(1e6 / per) + " · " + LT("duty ", "görev oranı ") + "%" + num(high / per * 100, 1));
    }
  });

  // "Şimdi" çizgisi
  g.strokeStyle = C.now; g.lineWidth = 1; g.beginPath(); g.moveTo(LBL + plotW + .5, TOP - 2); g.lineTo(LBL + plotW + .5, H - 2); g.stroke();

  const html = LT("Window: last ", "Pencere: son ") + L(A51.fmtUs(win)) + LT(" of simulated time", " simülasyon zamanı") +
    (o.scale > 0 ? " (= " + SCOPE_REAL_MS / 1000 + LT(" s on screen)", " s ekran süresi)") : "") +
    (info.length ? '<div class="pwmInfo">' + info.join(" · ") + "</div>" : "") +
    (!pwmRows.length ? '<div class="muted">' + (A51.coreOf().aduc ? LT("PWM is off (PWMCON mode 0). ", "PWM kapalı (PWMCON mod 0). ") : LT("The classic 8051 has no PWM unit; ", "Klasik 8051'de PWM birimi yoktur; ")) +
      LT("a PWM made in software on a port pin shows up in the pin rows.", "port pininden yazılımla üretilen PWM pin satırlarında görünür.") + "</div>" : "");
  if (infoEl.innerHTML !== html) infoEl.innerHTML = html;
}
