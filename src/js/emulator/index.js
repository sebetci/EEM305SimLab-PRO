/**
 * @file        src/js/emulator/index.js
 * @summary     8051 assembler ve emülatörünün dışarıya açılan tek yüzü: {@link A51} nesnesi.
 * @description Bütün `.js` dosyaları aynı sayfada çalıştığı için `emulator/` içindeki her fonksiyon
 *              teknik olarak her yerden çağrılabilir. Düzen bozulmasın diye kural şudur:
 *              `emulator/` DIŞINDAKİ dosyalar emülatörü YALNIZCA bu nesne üzerinden kullanır.
 *
 *              Emülatör içindeki dosyaların birbirine bağımlılığı (aşağıdan yukarıya):
 *
 *                  format, sfr > cpu > instructionTable > assembler
 *                                    ↘ registerSnapshot > runner
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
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
 * @example
 * const res = A51.assemble("MOV A,#05h\nSJMP $");
 * if (!res.errors.length) { const steps = A51.run(res, 1500); }
 */
const A51 = { assemble, run, opcodeInfo, MNEMONICS, h2, h4, DESC, SPECS: FORMS.map(f => f.spec) };
