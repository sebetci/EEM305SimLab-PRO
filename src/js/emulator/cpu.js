/**
 * @file        src/js/emulator/cpu.js
 * @summary     İşlemci (CPU) durumu ve komutların ortak kullandığı küçük işlemler.
 * @description `instructionTable.js`'teki her komut, işini bu dosyadaki işlemlerle yapar
 *              (register okuma/yazma, stack'e atma, toplama, bayrak ayarlama…). Bu işlemler,
 *              yaptıkları her okuma ve yazmayı {@link Cpu} nesnesinin `log` ve `reads` alanlarına
 *              kaydeder; `runner.js` bu kayıtlarla adım açıklamalarını ve veri akışı oklarını üretir.
 *
 *              Adres alanları: 00h–7Fh dahili RAM, 80h–FFh SFR (doğrudan adreslemede).
 *
 *              Portlar (P0–P3) iki parçadır:
 *                - LATCH: portun SFR'si; programın yazdığı değer.
 *                - PİN: dış dünyadaki seviye = latch AND dış giriş (`ext`). Dış giriş, kullanıcının ekrandan
 *                  pinlere verdiği seviyedir (varsayılan 1: pull-up). Latch biti 0 ise pin 0'a sürülür ve
 *                  dışarıdan verilen 1 okunamaz.
 *              Okuma komutları (MOV A,P1 · JB P1.0 · MOV C,P1.0) PİNİ, oku-değiştir-yaz komutları
 *              (ANL P1,… · SETB P1.0 · INC P1 · DJNZ P1,… ) LATCH'i okur (bkz. {@link rd}). Gerçek 8051 de böyledir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/**
 * İşlemcinin o anki durumu. Düz bir nesnedir; komutlar alanlarını yerinde değiştirir.
 * @typedef  {Object} Cpu
 * @property {number} pc                 16 bit program sayacı.
 * @property {Uint8Array} ram            256 byte dahili RAM (00h–7Fh kullanılır).
 * @property {Object<number, number>} sfr SFR alanı: adres (80h–FFh) > değer; hiç yazılmamış SFR `undefined`.
 * @property {Uint8Array} code           64 KB program belleği (flash).
 * @property {Array<{t: ("ram"|"sfr"|"pin"|"latch"), a: number, v: number}>} log  Bu komutta yapılan yazmalar ve port okumaları
 *                                       (`pin`: pinler okundu, `latch`: oku-değiştir-yaz için latch okundu).
 * @property {number[]} reads            Bu komutta okunan RAM adresleri.
 * @property {number} spBase             Stack'in başladığı adres (program SP'ye yazınca güncellenir).
 * @property {number} port               Veri akışı diyagramında gösterilecek port (son yazılan port).
 * @property {boolean} [cond]            Koşullu atlamada koşulun sonucu.
 * @property {boolean} internalSp        PUSH/POP sırasında `true`: SP yazması `spBase`'i değiştirmesin diye.
 * @property {boolean} [pswChanged]      Bu komutta PSW değiştiyse `true`.
 * @property {Object<number, number>} ext Pinlere dışarıdan verilen seviye: port adresi > 8 bit (kullanıcı girişi).
 * @property {boolean} rmw               Yürütülen komut oku-değiştir-yaz mı (portta latch okunur).
 * @property {number} cyc                Reset'ten beri geçen makine çevrimi.
 * @property {number} timeUs             Reset'ten beri geçen simülasyon zamanı (µs); her komutta o anki saat ayarıyla eklenir.
 * @property {number[]} isr              Çalışan kesme alt programlarının öncelik seviyeleri (interrupts.js).
 * @property {boolean} irqBlock          Önceki komut RETI ya da IE/IP yazması: bir komut daha çalışmadan kesme kabul edilmez.
 * @property {?number} p3Prev            P3 pinlerinin son örneği (INTx, T0/T1 kenar algılama; timers.js).
 * @property {?number} p1Prev            P1 pinlerinin son örneği (T2, T2EX; timers.js).
 * @property {{busy: boolean, leftUs: number, ch: number, startUs: number}} adc  Süren ADC dönüşümü (adc.js).
 * @property {{v: number[]}} dac         DAC0/DAC1 çıkış gerilimleri (dac.js).
 * @property {{startUs: number}} pwm     PWM sayacının sıfırlandığı an (pwm.js).
 * @property {Object[]} events           Bu komutta oluşan ADC/DAC olayları (grafikler için; runner toplar).
 */

