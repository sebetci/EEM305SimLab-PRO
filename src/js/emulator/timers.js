/**
 * @file        src/js/emulator/timers.js
 * @summary     Timer/Counter 0, 1 ve 2 ile pinlerin örneklenmesi (dış kesmeler ve sayaç girişleri).
 * @description Timer'lar her makine çevriminde (cycle) bir artar (ADuC841'de bu, çekirdek saatiyle aynı hızdır;
 *              veri sayfası "Timer Operation"). Runner her komuttan sonra {@link tickTimers} ile komutun cycle sayısını
 *              ekler. Sayaç (counter) modunda timer, pinindeki 1→0 geçişlerini sayar; bunları {@link samplePins} yakalar.
 *
 *              Timer 0 / 1 — TMOD (89h): | GATE1 | C/T1 | M1 | M0 | GATE0 | C/T0 | M1 | M0 |, TCON (88h): | TF1 | TR1 | TF0 | TR0 | IE1 | IT1 | IE0 | IT0 |
 *                mod 0: 13 bit · mod 1: 16 bit · mod 2: 8 bit otomatik yükleme (TL ← TH) · mod 3: Timer 0 iki 8 bit timer
 *                (TL0: TR0/TF0, TH0: TR1/TF1), Timer 1 durur. GATE = 1: yalnızca TRx = 1 VE INTx pini 1 iken sayar.
 *                Sayaç girişleri: T0 = P3.4, T1 = P3.5. Dış kesmeler: INT0 = P3.2, INT1 = P3.3 (ITx = 1 kenar, 0 seviye).
 *
 *              Timer 2 (yalnızca ADuC841 / 8052) — T2CON (C8h): | TF2 | EXF2 | RCLK | TCLK | EXEN2 | TR2 | CNT2 | CAP2 |
 *                CAP2 = 0: 16 bit otomatik yükleme; taşmada TH2:TL2 ← RCAP2H:RCAP2L, TF2 ← 1.
 *                CAP2 = 1: 16 bit yakalama; taşmada TF2 ← 1; EXEN2 = 1 iken T2EX'teki 1→0 geçişi TH2:TL2'yi RCAP2'ye kopyalar.
 *                EXEN2 = 1 iken T2EX (P1.1) 1→0 geçişi EXF2'yi kurar (otomatik yüklemede yeniden yüklemeyi de tetikler).
 *                CNT2 = 1: T2 (P1.0) pinindeki 1→0 geçişlerini sayar. TF2 ve EXF2 donanımca silinmez.
 *                RCLK/TCLK (seri port saati) bu simülasyonda modellenmez.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/**
 * Timer 0 / 1 tanımları.
 * @type {Array<{n: number, tl: number, th: number, tr: number, tf: number, shift: number, countPin: number, intPin: number}>}
 */
const TIMERS = [
  { n: 0, tl: 0x8A, th: 0x8C, tr: 4, tf: 5, shift: 0, countPin: 4, intPin: 2 },
  { n: 1, tl: 0x8B, th: 0x8D, tr: 6, tf: 7, shift: 4, countPin: 5, intPin: 3 }
];

/** Timer 0/1 modlarının kısa açıklaması. @type {Bilingual[]} */
const TIMER_MODES = [T2("13-bit", "13 bit"), T2("16-bit", "16 bit"), T2("8-bit auto-reload", "8 bit otomatik yükleme"), T2("split (Timer 0)", "ikiye bölünmüş (Timer 0)")];

/**
 * Hesaplama notu ekler ("İşlemcinin İçinde Olanlar" listesine gider).
 * @param {Cpu} c
 * @param {string} en
 * @param {string} tr
 * @returns {void}
 */
const note = (c, en, tr) => c.log.push({ t: "note", m: T2(en, tr) });

/**
 * Bir timer'ın TMOD ayarı.
 * @param {Cpu} c
 * @param {number} k - 0 ya da 1.
 * @returns {{gate: number, ct: number, mode: number}}
 */
function timerConfig(c, k) {
  const v = (c.sfr[0x89] >> TIMERS[k].shift) & 0xF;
  return { gate: v >> 3 & 1, ct: v >> 2 & 1, mode: v & 3 };
}

/**
 * Timer 0/1 sayıyor mu?
 * @param {Cpu} c
 * @param {number} k
 * @returns {boolean}
 */
function timerRuns(c, k) {
  const t = TIMERS[k], cfg = timerConfig(c, k);
  if (k === 1 && cfg.mode === 3) return false;
  if (!(c.sfr[0x88] >> t.tr & 1)) return false;
  return !cfg.gate || (pinLevel(c, 0xB0) >> t.intPin & 1) === 1;
}

