/**
 * @file        src/js/emulator/pwm.js
 * @summary     ADuC841'in çift çıkışlı 16 bit PWM birimi.
 * @description Veri sayfasına göre (Table 18 ve "PWM Modes of Operation"):
 *                - PWMCON (AEh): SNGL (7, PWM0 çıkışını kapatır) · MD2–MD0 (6:4) mod · CDIV1:CDIV0 (3:2) bölücü 1/4/16/64 ·
 *                  CSEL1:CSEL0 (1:0) saat: 00 f/DF/15 · 01 f/DF · 10 harici P3.4/T0 (modellenmez) · 11 f
 *                  (DF: CFG841.EPM2–EPM0 bölme katsayısı 32…1024; açılışta kristale göre f/DF ≈ 32 kHz olacak şekilde
 *                  ayarlanır, ör. 11,0592 MHz → CFG841 = 10h, DF = 512).
 *                - PWMCON'a yazmak PWM sayacını sıfırlar.
 *                - Çıkış pinleri CFG841.PWPO (6) ile seçilir: 0 → PWM0 = P2.6, PWM1 = P2.7; 1 → PWM0 = P3.4, PWM1 = P3.3.
 *                  PWM çıkışı porta yazılan değerin yerine geçer.
 *
 *              | Mod | Açıklama                    | Periyot (sayım)   | PWM0 (P2.6) yüksek     | PWM1 (P2.7) yüksek        |
 *              |-----|-----------------------------|-------------------|------------------------|---------------------------|
 *              | 0   | kapalı                      | —                 | —                      | —                         |
 *              | 1   | tek, değişken çözünürlük    | PWM1H:PWM1L       | —                      | sayaç < PWM0H:PWM0L       |
 *              | 2   | ikiz 8 bit                  | PWM1L + 1         | sayaç < PWM0L          | PWM1H ≤ sayaç < PWM0H     |
 *              | 3   | ikiz 16 bit                 | 65536             | sayaç < PWM0H:PWM0L    | sayaç < PWM1H:PWM1L       |
 *              | 4   | çift NRZ 16 bit Σ-Δ DAC     | 65536 (ortalama)  | oran PWM0 / 65536      | oran PWM1 / 65536         |
 *              | 5   | çift 8 bit                  | PWM1L+1 / PWM1H+1 | sayaç < PWM0L          | sayaç < PWM0H             |
 *              | 6   | çift RZ 16 bit Σ-Δ DAC      | 65536 (ortalama)  | oran PWM0 / 65536 / 2  | oran PWM1 / 65536 / 2     |
 *              Σ-Δ modlarında çıkış her PWM saatinde güncellenir; burada birinci derece Σ-Δ bit dizisi olarak çizilir.
 *              PWM register değişiklikleri bu simülasyonda hemen etkili olur (gerçek parçada periyot sonunda).
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/** CFG841.EPM2–EPM0 → bölme katsayısı. @type {number[]} */
const EPM_DIV = [32, 64, 128, 256, 512, 1024];

/**
 * Kristale göre CFG841'in açılış değeri: f/DF ≥ 16 384 Hz (32 kHz − %50) olan en büyük DF.
 * @param {number} mhz
 * @returns {number}
 */
function cfg841Default(mhz) {
  let k = 0;
  EPM_DIV.forEach((d, i) => { if (mhz * 1e6 / d >= 16384) k = i; });
  return k << 2;
}

/**
 * PWM ayarı.
 * @param {Cpu} c
 * @returns {{sngl: number, mode: number, cdiv: number, csel: number, df: number, hz: number, pins: string[]}}
 *  - hz: PWM sayacının artma hızı (Hz); 0 ise saat yok (harici saat ya da mod 0)
 */
