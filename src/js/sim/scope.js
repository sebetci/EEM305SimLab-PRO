/**
 * @file        src/js/sim/scope.js
 * @summary     Osilatör ve sinyaller: XTAL1, ALE, PWM çıkışları ve port pinleri; veri akışı kartının altında, her iki modda.
 * @description Bir mantık analizörü gibi çizer; sağ kenar "şimdi"dir (gösterilen adımın bitiş anı).
 *              - Manuel mod: pencere son {@link SCOPE_MANUAL_INSTR} komutu kapsar; ileri/geri gidildikçe güncellenir.
 *              - Otomatik mod: pencere son {@link SCOPE_REAL_MS} ms'lik ekran süresidir ve akar:
 *                    pencere (µs) = 8 s × 1 000 000 / ölçek        (×1 000 000 ölçekte son 8 µs)
 *                Sabit hızda (ölçek < 0) son komutların ortalama süresinden bulunur.
 *              - XTAL1 ve ALE hesaplanarak çizilir. ALE: klasik 8051'de f/6 (her cycle'da iki darbe); ADuC841'de her
 *                komutun ilk yarım saat periyodu.
 *              - PWM (ADuC841): iki kanalın çıkışı A51.pwmChannels / pwmLevel ile, adımlardan bağımsız hesaplanır;
 *                frekans ve görev oranı yazılır.
 *              - Port pinleri adımlardan okunur (`step.cpu` → A51.pinLevel). Bir portta 4 ya da daha fazla pin
 *                gösterilecekse port tek satırda veri yolu (bus) olarak, onaltılık değerleriyle çizilir; daha azsa
 *                pinler ayrı satırlardadır ve düzenli 1/0 olan pinin (yazılımla PWM) frekansı ve görev oranı ölçülür.
 *              - Bir işaret periyot başına 3 pikselden sıksa tek tek çizilemez: bant olarak çizilir, frekansı yazılır.
 *              Bu dosya işlemcinin durumunu değiştirmez, yalnızca çizer.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.6.0 (2026-12-01)
 */

/** Otomatik modda pencerenin ekran süresi (ms). @type {number} */
const SCOPE_REAL_MS = 8000;

/** Manuel modda pencerenin kapsadığı komut sayısı. @type {number} */
const SCOPE_MANUAL_INSTR = 3;

/** Gösterilen en fazla port satırı (pin ya da veri yolu). @type {number} */
const SCOPE_MAX_ROWS = 6;

/** Port adresleri (P0…P3). @type {number[]} */
const SCOPE_PORTS = [0x80, 0x90, 0xA0, 0xB0];

/** Frekansı okunur metne çevirir. @param {number} hz @returns {string} */
function fmtHz(hz) {
  if (hz >= 1e6) return num(hz / 1e6, 4) + " MHz";
  if (hz >= 1e3) return num(hz / 1e3, 3) + " kHz";
  return num(hz, 2) + " Hz";
}

/**
 * Adımın grafikteki zamanı (µs). Simülasyon zamanı (`v.t`) bir komutun ancak SON mikro adımında ilerler
 * (ACALL/LCALL 4, RET 2 mikro adım); grafik bununla çizilse mikro adımlar boyunca donar, sonra sıçrardı.
 * Bu yüzden komutun süresi mikro adımlarına paylaştırılır (`dt`): zamanın ilerlemediği bir adım, önceki adımın
 * zamanına kendi `dt`'sini ekler. Komutun son mikro adımında değer yine `v.t`'ye eşittir.
 * @param {Step[]} steps @param {number} k @returns {number}
 */
function scopeT(steps, k) {
  let add = 0;
  while (k > 0 && (steps[k].v.t || 0) === (steps[k - 1].v.t || 0)) { add += steps[k].dt || 0; k--; }
  return (steps[k].v.t || 0) + add;
}

/**
 * Bir adımdaki dört portun pin seviyeleri. İşlemci kopyası anahtarlı önbellekte tutulur (her karede binlerce adım
 * okunur); pin girişi değişince callStackModel.setInput kaydı siler (`scopeForget`), Code Lab yeni kopya üretir.
 * @param {Step} s @returns {number[]}
 */
