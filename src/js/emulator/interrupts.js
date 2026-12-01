/**
 * @file        src/js/emulator/interrupts.js
 * @summary     Kesmeler: bekleyen kesmenin seçilmesi ve kesme yanıtı (donanımın yaptığı LCALL).
 * @description Her komuttan sonra, bir sonraki komut getirilmeden önce bekleyen kesme olup olmadığına bakılır.
 *              Kabul koşulları: bayrak 1, IE'de EA ve kaynağın izin biti 1, önceliği (IP) çalışan kesme alt
 *              programının önceliğinden yüksek, önceki komut RETI ya da IE/IP'ye yazma değil.
 *              Aynı öncelik seviyesindeki kaynaklar ADuC841 veri sayfası Table 39'daki sırayla seçilir.
 *              Kesme yanıtı: PC stack'e (önce düşük byte), PC ← vektör (Table 40). Süre: ADuC841'de 3 cycle,
 *              klasik 8051'de 2 cycle. TF0/TF1, kenar tetiklemeli IE0/IE1 ve ADCI donanımca silinir; TF2/EXF2 silinmez.
 *
 *              | Kaynak     | Bayrak            | İzin (IE)  | Öncelik (IP) | Vektör | Yalnız ADuC841 |
 *              |------------|-------------------|------------|--------------|--------|----------------|
 *              | IE0        | TCON.1            | EX0 IE.0   | PX0 IP.0     | 0003h  |                |
 *              | ADCI       | ADCCON2.7         | EADC IE.6  | PADC IP.6    | 0033h  | ✓              |
 *              | TF0        | TCON.5            | ET0 IE.1   | PT0 IP.1     | 000Bh  |                |
 *              | IE1        | TCON.3            | EX1 IE.2   | PX1 IP.2     | 0013h  |                |
 *              | TF1        | TCON.7            | ET1 IE.3   | PT1 IP.3     | 001Bh  |                |
 *              | TF2 + EXF2 | T2CON.7 / T2CON.6 | ET2 IE.5   | PT2 IP.5     | 002Bh  | ✓              |
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/**
 * Kesme kaynakları (aynı öncelik seviyesinde yukarıdan aşağıya sorgulanır).
 * @type {Array<{id: string, name: Bilingual, flags: Array<number[]>, en: number, pri: number, vec: number, itBit: ?number, autoClear: boolean, aduc: boolean}>}
 *  - flags: [[SFR adresi, bit], …] — herhangi biri 1 ise istek var
 */
const IRQ_SOURCES = [
  { id: "IE0", name: T2("INT0 (P3.2)", "INT0 (P3.2)"), flags: [[0x88, 1]], en: 0, pri: 0, vec: 0x03, itBit: 0, autoClear: true, aduc: false },
  { id: "ADCI", name: T2("ADC conversion done", "ADC dönüşümü bitti"), flags: [[0xD8, 7]], en: 6, pri: 6, vec: 0x33, itBit: null, autoClear: true, aduc: true },
  { id: "TF0", name: T2("Timer 0 overflow", "Timer 0 taşması"), flags: [[0x88, 5]], en: 1, pri: 1, vec: 0x0B, itBit: null, autoClear: true, aduc: false },
  { id: "IE1", name: T2("INT1 (P3.3)", "INT1 (P3.3)"), flags: [[0x88, 3]], en: 2, pri: 2, vec: 0x13, itBit: 2, autoClear: true, aduc: false },
  { id: "TF1", name: T2("Timer 1 overflow", "Timer 1 taşması"), flags: [[0x88, 7]], en: 3, pri: 3, vec: 0x1B, itBit: null, autoClear: true, aduc: false },
  { id: "TF2", name: T2("Timer 2 (TF2 / EXF2)", "Timer 2 (TF2 / EXF2)"), flags: [[0xC8, 7], [0xC8, 6]], en: 5, pri: 5, vec: 0x2B, itBit: null, autoClear: false, aduc: true }
];

/** Geçerli çekirdekteki kaynaklar. @returns {Object[]} */
const irqSources = () => IRQ_SOURCES.filter(s => !s.aduc || coreOf().aduc);

/**
 * Bir kaynağın durumu.
 * @param {Cpu} c
 * @param {Object} s
 * @returns {{flag: number, enabled: number, high: number}}
 */
const irqState = (c, s) => ({ flag: s.flags.some(([a, b]) => c.sfr[a] >> b & 1) ? 1 : 0, enabled: c.sfr[0xA8] >> s.en & 1, high: c.sfr[0xB8] >> s.pri & 1 });

/**
 * Şu anda kabul edilecek kesme (yoksa null).
 * @param {Cpu} c
 * @returns {?Object}
 */
function pendingIrq(c) {
  if (c.irqBlock || !(c.sfr[0xA8] >> 7 & 1)) return null;
  const level = c.isr.length ? c.isr[c.isr.length - 1] : -1;
  for (const want of [1, 0]) {
    if (want <= level) continue;
    const s = irqSources().find(x => { const st = irqState(c, x); return st.flag && st.enabled && st.high === want; });
    if (s) return s;
  }
  return null;
}

/**
 * Kesmeler açıkken işlemci "SJMP $" gibi bir bekleme döngüsünde kalabilir; bu durumda program bitmiş sayılmaz.
 * @param {Cpu} c
 * @returns {boolean}
 */
const irqEnabled = c => (c.sfr[0xA8] >> 7 & 1) === 1 && (c.sfr[0xA8] & 0x7F) !== 0;

/**
 * Kesme yanıtı: PC'yi stack'e yazar, vektöre atlar, bayrağı siler.
 * @param {Cpu} c
 * @param {Object} s
 * @returns {{ret: number, s1: number, s2: number, level: number}} Dönüş adresi ve stack adresleri (ekran için).
 */
function enterIrq(c, s) {
  const level = irqState(c, s).high, ret = c.pc;
  push(c, ret & 0xFF);
  const s1 = c.sfr[0x81];
  push(c, ret >> 8);
  const s2 = c.sfr[0x81];
  c.pc = s.vec;
  if (s.autoClear && (s.itBit === null || (c.sfr[0x88] >> s.itBit & 1))) s.flags.forEach(([a, b]) => { c.sfr[a] &= ~(1 << b); });
  c.isr.push(level);
  return { ret, s1, s2, level };
}