function pwmConfig(c) {
  const p = c.sfr[0xAE], f = CLOCK.mhz * 1e6, df = EPM_DIV[(c.sfr[0xAF] >> 2) & 7] || 1024, csel = p & 3, cdiv = [1, 4, 16, 64][p >> 2 & 3];
  const clk = csel === 0 ? f / df / 15 : csel === 1 ? f / df : csel === 3 ? f : 0;
  const alt = c.sfr[0xAF] >> 6 & 1;
  return { sngl: p >> 7 & 1, mode: p >> 4 & 7, cdiv, csel, df, hz: clk / cdiv, pins: alt ? ["P3.4", "P3.3"] : ["P2.6", "P2.7"] };
}

/**
 * İki PWM kanalının tanımı.
 * @param {Cpu} c
 * @returns {Array<?{period: number, from: number, to: number, sd: ?number}>} Kanal kapalıysa null.
 *  - period: periyot (sayım) · from…to: çıkışın 1 olduğu sayaç aralığı · sd: Σ-Δ modunda yüksek kalma oranı
 */
function pwmChannels(c) {
  const g = pwmConfig(c), s = c.sfr, w = (h, l) => (s[h] << 8) | s[l];
  const P0 = w(0xB2, 0xB1), P1 = w(0xB4, 0xB3);
  let ch = [null, null];
  if (g.mode === 1) ch = [null, { period: P1 || 65536, from: 0, to: P0 }];
  else if (g.mode === 2) ch = [{ period: s[0xB3] + 1, from: 0, to: s[0xB1] }, { period: s[0xB3] + 1, from: s[0xB4], to: s[0xB2] }];
  else if (g.mode === 3) ch = [{ period: 65536, from: 0, to: P0 }, { period: 65536, from: 0, to: P1 }];
  else if (g.mode === 4) ch = [{ period: 65536, sd: P0 / 65536 }, { period: 65536, sd: P1 / 65536 }];
  else if (g.mode === 5) ch = [{ period: s[0xB3] + 1, from: 0, to: s[0xB1] }, { period: s[0xB4] + 1, from: 0, to: s[0xB2] }];
  else if (g.mode === 6) ch = [{ period: 65536, sd: P0 / 65536 / 2 }, { period: 65536, sd: P1 / 65536 / 2 }];
  if (g.sngl) ch[0] = null;
  if (!g.hz) ch = [null, null];
  return ch;
}

/**
 * Bir PWM kanalının belirli bir andaki çıkışı.
 * @param {Cpu} c
 * @param {number} k - 0 ya da 1.
 * @param {number} tUs - Zaman (µs).
 * @returns {?number} 0 / 1; kanal kapalıysa null.
 */
function pwmLevel(c, k, tUs) {
  const ch = pwmChannels(c)[k];
  if (!ch) return null;
  const n = Math.floor(Math.max(0, tUs - c.pwm.startUs) * 1e-6 * pwmConfig(c).hz);
  if (ch.sd !== undefined) return Math.floor((n + 1) * ch.sd) - Math.floor(n * ch.sd) > 0 ? 1 : 0;   // birinci derece Σ-Δ
  const cnt = n % ch.period;
  return cnt >= ch.from && cnt < ch.to ? 1 : 0;
}

/**
 * PWM'in sürdüğü port pinleri (pinLevel bunu kullanır).
 * @param {Cpu} c
 * @param {number} a - Port adresi.
 * @returns {?{mask: number, val: number}}
 */
function pwmPinOverride(c, a) {
  if (!coreOf().aduc || !(c.sfr[0xAE] >> 4 & 7)) return null;
  const g = pwmConfig(c), port = g.pins[0].startsWith("P2") ? 0xA0 : 0xB0;
  if (a !== port) return null;
  let mask = 0, val = 0;
  g.pins.forEach((p, k) => {
    const lv = pwmLevel(c, k, c.timeUs);
    if (lv === null) return;
    const b = +p.slice(3);
    mask |= 1 << b; if (lv) val |= 1 << b;
  });
  return mask ? { mask, val } : null;
}