/**
 * TCON ya da T2CON'da bir bayrağı kurar.
 * @param {Cpu} c
 * @param {number} a - SFR adresi.
 * @param {number} bit
 * @param {string} en
 * @param {string} tr
 * @returns {void}
 */
function setFlag(c, a, bit, en, tr) { c.sfr[a] |= 1 << bit; note(c, en, tr); }

/**
 * Timer 0/1'e n sayım ekler.
 * @param {Cpu} c
 * @param {number} k
 * @param {number} n
 * @returns {void}
 */
function countTimer(c, k, n) {
  const t = TIMERS[k], { mode } = timerConfig(c, k);
  let tl = c.sfr[t.tl], th = c.sfr[t.th];
  const before = h2(th) + h2(tl);
  for (let i = 0; i < n; i++) {
    if (mode === 0) {
      let v = ((th << 5) | (tl & 0x1F)) + 1;
      if (v > 0x1FFF) { v = 0; setFlag(c, 0x88, t.tf, "Timer " + k + " overflow (13-bit 1FFFh → 0000h): TF" + k + " ← 1", "Timer " + k + " taştı (13 bit 1FFFh → 0000h): TF" + k + " ← 1"); }
      th = v >> 5; tl = (tl & 0xE0) | (v & 0x1F);
    } else if (mode === 1) {
      let v = ((th << 8) | tl) + 1;
      if (v > 0xFFFF) { v = 0; setFlag(c, 0x88, t.tf, "Timer " + k + " overflow (FFFFh → 0000h): TF" + k + " ← 1", "Timer " + k + " taştı (FFFFh → 0000h): TF" + k + " ← 1"); }
      th = v >> 8; tl = v & 0xFF;
    } else if (mode === 2) {
      tl++;
      if (tl > 0xFF) { tl = th; setFlag(c, 0x88, t.tf, "Timer " + k + " overflow: TL" + k + " ← TH" + k + " = " + h2(th) + "h (auto-reload), TF" + k + " ← 1", "Timer " + k + " taştı: TL" + k + " ← TH" + k + " = " + h2(th) + "h (otomatik yükleme), TF" + k + " ← 1"); }
    } else {
      tl++;
      if (tl > 0xFF) { tl = 0; setFlag(c, 0x88, 5, "TL0 overflow (mode 3): TF0 ← 1", "TL0 taştı (mod 3): TF0 ← 1"); }
    }
  }
  c.sfr[t.tl] = tl & 0xFF; c.sfr[t.th] = th & 0xFF;
  note(c, "Timer " + k + " (mode " + mode + "): TH" + k + ":TL" + k + " " + before + "h → " + h2(th) + h2(tl) + "h (+" + n + ")",
          "Timer " + k + " (mod " + mode + "): TH" + k + ":TL" + k + " " + before + "h → " + h2(th) + h2(tl) + "h (+" + n + ")");
}

/** Timer 2 çalışıyor mu? (yalnızca ADuC841) @param {Cpu} c @returns {boolean} */
const t2Runs = c => coreOf().aduc && (c.sfr[0xC8] >> 2 & 1) === 1;

/**
 * Timer 2'ye n sayım ekler.
 * @param {Cpu} c
 * @param {number} n
 * @returns {void}
 */
function countTimer2(c, n) {
  const cap = c.sfr[0xC8] & 1;
  let v = (c.sfr[0xCD] << 8) | c.sfr[0xCC];
  const before = h4(v);
  for (let i = 0; i < n; i++) {
    v++;
    if (v > 0xFFFF) {
      if (cap) { v = 0; setFlag(c, 0xC8, 7, "Timer 2 overflow (capture mode): TF2 ← 1", "Timer 2 taştı (yakalama modu): TF2 ← 1"); }
      else {
        v = (c.sfr[0xCB] << 8) | c.sfr[0xCA];
        setFlag(c, 0xC8, 7, "Timer 2 overflow: TH2:TL2 ← RCAP2 = " + h4(v) + "h (auto-reload), TF2 ← 1", "Timer 2 taştı: TH2:TL2 ← RCAP2 = " + h4(v) + "h (otomatik yükleme), TF2 ← 1");
      }
      if (c.sfr[0xEF] >> 1 & 1) adcStartFromTimer2(c);   // ADCCON1.T2C: Timer 2 taşması ADC dönüşümünü başlatır
    }
  }
  c.sfr[0xCD] = v >> 8; c.sfr[0xCC] = v & 0xFF;
  note(c, "Timer 2: TH2:TL2 " + before + "h → " + h4(v) + "h (+" + n + ")", "Timer 2: TH2:TL2 " + before + "h → " + h4(v) + "h (+" + n + ")");
}

/**
 * Komutun süresi kadar zamanlayıcı modundaki timer'ları ilerletir.
 * @param {Cpu} c
 * @param {number} cycles
 * @returns {void}
 */