/**
 * Reset (güç verme) sonrası işlemci durumunu oluşturur.
 * SP = 07h, portlar FFh, diğer temel SFR'ler 00h; RAM içeriği belirsizdir.
 * @param {Uint8Array} code - Derlenmiş program belleği.
 * @returns {Cpu} Yeni işlemci durumu.
 */
const createCpu = code => ({ pc: 0, ram: new Uint8Array(256), sfr: resetSfrs(), code, log: [], reads: [], spBase: 7, port: 0x90, internalSp: false,
  ext: { 0x80: 0xFF, 0x90: 0xFF, 0xA0: 0xFF, 0xB0: 0xFF }, rmw: false, cyc: 0, timeUs: 0, isr: [], irqBlock: false, p3Prev: null, p1Prev: null,
  adc: { busy: false, leftUs: 0, ch: 0, startUs: 0 }, dac: { v: [0, 0] }, pwm: { startUs: 0 }, events: [] });

/**
 * SFR'lerin reset değerleri. ADuC841'e özgü olanlar veri sayfasındaki "Power-On Default" değerleridir
 * (ADCCON1 40h, DACCON 04h, IEIP2 A0h; CFG841 kristale göre, bkz. pwm.js → cfg841Default).
 * @returns {Object<number, number>}
 */
function resetSfrs() {
  const s = { 0x81: 7, 0x80: 0xFF, 0x90: 0xFF, 0xA0: 0xFF, 0xB0: 0xFF, 0xE0: 0, 0xF0: 0, 0xD0: 0, 0x82: 0, 0x83: 0,
    0x88: 0, 0x89: 0, 0x8A: 0, 0x8B: 0, 0x8C: 0, 0x8D: 0, 0xA8: 0, 0xB8: 0 };
  if (coreOf().aduc) Object.assign(s, { 0xC8: 0, 0xCA: 0, 0xCB: 0, 0xCC: 0, 0xCD: 0, 0xA9: 0xA0, 0xAF: cfg841Default(CLOCK.mhz),
    0xEF: 0x40, 0xD8: 0, 0xF5: 0, 0xD9: 0, 0xDA: 0, 0xFD: 0x04, 0xF9: 0, 0xFA: 0, 0xFB: 0, 0xFC: 0, 0xAE: 0, 0xB1: 0, 0xB2: 0, 0xB3: 0, 0xB4: 0 });
  return s;
}

/**
 * İşlemci durumunun bağımsız bir kopyası (runner her adımda saklar; "geçmişe dönüp yeniden çalıştırma" için).
 * @param {Cpu} c
 * @returns {Cpu}
 */
function cloneCpu(c) {
  return { ...c, ram: c.ram.slice(), sfr: { ...c.sfr }, ext: { ...c.ext }, isr: c.isr.slice(), adc: { ...c.adc }, dac: { v: c.dac.v.slice() },
    pwm: { ...c.pwm }, log: [], reads: [], events: [] };
}

/**
 * Bir portun pinlerindeki seviye: latch AND dış giriş.
 * ADuC841'de P1 çıkış sürücüsü olmayan bir giriş portudur (pin = dış giriş); PWM çıkışları ilgili pinleri sürer.
 * @param {Cpu} c
 * @param {number} a - Port adresi (80h, 90h, A0h, B0h).
 * @returns {number}
 */
const pinLevel = (c, a) => {
  if (a === 0x90 && coreOf().aduc) return c.ext[a];   // ADuC841: P1 yalnızca giriştir (analog / dijital)
  const v = c.sfr[a] & c.ext[a], o = pwmPinOverride(c, a);
  return o ? (v & ~o.mask) | o.val : v;
};

// === Register ve bellek erişimi ===

/**
 * Akümülatörün (A, SFR E0h) değeri.
 * @param {Cpu} c
 * @returns {number}
 */
const A = c => c.sfr[0xE0];

/**
 * Akümülatöre yazar (yazma `log`'a kaydedilir).
 * @param {Cpu} c
 * @param {number} v - Yeni değer (8 bite kırpılır).
 * @returns {void}
 */
