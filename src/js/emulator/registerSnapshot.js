/**
 * @file        src/js/emulator/registerSnapshot.js
 * @summary     Bir adımdaki bütün register'ların değer listesini üretir (`v.regs`).
 * @description Register izleme şeridi (sim/registers.js) her adımda bu listeyi okur.
 *              Anahtarlar `sim/registers.js` > `REGISTERS` listesindeki id'lerle BİREBİR aynıdır.
 *              Değerler metindir: 8 bit > `"5A"`, 16 bit > `"0030"`, 1 bit > `"0"`/`"1"`, bilinmiyor > `"??"`.
 *
 *              Yeni bir register izlemek için:
 *                1. `sim/registers.js` > `REGISTERS` listesine bir kayıt ekle (id, grup, açıklama…).
 *                2. Değeri SFR alanında duruyorsa bu dosyadaki {@link SFR_IDS} listesine adını ekle;
 *                   başka bir yerden geliyorsa {@link captureRegisters} içine `out[id] = …` satırı ekle.
 *                3. `sim/registers.js` > `demoRegisters` içine de ekle (Alt Program Çağrıları için).
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Değeri doğrudan `c.sfr[adres]`'ten okunan register'lar (adları `SFR` tablosundaki gibi).
 * @type {string[]}
 */
const SFR_IDS = ["SP", "B", "PSW", "DPH", "DPL", "P0", "P1", "P2", "P3", "TMOD", "TCON", "TH0", "TL0", "TH1", "TL1", "IE", "IP", "SCON", "SBUF", "PCON"];

/**
 * PSW bitlerinin adı > bit numarası (7 = CY … 0 = P).
 * @type {Object<string, number>}
 */
const PSW_BITS = { CY: 7, AC: 6, F0: 5, RS1: 4, RS0: 3, OV: 2, P: 0 };

/**
 * İşlemcinin o anki durumundan bütün register'ların değer listesini üretir.
 * @param {Cpu} c - İşlemci durumu.
 * @param {Object<string, string>} v - `runner.js`'in o adım için hazırladığı durum kopyası.
 *        PC, `v.pch`/`v.pcl`'den okunur; böylece RET mikro adımındaki `"--"` gösterimi korunur.
 *        R0–R7 de `v`'deki RAM kopyasından (`m00`…) okunur.
 * @returns {Object<string, string>} Register id > değer metni.
 * @example captureRegisters(c, v)  // { PC: "0030", A: "05", PSW: "00", CY: "0", R0: "??", … }
 */
function captureRegisters(c, v) {
  const out = { PC: v.pch + v.pcl, A: h2(c.sfr[SFR.ACC]) };
  // Program hiç yazmadıysa SBUF gibi reset değeri tanımsız olanlar "??" gösterilir
  SFR_IDS.forEach(id => { const x = c.sfr[SFR[id]]; out[id] = x === undefined ? (id === "SBUF" ? "??" : "00") : h2(x); });
  out.DPTR = out.DPH + out.DPL;
  const psw = c.sfr[SFR.PSW];
  Object.keys(PSW_BITS).forEach(k => { out[k] = String((psw >> PSW_BITS[k]) & 1); });
  // R0–R7: aktif bankın (PSW.RS1:RS0) RAM'deki karşılıkları
  const base = bankBase(c);
  for (let n = 0; n < 8; n++) out["R" + n] = v["m" + h2(base + n)] ?? "??";
  return out;
}