const SCOPE_PIN_CACHE = new WeakMap();
const scopePins = s => {
  if (!s.cpu) return [0xFF, 0xFF, 0xFF, 0xFF];
  let v = SCOPE_PIN_CACHE.get(s.cpu);
  if (!v) { v = SCOPE_PORTS.map(a => A51.pinLevel(s.cpu, a)); SCOPE_PIN_CACHE.set(s.cpu, v); }
  return v;
};
/** Bir işlemci kopyasının önbellekteki pin seviyelerini siler. @param {Object} c */
const scopeForget = c => SCOPE_PIN_CACHE.delete(c);

/**
 * Pencere genişliği (µs).
 * @param {Step[]} steps @param {number} cur
 * @param {?number} scale - null: manuel mod; pozitif: zaman ölçeği; negatif: sabit hız (adım başına |scale| ms).
 * @returns {number}
 */
function scopeWindow(steps, cur, scale) {
  if (scale > 0) return SCOPE_REAL_MS * 1000 / scale;
  // Son komutların süreleri (zamanın ilerlediği adımlar)
  let n = 0, sum = 0;
  for (let k = cur; k > 0 && n < 20; k--) { const d = (steps[k].v.t || 0) - (steps[k - 1].v.t || 0); if (d > 0) { sum += d; n++; } }
  const avg = n ? sum / n : A51.cycleUs();
  if (scale === null) {
    let m = 0, w = 0;
    for (let k = cur; k > 0 && m < SCOPE_MANUAL_INSTR; k--) { const d = (steps[k].v.t || 0) - (steps[k - 1].v.t || 0); if (d > 0) { w += d; m++; } }
    return Math.max(w, SCOPE_MANUAL_INSTR * avg, 4 * A51.cycleUs());
  }
  return SCOPE_REAL_MS / -scale * avg;
}

/**
 * Grafiği çizer.
 * @param {HTMLCanvasElement} cv
 * @param {HTMLElement} infoEl - Grafiğin altındaki açıklama.
 * @param {{steps: Step[], cur: number, tNow: number, scale: ?number, portUse: ?Object, clkEl: ?HTMLElement}} o
 * @returns {void}
 */
