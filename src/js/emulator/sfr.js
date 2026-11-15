/**
 * @file        src/js/emulator/sfr.js
 * @summary     8051'in özel fonksiyon register (SFR) adresleri, bit adresleri ve portları.
 * @description Assembler, kaynak kodda geçen `P1`, `ACC`, `EA` gibi adları bu tablolarla adrese
 *              çevirir. Register izleme ve açıklama metinleri de aynı tabloları kullanır.
 *              Adresler Intel MCS-51 kullanıcı kılavuzuna göredir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * SFR adı > doğrudan (direct) adres. Assembler'ın sembol tablosu ve register izleme kullanır.
 * @type {Object<string, number>}
 * @example SFR.P1  // 0x90
 */
const SFR = { ACC: 0xE0, B: 0xF0, PSW: 0xD0, SP: 0x81, DPL: 0x82, DPH: 0x83, P0: 0x80, P1: 0x90, P2: 0xA0, P3: 0xB0,
  IE: 0xA8, IP: 0xB8, TMOD: 0x89, TCON: 0x88, TH0: 0x8C, TL0: 0x8A, TH1: 0x8D, TL1: 0x8B, SCON: 0x98, SBUF: 0x99, PCON: 0x87 };

/**
 * Adres > SFR adı (ters tablo). Açıklama metinlerinde "90h (P1)" gibi gösterim için.
 * `ACC` bu tabloda `"A"` olarak yazılır.
 * @type {Object<number, string>}
 */
const SFR_NAME = {}; Object.keys(SFR).forEach(k => SFR_NAME[SFR[k]] = k === "ACC" ? "A" : k);

/**
 * Bit adı > bit adresi (`SETB EA`, `CLR TR0` gibi komutlar için).
 * @type {Object<string, number>}
 */
const BITS = { CY: 0xD7, AC: 0xD6, F0: 0xD5, RS1: 0xD4, RS0: 0xD3, OV: 0xD2, EA: 0xAF, ES: 0xAC, ET1: 0xAB, EX1: 0xAA, ET0: 0xA9, EX0: 0xA8,
  TF1: 0x8F, TR1: 0x8E, TF0: 0x8D, TR0: 0x8C, IE1: 0x8B, IT1: 0x8A, IE0: 0x89, IT0: 0x88, RI: 0x98, TI: 0x99 };

/**
 * Port adresi > port adı. Veri akışı diyagramındaki port kutusu için.
 * @type {Object<number, string>}
 */
const PORTS = { 0x80: "P0", 0x90: "P1", 0xA0: "P2", 0xB0: "P3" };