const setA = (c, v) => wr(c, 0xE0, v);

/**
 * Aktif register bankının RAM'deki başlangıç adresi (PSW.RS1:RS0 > 00h, 08h, 10h ya da 18h).
 * @param {Cpu} c
 * @returns {number}
 */
const bankBase = c => ((c.sfr[0xD0] >> 3) & 3) * 8;

/**
 * Rn register'ının RAM adresi (aktif banka göre).
 * @param {Cpu} c
 * @param {number} n - Register numarası (0–7).
 * @returns {number}
 */
const rAddr = (c, n) => bankBase(c) + n;

/**
 * Doğrudan (direct) adresten okur: 80h altı RAM, üstü SFR.
 * RAM okumaları `reads`'e kaydedilir; yazılmamış SFR 0 okunur.
 * @param {Cpu} c
 * Port okunurken {@link Cpu}.rmw ise latch, değilse pinler (latch AND dış giriş) okunur ve kaydedilir.
 * @param {number} a - Adres (00h–FFh).
 * @returns {number}
 */
const rd = (c, a) => {
  if (a < 0x80) { c.reads.push(a); return c.ram[a]; }
  if (PORTS[a] === undefined) return c.sfr[a] ?? 0;
  // Port: oku-değiştir-yaz komutu latch'i, diğerleri pinleri okur
  if (c.rmw) { c.log.push({ t: "latch", a, v: c.sfr[a] }); return c.sfr[a]; }
  const v = pinLevel(c, a);
  c.log.push({ t: "pin", a, v, latch: c.sfr[a], ext: c.ext[a] });
  return v;
};

/**
 * Doğrudan (direct) adrese yazar ve yazmayı `log`'a kaydeder.
 * Program SP'ye yazarsa (PUSH/POP dışında) stack başlangıcı `spBase` güncellenir.
 * @param {Cpu} c
 * @param {number} a - Adres (00h–FFh).
 * @param {number} v - Değer (8 bite kırpılır).
 * @returns {void}
 */
const wr = (c, a, v) => { v &= 255; if (a < 0x80) { c.ram[a] = v; c.log.push({ t: "ram", a, v }); } else { const old = c.sfr[a]; c.sfr[a] = v; c.log.push({ t: "sfr", a, v, old }); if (a === 0x81 && !c.internalSp) c.spBase = v; } };

/**
 * Dolaylı (@Ri) okuma: Ri'nin gösterdiği RAM adresindeki değer.
 * @param {Cpu} c
 * @param {number} i - 0 (R0) ya da 1 (R1).
 * @returns {number}
 */
const rdInd = (c, i) => { const a = c.ram[rAddr(c, i)]; c.reads.push(a); return c.ram[a]; };

/**
 * Dolaylı (@Ri) yazma: Ri'nin gösterdiği RAM adresine yazar.
 * @param {Cpu} c
 * @param {number} i - 0 (R0) ya da 1 (R1).
 * @param {number} v - Değer (8 bite kırpılır).
 * @returns {void}
 */
const wrInd = (c, i, v) => { const a = c.ram[rAddr(c, i)]; c.ram[a] = v & 255; c.log.push({ t: "ram", a, v: v & 255 }); };

/**
 * Bit adresini byte adresi ve bit numarasına çevirir.
 * 00h–7Fh arası bitler RAM'in 20h–2Fh bölgesinde, 80h ve üstü SFR'lerdedir.
 * @param {number} b - Bit adresi.
 * @returns {number[]} `[byteAdresi, bitNumarası]`.
 * @example bitLoc(0xD7)  // [0xD0, 7] > PSW.7 (CY)
 */
const bitLoc = b => b < 0x80 ? [0x20 + (b >> 3), b & 7] : [b & 0xF8, b & 7];

/**
 * Tek bir biti okur.
 * @param {Cpu} c
 * @param {number} b - Bit adresi.
 * @returns {number} 0 ya da 1.
 */
const rdBit = (c, b) => { const [a, n] = bitLoc(b); return (rd(c, a) >> n) & 1; };