function drawScope(cv, infoEl, o) {
  const { steps, cur, tNow } = o, st = steps[cur].cpu, k = A51.coreOf(), T = A51.clockUs();
  const win = scopeWindow(steps, cur, o.scale), tStart = tNow - win;
  if (o.clkEl) {
    const txt = (k.aduc ? "ADuC841" : "8051") + " · " + num(A51.CLOCK.mhz, 4) + " MHz · T = " + L(A51.fmtUs(T)) + " · 1 cycle = " + L(A51.fmtUs(A51.cycleUs()));
    if (o.clkEl.textContent !== txt) o.clkEl.textContent = txt;
  }

  // Penceredeki adımlar (en eskisi pencerenin başından önceki son adım)
  let k0 = cur;
  while (k0 > 0 && scopeT(steps, k0) > tStart) k0--;
  const seen = [];
  // t: grafikteki zaman (scopeT) · vt / prevVt: simülasyon zamanı (komut başlangıcı = önceki adımın v.t'si; ALE için)
  for (let j = k0; j <= cur; j++) seen.push({ t: scopeT(steps, j), v: scopePins(steps[j]), vt: steps[j].v.t || 0, prevVt: j > 0 ? steps[j - 1].v.t || 0 : 0 });

  // PWM (ADuC841): sürülen pinler port satırlarından çıkarılır
  const pwmRows = [], pwmMask = {};
  if (st && st.sfr && k.aduc && st.sfr[0xAE] >> 4 & 7) {
    const g = A51.pwmConfig(st);
    A51.pwmChannels(st).forEach((c, ch) => {
      if (!c) return;
      const pin = g.pins[ch], a = pin.startsWith("P2") ? 0xA0 : 0xB0;
      pwmMask[a] = (pwmMask[a] || 0) | 1 << +pin.slice(3);
      pwmRows.push({ ch, name: "PWM" + ch, pin, hz: g.hz, period: c.period, from: c.from, to: c.to,
        duty: c.sd !== undefined ? c.sd : (c.to - c.from) / c.period, sd: c.sd !== undefined });
    });
  }

  // Port satırları: kullanılan ya da değişen pinler; 4+ pinli port veri yolu olarak
  const portRows = [];
  // Pencerede değişen bitler (port başına tek geçiş)
  const movedBits = SCOPE_PORTS.map((a, p) => { let m = 0; const v0 = seen[0].v[p]; for (const x of seen) m |= x.v[p] ^ v0; return m; });
  SCOPE_PORTS.forEach((a, p) => {
    const bits = [];
    for (let bit = 7; bit >= 0; bit--) {
      if ((pwmMask[a] || 0) >> bit & 1) continue;
      const u = o.portUse && o.portUse[a], used = u && A51.pinRole(u, bit) !== "free";
      const moved = movedBits[p] >> bit & 1;
      if (used || moved) bits.push(bit);
    }
    if (bits.length >= 4) portRows.push({ bus: true, p, name: A51.PORTS[a] });
    else bits.forEach(bit => portRows.push({ p, bit, name: A51.PORTS[a] + "." + bit }));
  });
  portRows.splice(SCOPE_MAX_ROWS);

  // Tuval
  const LBL = 58, ROW = 22, TOP = 16, rows = 2 + pwmRows.length + portRows.length;
  const W = Math.max(220, cv.parentElement.clientWidth), H = TOP + rows * ROW + 2, dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px"; }
  const g = cv.getContext("2d"), css = getComputedStyle(document.body);
  const C = { grid: css.getPropertyValue("--border").trim() || "#e2e8f0", muted: css.getPropertyValue("--muted").trim() || "#64748b",
    text: css.getPropertyValue("--text").trim() || "#0f172a", xtal: "#2563eb", ale: "#c2410c", pwm: "#9333ea", pin: "#16a34a", now: "#7c3aed" };
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const plotW = W - LBL - 4, X = t => LBL + (t - tStart) / win * plotW;
  const t0 = Math.max(tStart, 0), x0 = X(t0);   // reset'ten (t = 0) önce işaret yok
  const yHi = r => TOP + r * ROW + 4, yLo = r => TOP + r * ROW + ROW - 4;

  // Zaman ekseni
  g.font = "10px 'JetBrains Mono', monospace"; g.textBaseline = "alphabetic";
  for (let q = 0; q <= 4; q++) {
    const x = LBL + q * plotW / 4;
    g.strokeStyle = C.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(x + .5, TOP - 2); g.lineTo(x + .5, H - 1); g.stroke();
    g.fillStyle = C.muted; g.textAlign = q === 4 ? "right" : q === 0 ? "left" : "center";
    if (q === 0) continue;   // sol kenar etiketsiz: etiketler üst üste binmesin
    const dt = win * (4 - q) / 4, r3 = +dt.toPrecision(3);   // 3 anlamlı basamak
    g.fillText(q === 4 ? LT("now", "şimdi") : "−" + L(A51.fmtUs(r3)), x, 10);
  }
  if (t0 > tStart) { g.fillStyle = C.grid + "66"; g.fillRect(LBL, TOP, x0 - LBL, H - TOP - 1); }
  const label = (r, text, color) => { g.fillStyle = color; g.font = "600 11px Inter, sans-serif"; g.textAlign = "left"; g.fillText(text, 2, yLo(r) - 2); };
  const band = (r, color, text) => {
    g.fillStyle = color + "22"; g.fillRect(x0, yHi(r), X(tNow) - x0, yLo(r) - yHi(r));
    g.fillStyle = color; g.font = "10px 'JetBrains Mono', monospace"; g.textAlign = "left"; g.fillText(text, x0 + 5, yLo(r) - 3);
  };
  const tooFast = LT(" (too fast at this scale)", " (bu ölçekte çizilemez)");
  /** Periyodik işaret: `off` anından başlayarak her T periyodunda [a, b) aralığında 1. */
  const periodic = (r, P, a, b, color, bandText, off = 0, from = t0) => {
    if (plotW * P / win < 3) return band(r, color, bandText);
    g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath();
    let y = yLo(r); g.moveTo(Math.max(x0, X(from)), y);
    for (let n = Math.floor((from - off) / P); off + n * P < tNow; n++) {
      [[off + n * P + a, yHi(r)], [off + n * P + b, yLo(r)]].forEach(([t, ny]) => { if (t < from || t > tNow) return; const x = X(t); g.lineTo(x, y); g.lineTo(x, ny); y = ny; });
    }
    g.lineTo(X(tNow), y); g.stroke();
  };
  /** Basamak işaret: lv(t) yalnızca `edges` anlarında değişebilir. */
  const stepLine = (r, color, edges, lv) => {
    g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath();
    let y = lv(t0) ? yHi(r) : yLo(r); g.moveTo(x0, y);
    edges.forEach(t => { if (t <= t0 || t > tNow) return; const ny = lv(t) ? yHi(r) : yLo(r); if (ny !== y) { const x = X(t); g.lineTo(x, y); g.lineTo(x, ny); y = ny; } });
    g.lineTo(X(tNow), y); g.stroke();
  };

  // XTAL1 (giriş) ve ALE (çıkış)
  // Kristal reset'ten önce de salınır: XTAL1 pencerenin tamamında çizilir (diğer işaretler reset'ten sonra)
  label(0, "XTAL1", C.xtal);
  periodic(0, T, 0, T / 2, C.xtal, num(A51.CLOCK.mhz, 4) + " MHz" + tooFast, 0, tStart);
  label(1, "ALE", C.ale);
  if (k.clocksPerCycle === 12) periodic(1, 6 * T, T, 3 * T, C.ale, "f/6 = " + fmtHz(A51.CLOCK.mhz * 1e6 / 6) + tooFast);
  else {
    const starts = seen.filter(x => x.vt > x.prevVt && x.prevVt >= t0).map(x => x.prevVt);
    if (starts.length > plotW / 3) band(1, C.ale, LT("T/2 pulse at every instruction start", "her komut başında T/2 darbe") + tooFast);
    else {
      g.strokeStyle = C.ale; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, yLo(1));
      starts.forEach(ts => { const a = X(ts), b = Math.max(a + 1.5, X(ts + T / 2)); g.lineTo(a, yLo(1)); g.lineTo(a, yHi(1)); g.lineTo(b, yHi(1)); g.lineTo(b, yLo(1)); });
      g.lineTo(X(tNow), yLo(1)); g.stroke();
    }
  }

  // PWM çıkışları (ADuC841)
  const info = [];
  pwmRows.forEach((w, i) => {
    const r = 2 + i, cntUs = 1e6 / w.hz, perUs = w.period * cntUs, on = Math.max(t0, st.pwm.startUs);
    label(r, w.name, C.pwm);
    const txt = w.pin + " · f = " + fmtHz(1e6 / perUs) + " · " + LT("duty ", "görev oranı ") + "%" + num(w.duty * 100, 1);
    info.push("<b>" + w.name + "</b> " + txt + (w.sd ? " (Σ-Δ)" : ""));
    if (!w.sd) periodic(r, perUs, w.from * cntUs, w.to * cntUs, C.pwm, txt, st.pwm.startUs, on);
    else if (win / cntUs <= 6000) {
      const edges = [];
      for (let n = Math.floor((on - st.pwm.startUs) / cntUs); n * cntUs + st.pwm.startUs <= tNow; n++) edges.push(st.pwm.startUs + n * cntUs);
      stepLine(r, C.pwm, edges, t => A51.pwmLevel(st, w.ch, t + 1e-9) === 1);
    } else band(r, C.pwm, txt);
  });

  // Port satırları (tek geçiş: binlerce adımda da her kare birkaç ms)
  portRows.forEach((row, i) => {
    const r = 2 + pwmRows.length + i;
    label(r, row.name, C.pin);
    if (row.bus) {
      // Veri yolu: değer değiştikçe çapraz geçiş, aralık yeterince genişse ortasında onaltılık değer
      const ym = (yHi(r) + yLo(r)) / 2, d = 3;
      const seg = (ta, tb, v, first, last) => {
        const a = X(ta), b = X(tb), ea = first ? 0 : Math.min(d, (b - a) / 2), eb = last ? 0 : Math.min(d, (b - a) / 2);
        g.beginPath(); g.moveTo(a, ym); g.lineTo(a + ea, yHi(r)); g.lineTo(b - eb, yHi(r)); g.lineTo(b, ym); g.lineTo(b - eb, yLo(r)); g.lineTo(a + ea, yLo(r)); g.closePath(); g.stroke();
        if (b - a > 26) { g.fillStyle = C.text; g.font = "10px 'JetBrains Mono', monospace"; g.textAlign = "center"; g.fillText(h2x(v) + "h", (a + b) / 2, ym + 3.5); }
      };
      g.strokeStyle = C.pin; g.lineWidth = 1.3;
      let ta = t0, v = seen[0].v[row.p], firstSeg = true;
      for (let j = 1; j < seen.length; j++) {
        const s = seen[j];
        if (s.t <= t0) { v = s.v[row.p]; continue; }
        if (s.t > tNow) break;
        if (s.v[row.p] !== v) { seg(ta, s.t, v, firstSeg, false); firstSeg = false; ta = s.t; v = s.v[row.p]; }
      }
      seg(ta, tNow, v, firstSeg, true);
      return;
    }
    // Tek pin: basamak çizgisi
    const bitOf = s => s.v[row.p] >> row.bit & 1;
    let lv = bitOf(seen[0]), j = 1;
    for (; j < seen.length && seen[j].t <= t0; j++) lv = bitOf(seen[j]);
    g.strokeStyle = C.pin; g.lineWidth = 1.5; g.beginPath();
    let y = lv ? yHi(r) : yLo(r); g.moveTo(x0, y);
    for (; j < seen.length && seen[j].t <= tNow; j++) {
      const ny = bitOf(seen[j]) ? yHi(r) : yLo(r);
      if (ny !== y) { const x = X(seen[j].t); g.lineTo(x, y); g.lineTo(x, ny); y = ny; }
    }
    g.lineTo(X(tNow), y); g.stroke();
    // Düzenli değişen pin: son tam periyot (yükselen → düşen → yükselen kenar)
    const edges = [];
    for (let q = seen.length - 1; q > 0 && edges.length < 3; q--) {
      const a = bitOf(seen[q]), b = bitOf(seen[q - 1]);
      if (a !== b) edges.push({ t: seen[q].t, up: a === 1 });
    }
    if (edges.length === 3 && edges[0].t > edges[2].t) {
      const per = edges[0].t - edges[2].t, high = edges[2].up ? edges[1].t - edges[2].t : edges[0].t - edges[1].t;
      info.push("<b>" + row.name + "</b> f = " + fmtHz(1e6 / per) + " · " + LT("duty ", "görev oranı ") + "%" + num(high / per * 100, 1));
    }
  });

  // "Şimdi" çizgisi
  g.strokeStyle = C.now; g.lineWidth = 1; g.beginPath(); g.moveTo(LBL + plotW + .5, TOP - 2); g.lineTo(LBL + plotW + .5, H - 1); g.stroke();

  const winTxt = o.scale === null
    ? LT("Window: last " + SCOPE_MANUAL_INSTR + " instructions (" , "Pencere: son " + SCOPE_MANUAL_INSTR + " komut (") + L(A51.fmtUs(win)) + ")"
    : LT("Window: last ", "Pencere: son ") + L(A51.fmtUs(win)) + (o.scale > 0 ? " (= " + SCOPE_REAL_MS / 1000 + LT(" s on screen)", " s ekran süresi)") : "");
  const html = winTxt + (info.length ? '<div class="pwmInfo">' + info.join(" · ") + "</div>" : "");
  if (infoEl.dataset.h !== html) { infoEl.dataset.h = html; infoEl.innerHTML = html; }
}
