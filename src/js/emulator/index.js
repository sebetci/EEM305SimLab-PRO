/**
 * @file        src/js/emulator/index.js
 * @summary     8051 assembler ve emülatörünün dışarıya açılan tek yüzü: {@link A51} nesnesi.
 * @description Bütün `.js` dosyaları aynı sayfada çalıştığı için `emulator/` içindeki her fonksiyon
 *              teknik olarak her yerden çağrılabilir. Düzen bozulmasın diye kural şudur:
 *              `emulator/` DIŞINDAKİ dosyalar emülatörü YALNIZCA bu nesne üzerinden kullanır.
 *
 *              Emülatör içindeki dosyaların birbirine bağımlılığı (aşağıdan yukarıya):
 *
 *                  format, sfr, clock > cpu > instructionTable > assembler
 *                                           ↘ timers, interrupts, signal, adc, dac, pwm > registerSnapshot > runner (motor)
 *                                           ↘ portUsage
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/**
 * 8051 assembler ve emülatörü.
 * @namespace
 * @property {function(string): AsmResult} assemble      Kaynak kodu derler (assembler.js).
 * @property {function(AsmResult, number): Step[]} run    Derlenmiş programı çalıştırıp adım listesi üretir (runner.js).
 * @property {function(AsmItem): Object} opcodeInfo       "Opcode Açılımı" paneli içeriği (opcodeInfo.js).
 * @property {string[]} MNEMONICS                         Desteklenen komut adları (instructionTable.js).
 * @property {function(number): string} h2                8 bit > 2 haneli hex (format.js).
 * @property {function(number): string} h4                16 bit > 4 haneli hex (format.js).
 * @property {Object<string, Bilingual>} DESC             Komut ailesi açıklamaları (descriptions.js).
 * @property {string[]} SPECS                             Desteklenen biçimler, ör. `"MOV A,#imm"`.
 * @property {function(Array<Object>): Object<number, PortUsage>} analyzePorts  Programın port pinlerini okuyup yazdığı (portUsage.js).
 * @property {function(PortUsage, number): string} pinRole  Pinin rolü: "out" | "in" | "io" | "free" (portUsage.js).
 * @property {function(PortUsage): boolean} portUsed      Program portu kullanıyor mu (portUsage.js).
 * @property {Object<number, string>} PORTS               Port adresi > adı (sfr.js).
 * @property {function(AsmResult, Object): Object} createEngine  Canlı çalışma motoru (runner.js).
 * @property {Object} CLOCK, CORES, XTAL_PRESETS           Çekirdek ve kristal ayarı (clock.js); setClock(core, mhz) ile değişir.
 * @property {function(): number} cycleUs, clockUs        1 cycle / 1 saat periyodunun süresi (µs).
 * @property {function(Object): number} cyclesOf          Bir biçimin geçerli çekirdekteki cycle sayısı.
 * @property {function(number): Bilingual} fmtUs         Süre metni.
 * Çevre birimlerini okuyan yardımcılar (ekran için): timerConfig, timerRuns, countsToOverflow, t2Runs, TIMER_MODES,
 * irqSources, irqState, pendingIrq, samplePins, adcConfig, adcConvUs, ADC_VREF, dacConfig, DAC_AVDD, pwmConfig,
 * pwmChannels, pwmLevel, pinLevel, compileSignal.
 * @property {function(number): string} b8                8 bit > "1010 0101" (format.js).
 * @example
 * const res = A51.assemble("MOV A,#05h\nSJMP $");
 * if (!res.errors.length) { const steps = A51.run(res, 1500); }
 */
const A51 = { assemble, run, opcodeInfo, MNEMONICS, h2, h4, b8, DESC, SPECS: FORMS.map(f => f.spec),
  analyzePorts, pinRole, portUsed, PORTS, createEngine, CLOCK, CORES, XTAL_PRESETS, setClock, coreOf, cycleUs, clockUs, cyclesOf, fmtUs,
  timerConfig, timerRuns, countsToOverflow, t2Runs, TIMER_MODES, irqSources, irqState, pendingIrq, samplePins, pinLevel,
  adcConfig, adcConvUs, adcClocks, ADC_VREF, dacConfig, DAC_AVDD, pwmConfig, pwmChannels, pwmLevel, compileSignal, FORMS };
