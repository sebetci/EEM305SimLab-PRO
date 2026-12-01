/**
 * @file        src/js/emulator/dac.js
 * @summary     ADuC841'in iki 12 bit DAC'ı (DAC0, DAC1).
 * @description Veri sayfasına göre (Table 16, "DAC"):
 *                - DACCON (FDh, reset 04h): MODE (7, 1 = 8 bit, 0 = 12 bit) · RNG1 / RNG0 (6 / 5, 1 = 0…AVDD, 0 = 0…VREF) ·
 *                  CLR1 / CLR0 (4 / 3, 1 = normal, 0 = çıkış 0 V) · SYNC (2) · PD1 / PD0 (1 / 0, 1 = DAC açık)
 *                - Veri: DAC0L (F9h), DAC0H (FAh), DAC1L (FBh), DAC1H (FCh). 12 bit modda kod = DACxH (alt 4 bit) : DACxL;
 *                  8 bit modda kod = DACxL.
 *                - SYNC = 1 iken çıkış DACxL yazıldığı anda güncellenir (bu yüzden önce DACxH, sonra DACxL yazılır).
 *                  SYNC = 0 iken çıkışlar değişmez; SYNC 1 yapılınca iki DAC birlikte güncellenir.
 *              Çıkış = kod / 4096 × aralık (8 bit modda / 256). VREF = 2,5 V; AVDD bu simülasyonda 5 V kabul edilir.
 *              Veri sayfası notu: 0…VREF aralığının doğru çalışması için ADC açık olmalıdır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/** AVDD besleme gerilimi (V; varsayım). @type {number} */
const DAC_AVDD = 5.0;

/**
 * Bir DAC'ın ayarı ve register'lardaki kodun karşılığı.
 * @param {Cpu} c
 * @param {number} k - 0 ya da 1.
 * @returns {{on: number, clr: number, range: number, bits: number, code: number, v: number}}
 */
function dacConfig(c, k) {
  const dc = c.sfr[0xFD], lo = c.sfr[0xF9 + 2 * k], hi = c.sfr[0xFA + 2 * k], bits = dc >> 7 & 1 ? 8 : 12;
  const code = bits === 8 ? lo : ((hi & 0x0F) << 8) | lo, range = dc >> (5 + k) & 1 ? DAC_AVDD : ADC_VREF;
  const on = dc >> k & 1, clr = dc >> (3 + k) & 1;
  return { on, clr, range, bits, code, v: on && clr ? code / (bits === 8 ? 256 : 4096) * range : 0 };
}

/**
 * Komuttan sonra: DAC register'larına yazıldıysa çıkışları günceller.
 * @param {Cpu} c
 * @param {Set<number>} wrote - Bu komutta yazılan SFR adresleri.
 * @returns {void}
 */
function dacUpdate(c, wrote) {
  const sync = c.sfr[0xFD] >> 2 & 1;
  const trigger = sync && (wrote.has(0xF9) || wrote.has(0xFB) || wrote.has(0xFD));
  if (!trigger) {
    if (!sync && [0xF9, 0xFA, 0xFB, 0xFC].some(a => wrote.has(a))) c.log.push({ t: "note", m: T2("DAC: SYNC = 0, outputs keep their value until SYNC is set", "DAC: SYNC = 0, SYNC 1 yapılana kadar çıkışlar değişmez") });
    return;
  }
  const nv = [0, 1].map(k => dacConfig(c, k).v);
  [0, 1].forEach(k => {
    if (Math.abs(nv[k] - c.dac.v[k]) < 1e-12) return;
    const g = dacConfig(c, k), vs = nv[k].toFixed(3);
    c.log.push({ t: "note", m: T2("DAC" + k + " output: code " + g.code + " / " + (g.bits === 8 ? 256 : 4096) + " × " + g.range + " V = " + vs + " V",
                                  "DAC" + k + " çıkışı: kod " + g.code + " / " + (g.bits === 8 ? 256 : 4096) + " × " + String(g.range).replace(".", ",") + " V = " + vs.replace(".", ",") + " V") });
  });
  if (nv[0] !== c.dac.v[0] || nv[1] !== c.dac.v[1]) { c.dac.v = nv; c.events.push({ k: "dac", t: c.timeUs, v0: nv[0], v1: nv[1] }); }
}