function tickTimers(c, cycles) {
  [0, 1].forEach(k => { if (!timerConfig(c, k).ct && timerRuns(c, k)) countTimer(c, k, cycles); });
  if (timerConfig(c, 0).mode === 3 && (c.sfr[0x88] >> 6 & 1)) {   // mod 3: TH0, TR1 ile çalışır ve TF1'i kurar
    let th = c.sfr[0x8C] + cycles;
    if (th > 0xFF) { th &= 0xFF; setFlag(c, 0x88, 7, "TH0 overflow (mode 3): TF1 ← 1", "TH0 taştı (mod 3): TF1 ← 1"); }
    c.sfr[0x8C] = th;
  }
  if (t2Runs(c) && !(c.sfr[0xC8] >> 1 & 1)) countTimer2(c, cycles);
}

/**
 * Pinleri örnekler: INT0/INT1 (IE0/IE1), T0/T1 sayaç girişleri ve Timer 2'nin T2 (P1.0) / T2EX (P1.1) girişleri.
 * Her komuttan sonra ve kullanıcı bir pine giriş verdiğinde çağrılır.
 * @param {Cpu} c
 * @returns {void}
 */
function samplePins(c) {
  const p3 = pinLevel(c, 0xB0), p3o = c.p3Prev ?? p3, p1 = pinLevel(c, 0x90), p1o = c.p1Prev ?? p1;
  const fell = (o, n, b) => (o >> b & 1) === 1 && (n >> b & 1) === 0;
  [[2, 0, 1, "INT0", "IE0"], [3, 2, 3, "INT1", "IE1"]].forEach(([pin, itBit, ieBit, nm, flag]) => {
    const edge = c.sfr[0x88] >> itBit & 1, low = !(p3 >> pin & 1), cur = c.sfr[0x88] >> ieBit & 1;
    if (edge && fell(p3o, p3, pin)) setFlag(c, 0x88, ieBit, nm + " (P3." + pin + ") 1→0 edge: " + flag + " ← 1", nm + " (P3." + pin + ") pininde 1→0 kenarı: " + flag + " ← 1");
    else if (!edge && low !== !!cur) {
      c.sfr[0x88] = low ? c.sfr[0x88] | (1 << ieBit) : c.sfr[0x88] & ~(1 << ieBit);
      note(c, nm + " level-triggered: pin " + (low ? 0 : 1) + " → " + flag + " ← " + (low ? 1 : 0), nm + " seviye tetiklemeli: pin " + (low ? 0 : 1) + " → " + flag + " ← " + (low ? 1 : 0));
    }
  });
  [0, 1].forEach(k => { if (timerConfig(c, k).ct && timerRuns(c, k) && fell(p3o, p3, TIMERS[k].countPin)) countTimer(c, k, 1); });
  if (coreOf().aduc) {
    if (t2Runs(c) && (c.sfr[0xC8] >> 1 & 1) && fell(p1o, p1, 0)) countTimer2(c, 1);
    if ((c.sfr[0xC8] >> 3 & 1) && fell(p1o, p1, 1)) {   // EXEN2 ve T2EX (P1.1) düşen kenarı
      if (c.sfr[0xC8] & 1) {
        c.sfr[0xCA] = c.sfr[0xCC]; c.sfr[0xCB] = c.sfr[0xCD];
        setFlag(c, 0xC8, 6, "T2EX 1→0: RCAP2 ← TH2:TL2 = " + h2(c.sfr[0xCD]) + h2(c.sfr[0xCC]) + "h (capture), EXF2 ← 1", "T2EX 1→0: RCAP2 ← TH2:TL2 = " + h2(c.sfr[0xCD]) + h2(c.sfr[0xCC]) + "h (yakalama), EXF2 ← 1");
      } else {
        c.sfr[0xCC] = c.sfr[0xCA]; c.sfr[0xCD] = c.sfr[0xCB];
        setFlag(c, 0xC8, 6, "T2EX 1→0: TH2:TL2 ← RCAP2 (reload), EXF2 ← 1", "T2EX 1→0: TH2:TL2 ← RCAP2 (yeniden yükleme), EXF2 ← 1");
      }
    }
  }
  c.p3Prev = p3; c.p1Prev = p1;
}

/**
 * Timer 0/1'in taşmasına kalan sayım.
 * @param {Cpu} c
 * @param {number} k
 * @returns {number}
 */
function countsToOverflow(c, k) {
  const t = TIMERS[k], { mode } = timerConfig(c, k), tl = c.sfr[t.tl], th = c.sfr[t.th];
  if (mode === 0) return 0x2000 - ((th << 5) | (tl & 0x1F));
  if (mode === 1) return 0x10000 - ((th << 8) | tl);
  return 0x100 - tl;
}
