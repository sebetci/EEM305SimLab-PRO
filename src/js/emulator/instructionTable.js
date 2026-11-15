/**
 * @file        src/js/emulator/instructionTable.js
 * @summary     Emülatörün desteklediği bütün komut biçimleri ve her birinin işlemciye etkisi.
 * @description Her komut biçimi tek bir {@link def} satırıyla eklenir. Assembler bu tabloya bakarak
 *              kaynak koddaki satırı tanır ve byte'lara çevirir; runner aynı satırdaki işlemi
 *              çalıştırır. Code Lab'daki "Desteklenen Komutlar" listesi, editör renklendirmesi ve
 *              Komut Seti sayfasındaki "SİMÜLE" etiketi de bu tablodan otomatik üretilir.
 *
 *              Biçimdeki operand rolleri:
 *
 *              | Rol          | Anlamı                               | Byte |
 *              |--------------|--------------------------------------|------|
 *              | `A` `AB` `C` `DPTR` `@A+DPTR` | sabit register      | 0    |
 *              | `Rn`         | R0–R7 (numara opcode'a eklenir)      | 0    |
 *              | `@Ri`        | @R0 / @R1 (numara opcode'a eklenir)  | 0    |
 *              | `#imm`       | 8 bit sabit                          | 1    |
 *              | `#imm16`     | 16 bit sabit                         | 2    |
 *              | `dir`        | doğrudan adres (RAM ya da SFR)       | 1    |
 *              | `bit`        | bit adresi                           | 1    |
 *              | `rel`        | işaretli 8 bit bağıl ofset           | 1    |
 *              | `a11`        | 11 bit adres (ACALL/AJMP)            | 1    |
 *              | `a16`        | 16 bit adres (LCALL/LJMP)            | 2    |
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Assembler'ın çözdüğü operand değerleri. Yalnızca biçimde geçen roller doludur.
 * @typedef  {Object} Operands
 * @property {number} [imm]    `#imm` değeri.
 * @property {number} [imm16]  `#imm16` değeri.
 * @property {number} [dir]    Birinci `dir` adresi.
 * @property {number} [dir2]   İkinci `dir` adresi (yalnızca `MOV dir,dir`).
 * @property {number} [n]      `Rn` register numarası (0–7).
 * @property {number} [i]      `@Ri` register numarası (0–1).
 * @property {number} [bit]    Bit adresi.
 * @property {number} [rel]    Bağıl atlamanın HEDEF adresi (ofset değil).
 * @property {number} [off]    Bağıl ofset (−128…+127).
 * @property {number} [addr]   `a11` / `a16` hedef adresi.
 */

/**
 * Tek bir komut biçimi.
 * @typedef  {Object} InstructionForm
 * @property {string} spec        Biçim, ör. `"MOV A,#imm"`.
 * @property {number} op          Temel opcode (`Rn`/`@Ri` biçimlerinde register numarası buna eklenir).
 * @property {?function(Cpu, Operands): void} ex  Komutun işlemciye etkisi. CALL/RET ailesinde `null`:
 *                                bunlar runner.js'de mikro adımlarla işlenir.
 * @property {string} mn          Komut adı, ör. `"MOV"` (ön işlemede eklenir).
 * @property {string[]} ops       Operand rolleri, ör. `["A", "#imm"]` (ön işlemede eklenir).
 * @property {number} len         Komutun byte sayısı (ön işlemede eklenir).
 */

/**
 * Desteklenen bütün komut biçimleri (tanımlanma sırasıyla).
 * @type {InstructionForm[]}
 */
const FORMS = [];

/**
 * Tabloya yeni bir komut biçimi ekler.
 * @param {string} spec - Biçim, ör. `"MOV A,#imm"` (rol adları yukarıdaki tablodadır).
 * @param {number} op - Temel opcode.
 * @param {?function(Cpu, Operands): void} ex - Komutun işlemciye etkisi; CALL/RET ailesi için `null`.
 * @returns {number} Tablodaki biçim sayısı.
 * @example def("INC A", 0x04, c => setA(c, A(c) + 1));
 */
