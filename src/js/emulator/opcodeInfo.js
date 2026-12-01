/**
 * @file        src/js/emulator/opcodeInfo.js
 * @summary     Simülasyon ekranındaki "Opcode Açılımı" panelinin içeriğini üretir.
 * @description Derlenmiş bir satırın her byte'ının ne anlama geldiğini (opcode, anlık veri, adres,
 *              ofset…) ve atlama komutlarında hedef adres hesabını iki dilde yazar.
 *              Dışarıya `A51.opcodeInfo` olarak açılır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Operand rolü > o byte'ın açıklamasını üreten fonksiyon.
 * Roller `instructionTable.js`'teki biçimlerden gelir (`#imm`, `dir`, `bit`, `rel`).
 * @type {Object<string, function(number): Bilingual>}
 */
const ROLE_MEAN = {
  "#imm": (v) => T2("Immediate data = " + h2(v) + "h", "Anlık veri = " + h2(v) + "h"),
  dir: (v) => T2("Direct address = " + h2(v) + "h" + (SFR_NAME[v] ? " (" + SFR_NAME[v] + ")" : ""), "Doğrudan adres = " + h2(v) + "h" + (SFR_NAME[v] ? " (" + SFR_NAME[v] + ")" : "")),
  bit: (v) => T2("Bit address = " + h2(v) + "h", "Bit adresi = " + h2(v) + "h"),
  // İşaretli 8 bit: (v << 24) >> 24 işlemi 80h–FFh'yi negatif sayıya çevirir
  rel: (v) => T2("Relative offset = " + h2(v) + "h (" + ((v << 24) >> 24) + ")", "Bağıl ofset = " + h2(v) + "h (" + ((v << 24) >> 24) + ")")
};

/**
 * Bir program satırının byte byte açılımını üretir.
 * @param {AsmItem} it - Assembler'ın ürettiği satır (bkz. assembler.js).
 * @returns {{bytes: Array<{addr: string, hex: string, mean: Bilingual}>, formula: Bilingual}}
 *          `bytes`: her byte için adres, değer ve anlamı · `formula`: satırın özeti ve hedef adres hesabı.
 */
function opcodeInfo(it) {
  const f = it.form, b = it.bytes, out = [];
  // 1. byte her zaman opcode'dur; biçim adı kılavuzdaki gösterime çevrilir (#imm > #data, dir > direct)
  out.push(T2("Opcode: " + f.spec.replace("#imm16", "#data16").replace("#imm", "#data").replace("dir", "direct"), "Opcode: " + f.spec.replace("#imm16", "#data16").replace("#imm", "#data").replace("dir", "direct")));
  let k = 1;   // sıradaki operand byte'ının indeksi
  f.ops.forEach(role => {
    if (role === "#imm") out.push(ROLE_MEAN["#imm"](b[k++]));
    // 16 bit değerler iki byte'tır: önce yüksek, sonra düşük byte
    else if (role === "#imm16" || role === "a16") { const w = role === "a16" ? T2("Target address", "Hedef adresin") : T2("16-bit data", "16 bit verinin"); out.push(T2(w.en + " high byte = " + h2(b[k]) + "h", w.tr + " yüksek byte'ı = " + h2(b[k]) + "h")); out.push(T2(w.en + " low byte = " + h2(b[k + 1]) + "h > " + h2(b[k]) + h2(b[k + 1]) + "h", w.tr + " düşük byte'ı = " + h2(b[k + 1]) + "h > " + h2(b[k]) + h2(b[k + 1]) + "h")); k += 2; }
    else if (role === "dir" || role === "bit" || role === "rel") out.push(ROLE_MEAN[role](b[k++]));
    // ACALL/AJMP: 11 bitlik adresin üst 3 biti opcode byte'ının içindedir
    else if (role === "a11") { out[0] = T2("Bits 7–5 = a10 a9 a8 · bits 4–0 = " + f.mn + " opcode", "Bit 7–5 = a10 a9 a8 · bit 4–0 = " + f.mn + " opcode"); out.push(T2("a7…a0 = " + h2(b[k]) + "h > target " + h4(it.o.addr) + "h", "a7…a0 = " + h2(b[k]) + "h > hedef " + h4(it.o.addr) + "h")); k++; }
  });
  // MOV dir,dir: makine kodunda KAYNAK önce, HEDEF sonra gelir (yazılışın tersi)
  if (f.spec === "MOV dir,dir") { out[1] = T2("Source " + out[1].en, "Kaynak · " + out[1].tr); out[2] = T2("Destination " + out[2].en, "Hedef · " + out[2].tr); }
  let formula = T2(it.len + (it.len > 1 ? " bytes" : " byte") + " · " + it.asm, it.len + " byte · " + it.asm);
  if (it.o && it.o.rel !== undefined) formula = T2(formula.en + " · Target = " + h4(it.addr + it.len) + "h + (" + it.o.off + ") = " + h4(it.o.rel) + "h", formula.tr + " · Hedef = " + h4(it.addr + it.len) + "h + (" + it.o.off + ") = " + h4(it.o.rel) + "h");
  if (f.ops.includes("a11")) formula = T2(formula.en + " · Target = upper 5 bits of PC + 11 bits = " + h4(it.o.addr) + "h", formula.tr + " · Hedef = PC'nin üst 5 biti + 11 bit = " + h4(it.o.addr) + "h");
  if (f.ops.includes("a16")) formula = T2(formula.en + " · Target = " + h4(it.o.addr) + "h", formula.tr + " · Hedef = " + h4(it.o.addr) + "h");
  return { bytes: b.map((x, i) => ({ addr: h4(it.addr + i) + "h", hex: h2(x), mean: out[i] || T2("", "") })), formula };
}
