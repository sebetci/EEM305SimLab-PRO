/**
 * @file        src/js/emulator/clock.js
 * @summary     Çekirdek ve saat modeli: bir komutun gerçekte ne kadar sürdüğü.
 * @description Kodun çalışma süresini üç şey belirler:
 *                1. Komutun makine çevrimi (machine cycle, ekranda "cycle") sayısı — instructionTable.js.
 *                2. Bir cycle'ın kaç saat periyodu sürdüğü — çekirdeğe bağlıdır:
 *                     - Klasik 8051 (Intel MCS-51): 1 cycle = 12 saat periyodu.
 *                     - ADuC841: tek çevrimli (single-cycle) 8052 çekirdeği, 1 cycle = 1 saat periyodu
 *                       (ADuC841/842/843 veri sayfası, Table 5 notu: "One cycle is one clock").
 *                3. Kristal frekansı f: 1 saat periyodu = 1 / f. ADuC841 çekirdeği doğrudan kristalden çalışır
 *                   (5 V'ta en fazla 20 MHz).
 *
 *                  Komut süresi = cycle × (saat periyodu / cycle) / f
 *
 *              Aynı komutun cycle sayısı da çekirdeğe göre değişir (ör. LJMP: 8051'de 2, ADuC841'de 4 cycle).
 *              Timer'lar her cycle'da bir artar. ADC, DAC, PWM ve Timer 2 yalnızca ADuC841'de vardır.
 *              Bu dosya ekrana dokunmaz; ayar ekrandan {@link setClock} ile değiştirilir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/**
 * Desteklenen çekirdekler.
 * @type {Object<string, {name: string, clocksPerCycle: number, maxMHz: number, irqCycles: number, aduc: boolean}>}
 *  - irqCycles: kesme yanıtının (donanımın yaptığı LCALL) süresi; ADuC841'de 3 cycle (Table 5, not 3)
 *  - aduc: ADuC841'e özgü birimler (ADC, DAC, PWM, Timer 2) var mı
 */
const CORES = {
  aduc841: { name: "ADuC841", clocksPerCycle: 1, maxMHz: 20, irqCycles: 3, aduc: true },
  i8051: { name: "8051", clocksPerCycle: 12, maxMHz: 24, irqCycles: 2, aduc: false }
};

/** Hazır kristal değerleri (MHz). 11,0592 MHz ADuC841 değerlendirme kartındaki değerdir. @type {number[]} */
const XTAL_PRESETS = [1, 4, 8, 11.0592, 12, 16, 20];

/**
 * Geçerli saat ayarı (ekran settings.core / settings.xtal ile eşitler).
 * @type {{core: string, mhz: number}}
 */
const CLOCK = { core: "aduc841", mhz: 11.0592 };

/**
 * Saat ayarını değiştirir.
 * @param {string} core - "aduc841" | "i8051"
 * @param {number} mhz - Kristal frekansı.
 * @returns {void}
 */
function setClock(core, mhz) { if (CORES[core]) CLOCK.core = core; if (mhz > 0) CLOCK.mhz = mhz; }

/** Geçerli çekirdek. @returns {Object} */
const coreOf = () => CORES[CLOCK.core];

/** Saat periyodu (µs). @returns {number} */
const clockUs = () => 1 / CLOCK.mhz;

/** Bir cycle'ın süresi (µs). @returns {number} */
const cycleUs = () => coreOf().clocksPerCycle / CLOCK.mhz;

/**
 * Bir komut biçiminin geçerli çekirdekteki cycle sayısı.
 * @param {Object} form - instructionTable.js kaydı.
 * @returns {number}
 */
const cyclesOf = form => form.cyc[CLOCK.core];