const def = (spec, op, ex) => FORMS.push({ spec, op, ex });

// === Veri transferi ===
def("MOV A,#imm", 0x74, (c, o) => setA(c, o.imm));
def("MOV A,Rn", 0xE8, (c, o) => setA(c, rd(c, rAddr(c, o.n))));
def("MOV A,@Ri", 0xE6, (c, o) => setA(c, rdInd(c, o.i)));
def("MOV A,dir", 0xE5, (c, o) => setA(c, rd(c, o.dir)));
def("MOV Rn,#imm", 0x78, (c, o) => wr(c, rAddr(c, o.n), o.imm));
def("MOV Rn,A", 0xF8, (c, o) => wr(c, rAddr(c, o.n), A(c)));
def("MOV Rn,dir", 0xA8, (c, o) => wr(c, rAddr(c, o.n), rd(c, o.dir)));
def("MOV dir,A", 0xF5, (c, o) => wr(c, o.dir, A(c)));
def("MOV dir,#imm", 0x75, (c, o) => wr(c, o.dir, o.imm));
def("MOV dir,Rn", 0x88, (c, o) => wr(c, o.dir, rd(c, rAddr(c, o.n))));
def("MOV dir,@Ri", 0x86, (c, o) => wr(c, o.dir, rdInd(c, o.i)));
def("MOV dir,dir", 0x85, (c, o) => wr(c, o.dir2, rd(c, o.dir)));
def("MOV @Ri,A", 0xF6, (c, o) => wrInd(c, o.i, A(c)));
def("MOV @Ri,#imm", 0x76, (c, o) => wrInd(c, o.i, o.imm));
def("MOV @Ri,dir", 0xA6, (c, o) => wrInd(c, o.i, rd(c, o.dir)));
def("MOV DPTR,#imm16", 0x90, (c, o) => { wr(c, 0x83, o.imm16 >> 8); wr(c, 0x82, o.imm16); });
def("MOV C,bit", 0xA2, (c, o) => setCY(c, rdBit(c, o.bit)));
def("MOV bit,C", 0x92, (c, o) => wrBit(c, o.bit, CY(c)));
def("MOVC A,@A+DPTR", 0x93, c => setA(c, c.code[(A(c) + (c.sfr[0x83] << 8 | c.sfr[0x82])) & 0xFFFF] || 0));
def("PUSH dir", 0xC0, (c, o) => push(c, rd(c, o.dir)));
def("POP dir", 0xD0, (c, o) => wr(c, o.dir, pop(c)));
def("XCH A,Rn", 0xC8, (c, o) => { const t = rd(c, rAddr(c, o.n)); wr(c, rAddr(c, o.n), A(c)); setA(c, t); });
def("XCH A,dir", 0xC5, (c, o) => { const t = rd(c, o.dir); wr(c, o.dir, A(c)); setA(c, t); });
def("XCH A,@Ri", 0xC6, (c, o) => { const t = rdInd(c, o.i); wrInd(c, o.i, A(c)); setA(c, t); });
// === Aritmetik ===
// ADD ve ADDC aynı opcode düzenini kullanır; ADDC yalnızca CY'yi de ekler
[["ADD", 0x24, 0], ["ADDC", 0x34, 1]].forEach(([m, b, k]) => {
  def(m + " A,#imm", b, (c, o) => add(c, o.imm, k ? CY(c) : 0));
  def(m + " A,dir", b + 1, (c, o) => add(c, rd(c, o.dir), k ? CY(c) : 0));
  def(m + " A,@Ri", b + 2, (c, o) => add(c, rdInd(c, o.i), k ? CY(c) : 0));
  def(m + " A,Rn", b + 4, (c, o) => add(c, rd(c, rAddr(c, o.n)), k ? CY(c) : 0));
});
def("SUBB A,#imm", 0x94, (c, o) => subb(c, o.imm));
def("SUBB A,dir", 0x95, (c, o) => subb(c, rd(c, o.dir)));
def("SUBB A,@Ri", 0x96, (c, o) => subb(c, rdInd(c, o.i)));
def("SUBB A,Rn", 0x98, (c, o) => subb(c, rd(c, rAddr(c, o.n))));
def("INC A", 0x04, c => setA(c, A(c) + 1));
def("INC Rn", 0x08, (c, o) => wr(c, rAddr(c, o.n), rd(c, rAddr(c, o.n)) + 1));
def("INC dir", 0x05, (c, o) => wr(c, o.dir, rd(c, o.dir) + 1));
def("INC @Ri", 0x06, (c, o) => wrInd(c, o.i, rdInd(c, o.i) + 1));
def("INC DPTR", 0xA3, c => { const d = ((c.sfr[0x83] << 8) | c.sfr[0x82]) + 1; wr(c, 0x83, d >> 8); wr(c, 0x82, d); });
def("DEC A", 0x14, c => setA(c, A(c) - 1));
def("DEC Rn", 0x18, (c, o) => wr(c, rAddr(c, o.n), rd(c, rAddr(c, o.n)) - 1));
def("DEC dir", 0x15, (c, o) => wr(c, o.dir, rd(c, o.dir) - 1));
def("DEC @Ri", 0x16, (c, o) => wrInd(c, o.i, rdInd(c, o.i) - 1));
def("MUL AB", 0xA4, c => { const r = A(c) * c.sfr[0xF0]; setA(c, r); wr(c, 0xF0, r >> 8); setCY(c, 0); setPsw(c, 2, r > 255); });
def("DIV AB", 0x84, c => { const b = c.sfr[0xF0]; setCY(c, 0); if (!b) { setPsw(c, 2, 1); return; } const a = A(c); setA(c, Math.floor(a / b)); wr(c, 0xF0, a % b); setPsw(c, 2, 0); });
// === Mantık ===
// ANL, ORL ve XRL aynı opcode düzenini kullanır; yalnızca işlem (fn) farklıdır
[["ANL", 0x50, (x, y) => x & y], ["ORL", 0x40, (x, y) => x | y], ["XRL", 0x60, (x, y) => x ^ y]].forEach(([m, b, fn]) => {
  def(m + " A,#imm", b + 4, (c, o) => setA(c, fn(A(c), o.imm)));
  def(m + " A,dir", b + 5, (c, o) => setA(c, fn(A(c), rd(c, o.dir))));
  def(m + " A,@Ri", b + 6, (c, o) => setA(c, fn(A(c), rdInd(c, o.i))));
  def(m + " A,Rn", b + 8, (c, o) => setA(c, fn(A(c), rd(c, rAddr(c, o.n)))));
  def(m + " dir,A", b + 2, (c, o) => wr(c, o.dir, fn(rd(c, o.dir), A(c))));
  def(m + " dir,#imm", b + 3, (c, o) => wr(c, o.dir, fn(rd(c, o.dir), o.imm)));
});
def("CLR A", 0xE4, c => setA(c, 0));
def("CPL A", 0xF4, c => setA(c, ~A(c)));
def("SWAP A", 0xC4, c => setA(c, ((A(c) << 4) | (A(c) >> 4))));
def("RL A", 0x23, c => setA(c, (A(c) << 1) | (A(c) >> 7)));
def("RR A", 0x03, c => setA(c, (A(c) >> 1) | (A(c) << 7)));
def("RLC A", 0x33, c => { const a = A(c), cy = CY(c); setCY(c, a >> 7); setA(c, (a << 1) | cy); });
def("RRC A", 0x13, c => { const a = A(c), cy = CY(c); setCY(c, a & 1); setA(c, (a >> 1) | (cy << 7)); });
// === Bit işlemleri ===
def("CLR C", 0xC3, c => setCY(c, 0));
def("SETB C", 0xD3, c => setCY(c, 1));
def("CPL C", 0xB3, c => setCY(c, !CY(c)));
def("CLR bit", 0xC2, (c, o) => wrBit(c, o.bit, 0));
def("SETB bit", 0xD2, (c, o) => wrBit(c, o.bit, 1));
def("CPL bit", 0xB2, (c, o) => wrBit(c, o.bit, !rdBit(c, o.bit)));
// === Dallanma ===
// CALL/RET ailesinin işlemi null: runner.js bunları mikro adımlara bölerek kendisi işler
def("ACALL a11", 0x11, null);
def("LCALL a16", 0x12, null);
def("RET", 0x22, null);
def("RETI", 0x32, null);
def("AJMP a11", 0x01, (c, o) => jmp(c, o.addr));
def("LJMP a16", 0x02, (c, o) => jmp(c, o.addr));
def("SJMP rel", 0x80, (c, o) => jmp(c, o.rel));
def("JMP @A+DPTR", 0x73, c => jmp(c, (A(c) + ((c.sfr[0x83] << 8) | c.sfr[0x82])) & 0xFFFF));
def("JZ rel", 0x60, (c, o) => { c.cond = A(c) === 0; if (c.cond) jmp(c, o.rel); });
def("JNZ rel", 0x70, (c, o) => { c.cond = A(c) !== 0; if (c.cond) jmp(c, o.rel); });
def("JC rel", 0x40, (c, o) => { c.cond = !!CY(c); if (c.cond) jmp(c, o.rel); });
def("JNC rel", 0x50, (c, o) => { c.cond = !CY(c); if (c.cond) jmp(c, o.rel); });
def("JB bit,rel", 0x20, (c, o) => { c.cond = !!rdBit(c, o.bit); if (c.cond) jmp(c, o.rel); });
def("JNB bit,rel", 0x30, (c, o) => { c.cond = !rdBit(c, o.bit); if (c.cond) jmp(c, o.rel); });
def("CJNE A,#imm,rel", 0xB4, (c, o) => cjne(c, A(c), o.imm, o.rel));
def("CJNE A,dir,rel", 0xB5, (c, o) => cjne(c, A(c), rd(c, o.dir), o.rel));
def("CJNE Rn,#imm,rel", 0xB8, (c, o) => cjne(c, rd(c, rAddr(c, o.n)), o.imm, o.rel));
def("CJNE @Ri,#imm,rel", 0xB6, (c, o) => cjne(c, rdInd(c, o.i), o.imm, o.rel));
def("DJNZ Rn,rel", 0xD8, (c, o) => { const v = (rd(c, rAddr(c, o.n)) - 1) & 255; wr(c, rAddr(c, o.n), v); c.cond = v !== 0; if (c.cond) jmp(c, o.rel); });
def("DJNZ dir,rel", 0xD5, (c, o) => { const v = (rd(c, o.dir) - 1) & 255; wr(c, o.dir, v); c.cond = v !== 0; if (c.cond) jmp(c, o.rel); });
def("NOP", 0x00, () => {});

// === Ön işleme: her biçime mn (komut adı), ops (roller) ve len (byte sayısı) eklenir ===
FORMS.forEach(f => {
  const sp = f.spec.indexOf(" ");
  f.mn = sp < 0 ? f.spec : f.spec.slice(0, sp);
  f.ops = sp < 0 ? [] : f.spec.slice(sp + 1).split(",");
  f.len = 1 + f.ops.reduce((s, r) => s + ({ "#imm": 1, "#imm16": 2, dir: 1, bit: 1, rel: 1, a11: 1, a16: 2 }[r] || 0), 0);
});
/**
 * Desteklenen komut adları (tekrarsız), ör. `["MOV", "MOVC", "PUSH", …]`.
 * @type {string[]}
 */
const MNEMONICS = [...new Set(FORMS.map(f => f.mn))];

