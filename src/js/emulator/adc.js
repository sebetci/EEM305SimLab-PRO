/**
 * @file        src/js/emulator/adc.js
 * @summary     ADuC841'in 12 bit ADC'si (ardışık yaklaşımlı, 8 kanal).
 * @description Veri sayfasına göre (ADuC841/842/843, "ADC Circuit Information", Table 8–10):
 *                - ADCCON1 (EFh, reset 40h): MD1 (7, 1 = ADC açık) · EXT_REF (6) · CK1:CK0 (5:4) saat bölücü
 *                  (00 → 32, 01 → 4, 10 → 8, 11 → 2) · AQ1:AQ0 (3:2) örnekleme süresi 1–4 ADC saati ·
 *                  T2C (1, Timer 2 taşması dönüşümü başlatır) · EXC (0, P3.5/CONVST; modellenmez)
 *                - ADCCON2 (D8h, bit adreslenebilir): ADCI (7) bitti bayrağı · DMA (6; modellenmez) ·
 *                  CCONV (5) sürekli dönüşüm · SCONV (4) tek dönüşüm · CS3–CS0 (3:0) kanal
 *                - ADCCON3 (F5h): BUSY (7) dönüşüm sürüyor
 *                - Sonuç: ADCDATAH (DAh) üst 4 biti kanal numarası, alt 4 biti sonucun üst 4 biti; ADCDATAL (D9h)
 *                  sonucun alt 8 biti.
 *              Dönüşüm süresi = 15 ADC saati + 1 senkronizasyon + örnekleme (1–4) ADC saati; ADC saati = f_kristal /
 *              bölücü. Kod = giriş / (VREF / 4096), 0…4095 (1 LSB = 2,5 V / 4096 = 0,61 mV). VREF = 2,5 V.
 *              Kanallar 0–7: ADC0–ADC7 (P1.0–P1.7). 9/10: DAC0/DAC1 çıkışı, 11: AGND, 12: VREF; diğerleri (8: sıcaklık
 *              algılayıcısı) bu simülasyonda 0 V kabul edilir.
 *              Giriş gerilimi, dönüşüm başladığı anda kullanıcının yazdığı işaret modelinden alınır (signal.js).
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/** ADC referans gerilimi (dahili band-gap, V). @type {number} */
const ADC_VREF = 2.5;

/** CK1:CK0 → ADC saat bölücüsü. @type {number[]} */
const ADC_DIV = [32, 4, 8, 2];

/**
 * ADC ayarı.
 * @param {Cpu} c
 * @returns {{on: number, div: number, aq: number, t2c: number, ch: number, sconv: number, cconv: number}}
 */
function adcConfig(c) {
  const a1 = c.sfr[0xEF], a2 = c.sfr[0xD8];
  return { on: a1 >> 7 & 1, div: ADC_DIV[a1 >> 4 & 3], aq: (a1 >> 2 & 3) + 1, t2c: a1 >> 1 & 1, ch: a2 & 0xF, sconv: a2 >> 4 & 1, cconv: a2 >> 5 & 1 };
}

/** Bir dönüşümün süresi (ADC saati sayısı). @param {Cpu} c @returns {number} */
const adcClocks = c => 16 + adcConfig(c).aq;

/** Bir dönüşümün süresi (µs). @param {Cpu} c @returns {number} */
const adcConvUs = c => adcClocks(c) * adcConfig(c).div / CLOCK.mhz;

/**
 * Dönüşümü başlatır.
 * @param {Cpu} c
 * @param {Bilingual} why
 * @returns {void}
 */
function adcStart(c, why) {
  const g = adcConfig(c);
  c.adc = { busy: true, leftUs: adcConvUs(c), ch: g.ch, startUs: c.timeUs };
  c.sfr[0xF5] |= 0x80;
  c.log.push({ t: "note", m: T2("ADC: " + why.en + " — channel " + g.ch + ", " + adcClocks(c) + " ADC clocks × " + g.div + " = " + (adcConvUs(c)).toFixed(3) + " µs, BUSY ← 1",
                                "ADC: " + why.tr + " — kanal " + g.ch + ", " + adcClocks(c) + " ADC saati × " + g.div + " = " + (adcConvUs(c)).toFixed(3).replace(".", ",") + " µs, BUSY ← 1") });
}