/**
 * Tek bir biti yazar (byte'ın diğer bitleri korunur).
 * @param {Cpu} c
 * @param {number} b - Bit adresi.
 * @param {number|boolean} v - Yeni değer.
 * @returns {void}
 */
const wrBit = (c, b, v) => { const [a, n] = bitLoc(b); const cur = a < 0x80 ? c.ram[a] : (c.sfr[a] ?? 0); wr(c, a, v ? cur | (1 << n) : cur & ~(1 << n)); };

// === Bayraklar (PSW) ===

/**
 * Elde bayrağı (CY = PSW.7).
 * @param {Cpu} c
 * @returns {number} 0 ya da 1.
 */
const CY = c => (c.sfr[0xD0] >> 7) & 1;

/**
 * PSW'nin bir bitini ayarlar. `log`'a kaydedilmez; bunun yerine `pswChanged` işaretlenir.
 * @param {Cpu} c
 * @param {number} bit - Bit numarası (7 = CY, 6 = AC, 2 = OV …).
 * @param {number|boolean} v - Yeni değer.
 * @returns {void}
 */
const setPsw = (c, bit, v) => { const p = c.sfr[0xD0]; c.sfr[0xD0] = v ? p | (1 << bit) : p & ~(1 << bit); c.pswChanged = true; };

/**
 * Elde bayrağını (CY) ayarlar.
 * @param {Cpu} c
 * @param {number|boolean} v
 * @returns {void}
 */
const setCY = (c, v) => setPsw(c, 7, v);

// === Stack ===

/**
 * Stack'e bir byte atar: önce SP bir artar, sonra değer RAM[SP]'ye yazılır.
 * @param {Cpu} c
 * @param {number} v - Değer (8 bite kırpılır).
 * @returns {void}
 */
const push = (c, v) => { c.internalSp = true; const s = (c.sfr[0x81] + 1) & 255; wr(c, 0x81, s); c.ram[s] = v & 255; c.log.push({ t: "ram", a: s, v: v & 255 }); c.internalSp = false; };

/**
 * Stack'ten bir byte alır: önce RAM[SP] okunur, sonra SP bir azalır.
 * @param {Cpu} c
 * @returns {number} Okunan değer.
 */
const pop = c => { c.internalSp = true; const s = c.sfr[0x81]; c.reads.push(s); const v = c.ram[s]; wr(c, 0x81, (s - 1) & 255); c.internalSp = false; return v; };

// === Aritmetik ve atlama ===

/**
 * A ← A + v + cy. CY, AC ve OV bayraklarını ayarlar (ADD ve ADDC).
 * @param {Cpu} c
 * @param {number} v - Eklenen değer.
 * @param {number} cy - Ek elde (ADD için 0, ADDC için CY).
 * @returns {void}
 */
const add = (c, v, cy) => { const a = A(c), r = a + v + cy; setCY(c, r > 255); setPsw(c, 6, ((a & 15) + (v & 15) + cy) > 15); setPsw(c, 2, ((a ^ r) & (v ^ r) & 0x80) !== 0); setA(c, r); };

/**
 * A ← A − v − CY. CY (borç), AC ve OV bayraklarını ayarlar (SUBB).
 * @param {Cpu} c
 * @param {number} v - Çıkarılan değer.
 * @returns {void}
 */
const subb = (c, v) => { const a = A(c), cy = CY(c), r = a - v - cy; setCY(c, r < 0); setPsw(c, 6, ((a & 15) - (v & 15) - cy) < 0); setPsw(c, 2, ((a ^ v) & (a ^ r) & 0x80) !== 0); setA(c, r); };

/**
 * Program sayacını hedef adrese ayarlar.
 * @param {Cpu} c
 * @param {number} t - Hedef adres.
 * @returns {void}
 */
const jmp = (c, t) => { c.pc = t; };

/**
 * CJNE: x ≠ y ise hedefe atlar; x < y ise CY = 1. Koşulun sonucu `c.cond`'a yazılır.
 * @param {Cpu} c
 * @param {number} x - Birinci değer.
 * @param {number} y - İkinci değer.
 * @param {number} t - Atlama hedefi.
 * @returns {void}
 */
const cjne = (c, x, y, t) => { setCY(c, x < y); if (x !== y) jmp(c, t); c.cond = x !== y; };