/** Timer 2 taşması (ADCCON1.T2C = 1) dönüşüm başlatır. @param {Cpu} c @returns {void} */
function adcStartFromTimer2(c) { if (adcConfig(c).on && !c.adc.busy) adcStart(c, T2("started by Timer 2 overflow", "Timer 2 taşması başlattı")); }

/**
 * Komuttan sonra SCONV / CCONV kontrolü: yeni bir dönüşüm başlatılacak mı?
 * @param {Cpu} c
 * @returns {void}
 */
function adcCheckStart(c) {
  const g = adcConfig(c);
  if (c.adc.busy || !(g.sconv || g.cconv)) return;
  if (!g.on) {
    c.sfr[0xD8] &= ~0x10;
    c.log.push({ t: "note", m: T2("ADC is powered down (ADCCON1.MD1 = 0): conversion ignored", "ADC kapalı (ADCCON1.MD1 = 0): dönüşüm yapılmadı") });
    return;
  }
  adcStart(c, g.cconv ? T2("continuous conversion (CCONV)", "sürekli dönüşüm (CCONV)") : T2("single conversion (SCONV)", "tek dönüşüm (SCONV)"));
}

/**
 * Bir kanalın o andaki gerilimi.
 * @param {Cpu} c
 * @param {number} ch
 * @param {number} tUs - Zaman (µs).
 * @param {function(number, number): number} signal - (kanal, saniye) → volt.
 * @returns {number}
 */
function adcInput(c, ch, tUs, signal) {
  if (ch <= 7) return signal ? signal(ch, tUs / 1e6) : 0;
  if (ch === 9 || ch === 10) return c.dac.v[ch - 9];
  if (ch === 12) return ADC_VREF;
  return 0;
}

/**
 * Süren dönüşümü ilerletir; bittiyse sonucu yazar ve ADCI'yi kurar.
 * @param {Cpu} c
 * @param {number} us - Geçen süre (µs).
 * @param {function(number, number): number} signal
 * @returns {void}
 */
function adcTick(c, us, signal) {
  if (!c.adc.busy) return;
  c.adc.leftUs -= us;
  if (c.adc.leftUs > 1e-9) return;
  const { ch, startUs } = c.adc, raw = adcInput(c, ch, startUs, signal), v = Math.min(ADC_VREF, Math.max(0, raw));
  const code = Math.min(4095, Math.floor(v / ADC_VREF * 4096 + 0.5));
  c.sfr[0xDA] = (ch << 4) | (code >> 8); c.sfr[0xD9] = code & 0xFF;
  c.sfr[0xD8] = (c.sfr[0xD8] | 0x80) & ~0x10;   // ADCI ← 1, SCONV ← 0
  c.sfr[0xF5] &= ~0x80;                          // BUSY ← 0
  c.adc.busy = false;
  c.events.push({ k: "adc", t: startUs, ch, v: raw, code });
  const vs = raw.toFixed(3);
  c.log.push({ t: "note", m: T2("ADC done: channel " + ch + " = " + vs + " V" + (raw !== v ? " (clipped to 0…2.5 V)" : "") + " → code " + code + " (" + h2(code >> 8) + h2(code & 255) + "h): ADCDATAH ← " + h2(c.sfr[0xDA]) + "h, ADCDATAL ← " + h2(c.sfr[0xD9]) + "h, ADCI ← 1",
                                "ADC bitti: kanal " + ch + " = " + vs.replace(".", ",") + " V" + (raw !== v ? " (0…2,5 V'a kırpıldı)" : "") + " → kod " + code + " (" + h2(code >> 8) + h2(code & 255) + "h): ADCDATAH ← " + h2(c.sfr[0xDA]) + "h, ADCDATAL ← " + h2(c.sfr[0xD9]) + "h, ADCI ← 1") });
  if (adcConfig(c).cconv && adcConfig(c).on) { const over = -c.adc.leftUs; adcStart(c, T2("continuous conversion (CCONV)", "sürekli dönüşüm (CCONV)")); c.adc.leftUs -= over; }
}
