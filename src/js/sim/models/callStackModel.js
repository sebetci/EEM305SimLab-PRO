/**
 * @file        src/js/sim/models/callStackModel.js
 * @summary     "Alt Program Çağrıları: ACALL / LCALL / RET" hazır simülasyonu (`#/sim/call-stack`).
 * @description Bu simülasyon emülatörü KULLANMAZ: bütün adımlar ve açıklamalar öğretim amacıyla elle
 *              yazılmıştır. Yapısı:
 *                - `FLASH`: gösterilen program (adres, byte'lar, etiket, komut).
 *                - `DEFS`:  adım tanımları; her adım yalnızca DEĞİŞEN değerleri (`d`) taşır.
 *                - `STEPS`: `DEFS`'in birikimli hâli; her adımda `v = önceki durum + d` (tam durum kopyası).
 *              Durum anahtarları: `pch`, `pcl`, `sp`, `a`, `p1`, `m00`…`m0F` (RAM hücreleri, `"??"` = belirsiz).
 *              Her adıma ayrıca `v.regs` eklenir (bkz. sim/registers.js > demoRegisters).
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.5.0 (2026-12-01)
 */

/**
 * "Alt Program Çağrıları" simülasyon modelini üretir.
 * @returns {Model} Simülasyon ekranına (SimView) verilecek model.
 */
function buildCallStackModel() {
  /** Sayı > 2 haneli hex metin. */
  const hex2 = n => n.toString(16).toUpperCase().padStart(2, "0");
  /** Hex byte > 4'erli gruplanmış ikilik metin. */
  const bin8 = h => parseInt(h, 16).toString(2).padStart(8, "0").replace(/(\d{4})(\d{4})/, "$1 $2");
  /** 4 haneli PC metni > `{ pch, pcl }`. */
  const splitPc = v => ({ pch: v.slice(0, 2), pcl: v.slice(2) });

  // Flash içeriği
  const FLASH = [
    { a: "0000", b: ["02","00","30"], lab: "",        asm: "LJMP Main",     op: "ljmp" },
    { gap: T2("0003h–002Fh: interrupt vectors (INT0, T0, INT1, T1, serial)", "0003h–002Fh: kesme vektörleri (INT0, T0, INT1, T1, seri port)") },
    { a: "0030", b: ["74","05"],      lab: "Main:",   asm: "MOV A,#05h",    op: "movAimm" },
    { a: "0032", b: ["11","40"],      lab: "",        asm: "ACALL AddSub",  op: "acall" },
    { a: "0034", b: ["00"],           lab: "",        asm: "NOP",           op: "nop" },
    { a: "0035", b: ["78","10"],      lab: "",        asm: "MOV R0,#10h",   op: "movR0imm" },
    { a: "0037", b: ["12","09","00"], lab: "",        asm: "LCALL FarSub",  op: "lcall" },
    { a: "003A", b: ["80","FE"],      lab: "",        asm: "SJMP $",        op: "sjmp" },
    { gap: T2("003Ch–003Fh: unused", "003Ch–003Fh: boş") },
    { a: "0040", b: ["24","03"],      lab: "AddSub:", asm: "ADD A,#03h",    op: "addAimm" },
    { a: "0042", b: ["00"],           lab: "",        asm: "NOP",           op: "nop" },
    { a: "0043", b: ["12","09","00"], lab: "",        asm: "LCALL FarSub",  op: "lcall" },
    { a: "0046", b: ["22"],           lab: "",        asm: "RET",           op: "ret" },
    { gap: T2("0047h–08FFh: other code / unused (second 2 KB block starts at 0800h)", "0047h–08FFh: diğer kod / boş (ikinci 2 KB blok 0800h'de başlar)") },
    { a: "0900", b: ["F5","90"],      lab: "FarSub:", asm: "MOV P1,A",      op: "movP1A" },
    { a: "0902", b: ["00"],           lab: "",        asm: "NOP",           op: "nop" },
    { a: "0903", b: ["22"],           lab: "",        asm: "RET",           op: "ret" }
  ];
  const ROW = {};
  FLASH.forEach((f, k) => { if (f.a) ROW[f.a] = k; });
  // Her satırın komut biçimi: cycle sayısı seçili çekirdeğe göre instructionTable.js'ten okunur (A51.cyclesOf)
  const SPEC = { ljmp: "LJMP a16", movAimm: "MOV A,#imm", acall: "ACALL a11", nop: "NOP", movR0imm: "MOV Rn,#imm", lcall: "LCALL a16", sjmp: "SJMP rel", addAimm: "ADD A,#imm", ret: "RET", movP1A: "MOV dir,A" };
  FLASH.forEach(f => { if (f.op) f.form = A51.FORMS.find(x => x.spec === SPEC[f.op]); });

  /**
   * "Opcode Açılımı" paneli içeriği (her komut türü için elle yazılmış).
   * @param {number} row - FLASH satır indeksi.
   * @returns {{bytes: Array<{addr: string, hex: string, mean: Bilingual}>, formula: string}}
   */
  function opcodeInfo(row) {
    const f = FLASH[row], addr = parseInt(f.a, 16);
    const bx = (i, mean) => ({ addr: hex2((addr + i) >> 8) + hex2((addr + i) & 0xff) + "h", hex: f.b[i], mean: L(mean) });
    switch (f.op) {
      case "ljmp": return { bytes: [bx(0, T2("Opcode: LJMP addr16", "Opcode: LJMP addr16")), bx(1, T2("Target address high byte = " + f.b[1] + "h", "Hedef adresin yüksek byte'ı = " + f.b[1] + "h")), bx(2, T2("Target address low byte = " + f.b[2] + "h > " + f.b[1] + f.b[2] + "h", "Hedef adresin düşük byte'ı = " + f.b[2] + "h > " + f.b[1] + f.b[2] + "h"))],
        formula: L(T2("3 bytes · Target = 00h:30h = 0030h · PC ← 0030h (no return address saved)", "3 byte · Hedef = 00h:30h = 0030h · PC ← 0030h (dönüş adresi saklanmaz)")) };
      case "movAimm": return { bytes: [bx(0, T2("Opcode: MOV A,#data", "Opcode: MOV A,#data")), bx(1, T2("Immediate data = 05h", "Anlık veri = 05h"))], formula: L(T2("2 bytes · A ← #05h", "2 byte · A ← #05h")) };
      case "addAimm": return { bytes: [bx(0, T2("Opcode: ADD A,#data", "Opcode: ADD A,#data")), bx(1, T2("Immediate data = 03h", "Anlık veri = 03h"))], formula: L(T2("2 bytes · A ← A + #03h", "2 byte · A ← A + #03h")) };
      case "movR0imm": return { bytes: [bx(0, T2("Opcode: MOV Rn,#data > 0111 1rrr, rrr = 000 > R0", "Opcode: MOV Rn,#data > 0111 1rrr, rrr = 000 > R0")), bx(1, T2("Immediate data = 10h", "Anlık veri = 10h"))],
        formula: L(T2("2 bytes · R0 ← #10h · Bank 0 is selected, so R0 = RAM[00h]", "2 byte · R0 ← #10h · Bank 0 seçili, yani R0 = RAM[00h]")) };
      case "movP1A": return { bytes: [bx(0, T2("Opcode: MOV direct,A", "Opcode: MOV direct,A")), bx(1, T2("Direct address 90h = P1 (SFR)", "Direct adres 90h = P1 (SFR)"))], formula: L(T2("2 bytes · SFR[90h] ← A, i.e. P1 ← A", "2 byte · SFR[90h] ← A, yani P1 ← A")) };
      case "nop": return { bytes: [bx(0, T2("Opcode: NOP", "Opcode: NOP"))], formula: L(T2("1 byte · Does nothing for 1 machine cycle · PC ← PC + 1", "1 byte · 1 makine çevrimi boyunca hiçbir şey yapmaz · PC ← PC + 1")) };
      case "ret": return { bytes: [bx(0, T2("Opcode: RET", "Opcode: RET"))], formula: L(T2("1 byte · PCH ← (SP), SP ← SP−1 · PCL ← (SP), SP ← SP−1", "1 byte · PCH ← (SP), SP ← SP−1 · PCL ← (SP), SP ← SP−1")) };
      case "acall": {
        const hi3 = parseInt(f.b[0], 16) >> 5, b3 = hi3.toString(2).padStart(3, "0");
        const target = ((addr + 2) & 0xF800) | (hi3 << 8) | parseInt(f.b[1], 16);
        const tg = hex2(target >> 8) + hex2(target & 0xff) + "h";
        return { bytes: [bx(0, T2("a10 a9 a8 = " + b3 + " · 1 0001 = ACALL opcode", "a10 a9 a8 = " + b3 + " · 1 0001 = ACALL opcode")), bx(1, T2("a7…a0 = " + f.b[1] + "h", "a7…a0 = " + f.b[1] + "h"))],
          formula: L(T2("2 bytes · 11-bit address = " + b3 + " " + bin8(f.b[1]) + " · Target = upper 5 bits of (PC+2) + 11 bits = " + tg + " · Only within the same 2 KB block",
                        "2 byte · 11 bit adres = " + b3 + " " + bin8(f.b[1]) + " · Hedef = (PC+2)'nin üst 5 biti + 11 bit = " + tg + " · Sadece aynı 2 KB blok içinde")) };
      }
      case "lcall": return { bytes: [bx(0, T2("Opcode: LCALL addr16", "Opcode: LCALL addr16")), bx(1, T2("Target address high byte = " + f.b[1] + "h", "Hedef adresin yüksek byte'ı = " + f.b[1] + "h")), bx(2, T2("Target address low byte = " + f.b[2] + "h > " + f.b[1] + f.b[2] + "h", "Hedef adresin düşük byte'ı = " + f.b[2] + "h > " + f.b[1] + f.b[2] + "h"))],
        formula: L(T2("3 bytes · Target = 09h:00h = 0900h · Anywhere in 64 KB", "3 byte · Hedef = 09h:00h = 0900h · 64 KB'ın herhangi bir yeri")) };
      case "sjmp": return { bytes: [bx(0, T2("Opcode: SJMP rel", "Opcode: SJMP rel")), bx(1, T2("rel = FEh = −2 (signed)", "rel = FEh = −2 (işaretli)"))],
        formula: L(T2("2 bytes · Target = (PC+2) + rel = 003Ch − 2 = 003Ah · Jumps to itself: endless loop", "2 byte · Hedef = (PC+2) + rel = 003Ch − 2 = 003Ah · Kendine atlar: sonsuz döngü")) };
    }
  }

  /**
   * ACALL/LCALL için 4 mikro adım üretir: dönüş adresi > PCL stack'e > PCH stack'e > atlama.
   * @param {number} row - Komutun FLASH satır indeksi.
   * @param {Bilingual} name - Adım başlığı.
   * @param {number} len - Komut uzunluğu (ACALL 2, LCALL 3).
   * @param {string} at - Komutun adresi (4 haneli hex).
   * @param {string} ret - Dönüş adresi (4 haneli hex).
   * @param {string} tgt - Alt programın adresi (4 haneli hex).
   * @param {string} sp0 - Komuttan önceki SP (2 haneli hex).
   * @returns {Object[]} 4 adım tanımı (`DEFS` biçiminde).
   */
  function callSteps(row, name, len, at, ret, tgt, sp0) {
    const s1 = hex2(parseInt(sp0, 16) + 1), s2 = hex2(parseInt(sp0, 16) + 2), r = splitPc(ret);
    const range = len === 2
      ? T2("ACALL encodes the target in 11 bits, so it can only jump within the same 2 KB block.", "ACALL hedefi 11 bitle kodlar, bu yüzden sadece aynı 2 KB blok içine atlayabilir.")
      : T2("LCALL encodes a full 16-bit target, so it can reach anywhere in the 64 KB program memory.", "LCALL hedefi 16 bitle kodlar, 64 KB program belleğinin herhangi bir yerine atlayabilir.");
    return [
      { row, t: name, sub: T2("Micro-step 1/4 · Compute the return address", "Mikro adım 1/4 · Dönüş adresinin hesaplanması"), d: { ...r }, fx: [{ k: "fetch" }, { k: "pcSet", l: "PC + " + len }],
        ops: [T2("Fetch the instruction's " + len + " bytes from flash", "Komutun " + len + " byte'ı flash'tan okunur"), T2("PC ← " + at + "h + " + len + " = " + ret + "h", "PC ← " + at + "h + " + len + " = " + ret + "h")],
        n: T2("Fetching always advances PC by the instruction length, so PC now holds " + ret + "h — the instruction right after the CALL. That is exactly the return address. No jump has happened yet.",
              "Komut okunurken PC her zaman komut uzunluğu kadar artar. PC şu an " + ret + "h, yani CALL'dan sonraki komut: bu tam olarak dönüş adresidir. Henüz atlama yapılmadı.") },
      { row, t: name, sub: T2("Micro-step 2/4 · Push PCL", "Mikro adım 2/4 · PCL stack'e yazılıyor"), d: { sp: s1, ["m" + s1]: r.pcl }, fx: [{ k: "push", row: s1, l: "PCL " + r.pcl + "h" }],
        ops: [T2("SP ← " + sp0 + "h + 1 = " + s1 + "h", "SP ← " + sp0 + "h + 1 = " + s1 + "h"), T2("RAM[" + s1 + "h] ← PCL = " + r.pcl + "h", "RAM[" + s1 + "h] ← PCL = " + r.pcl + "h")],
        n: T2("The low byte goes first. A RAM cell holds 1 byte but PC is 2 bytes, so the return address is split across two cells.",
              "Önce düşük byte yazılır. RAM hücresi 1 byte, PC ise 2 byte olduğu için dönüş adresi iki hücreye bölünür.") },
      { row, t: name, sub: T2("Micro-step 3/4 · Push PCH", "Mikro adım 3/4 · PCH stack'e yazılıyor"), d: { sp: s2, ["m" + s2]: r.pch }, fx: [{ k: "push", row: s2, l: "PCH " + r.pch + "h" }],
        ops: [T2("SP ← " + s1 + "h + 1 = " + s2 + "h", "SP ← " + s1 + "h + 1 = " + s2 + "h"), T2("RAM[" + s2 + "h] ← PCH = " + r.pch + "h", "RAM[" + s2 + "h] ← PCH = " + r.pch + "h")],
        n: T2("Return address " + ret + "h is now on the stack: " + s1 + "h holds PCL (" + r.pcl + "h), " + s2 + "h holds PCH (" + r.pch + "h). SP points to the last byte written.",
              "Dönüş adresi " + ret + "h artık stack'te: " + s1 + "h'de PCL (" + r.pcl + "h), " + s2 + "h'de PCH (" + r.pch + "h). SP son yazılan byte'ı gösteriyor.") },
      { row, t: name, sub: T2("Micro-step 4/4 · Jump to the subroutine", "Mikro adım 4/4 · Alt programa atlama"), d: { ...splitPc(tgt) }, fx: [{ k: "pcSet", l: "PC ← " + tgt + "h" }],
        ops: [T2("PC ← " + tgt + "h", "PC ← " + tgt + "h")], n: range }
    ];
  }

  /**
   * RET için 2 mikro adım üretir: PCH stack'ten > PCL stack'ten.
   * @param {number} row - Komutun FLASH satır indeksi.
   * @param {string} at - Komutun adresi (4 haneli hex).
   * @param {string} sp0 - Komuttan önceki SP (2 haneli hex).
   * @param {string} vh - Stack'ten okunacak PCH.
   * @param {string} vl - Stack'ten okunacak PCL.
   * @returns {Object[]} 2 adım tanımı (`DEFS` biçiminde).
   */
  function retSteps(row, at, sp0, vh, vl) {
    const s1 = hex2(parseInt(sp0, 16) - 1), s2 = hex2(parseInt(sp0, 16) - 2);
    const name = T2("RET at " + at + "h", at + "h'deki RET");
    return [
      { row, t: name, sub: T2("Micro-step 1/2 · Pop PCH", "Mikro adım 1/2 · PCH stack'ten okunuyor"), d: { pch: vh, pcl: "--", sp: s1 }, fx: [{ k: "fetch" }, { k: "pop", row: sp0, l: "PCH " + vh + "h" }],
        ops: [T2("PCH ← RAM[" + sp0 + "h] = " + vh + "h", "PCH ← RAM[" + sp0 + "h] = " + vh + "h"), T2("SP ← " + sp0 + "h − 1 = " + s1 + "h", "SP ← " + sp0 + "h − 1 = " + s1 + "h")],
        n: T2("RET reverses the CALL: the last byte written (PCH) is read first. PCL is not loaded yet (--).",
              "RET, CALL'ın tersini yapar: en son yazılan byte (PCH) ilk okunur. PCL henüz yüklenmedi (--).") },
      { row, t: name, sub: T2("Micro-step 2/2 · Pop PCL", "Mikro adım 2/2 · PCL stack'ten okunuyor"), d: { pcl: vl, sp: s2 }, fx: [{ k: "pop", row: s1, l: "PCL " + vl + "h" }],
        ops: [T2("PCL ← RAM[" + s1 + "h] = " + vl + "h", "PCL ← RAM[" + s1 + "h] = " + vl + "h"), T2("SP ← " + s1 + "h − 1 = " + s2 + "h", "SP ← " + s1 + "h − 1 = " + s2 + "h"), T2("PC = " + vh + vl + "h", "PC = " + vh + vl + "h")],
        n: T2("Return complete. The RAM cells were NOT erased — only SP moved down. Those cells now hold stale data.",
              "Dönüş tamamlandı. RAM'deki değerler SİLİNMEDİ, sadece SP aşağı indi. O hücreler artık eski veri tutuyor.") }
    ];
  }

  /** Tek adımlık (mikro adımsız) bir komut için adım tanımı oluşturur. */
  const one = (row, en, tr, sub, d, ops, n, fx) => ({ row, t: T2(en, tr), sub, d, ops, n, fx });
  /** Sıradan komutların okları: flash > IR, PC güncellemesi (+ varsa ek oklar). */
  const F_ = (pc, extra) => [{ k: "fetch" }, { k: "pcSet", l: pc }].concat(extra || []);
  // Adım tanımları: her adım yalnızca değişen değerleri (d) taşır
  const DEFS = [
    { row: -1, t: T2("Reset", "Reset"), sub: T2("Power-on / reset state", "Güç verme / reset durumu"), d: {},
      ops: [T2("PC = 0000h (reset vector)", "PC = 0000h (reset vektörü)"), T2("SP = 07h (reset value)", "SP = 07h (reset değeri)"), T2("A = 00h, P1 = FFh (reset values)", "A = 00h, P1 = FFh (reset değerleri)")],
      n: T2("The CPU always starts at 0000h. Interrupt vectors begin at 0003h, so only a jump to the main program fits at 0000h. RAM contents are undefined (??).",
            "İşlemci her zaman 0000h'den başlar. Kesme vektörleri 0003h'de başladığı için 0000h'ye sadece ana programa atlayan bir komut sığar. RAM içeriği belirsiz (??).") , fx: [] },
    one(ROW["0000"], "LJMP Main", "LJMP Main", T2("3 bytes", "3 byte"), splitPc("0030"),
      [T2("Fetch 02h 00h 30h from flash", "Flash'tan 02h 00h 30h okunur"), T2("PC ← 0030h", "PC ← 0030h")],
      T2("A JMP does not save a return address: SP and RAM are untouched. That is the key difference between JMP and CALL.", "JMP dönüş adresi saklamaz: SP ve RAM değişmez. CALL ile JMP arasındaki temel fark budur."), F_("PC ← 0030h")),
    one(ROW["0030"], "MOV A,#05h", "MOV A,#05h", T2("2 bytes", "2 byte"), { ...splitPc("0032"), a: "05" },
      [T2("PC ← 0030h + 2 = 0032h", "PC ← 0030h + 2 = 0032h"), T2("A ← 05h", "A ← 05h")],
      T2("An ordinary instruction: PC advances by the instruction length and the stack is not involved.", "Sıradan bir komut: PC komut uzunluğu kadar artar, stack'e dokunulmaz."), F_("PC + 2", [{ k: "irA", l: "05h" }])),
    ...callSteps(ROW["0032"], T2("ACALL AddSub", "ACALL AddSub"), 2, "0032", "0034", "0040", "07"),
    one(ROW["0040"], "ADD A,#03h", "ADD A,#03h", T2("2 bytes · inside AddSub", "2 byte · AddSub içinde"), { ...splitPc("0042"), a: "08" },
      [T2("A ← 05h + 03h = 08h", "A ← 05h + 03h = 08h"), T2("PC ← 0040h + 2 = 0042h", "PC ← 0040h + 2 = 0042h")],
      T2("We are inside AddSub. One return address (2 bytes) is on the stack: SP = 09h.", "AddSub alt programındayız. Stack'te 1 dönüş adresi (2 byte) var: SP = 09h."), F_("PC + 2", [{ k: "irA", l: "A + 03h" }])),
    one(ROW["0042"], "NOP", "NOP", T2("1 byte", "1 byte"), splitPc("0043"),
      [T2("No operation", "Hiçbir işlem yapılmaz"), T2("PC ← 0042h + 1 = 0043h", "PC ← 0042h + 1 = 0043h")],
      T2("NOP only advances PC by 1 and waits one machine cycle.", "NOP sadece PC'yi 1 artırır ve 1 makine çevrimi bekler."), F_("PC + 1")),
    ...callSteps(ROW["0043"], T2("LCALL FarSub (nested)", "LCALL FarSub (iç içe)"), 3, "0043", "0046", "0900", "09"),
    one(ROW["0900"], "MOV P1,A", "MOV P1,A", T2("2 bytes · inside FarSub", "2 byte · FarSub içinde"), { ...splitPc("0902"), p1: "08" },
      [T2("P1 ← A = 08h", "P1 ← A = 08h"), T2("PC ← 0900h + 2 = 0902h", "PC ← 0900h + 2 = 0902h")],
      T2("Innermost subroutine. Two return addresses (4 bytes) are stacked: SP = 0Bh.", "En içteki alt program. Stack'te 2 dönüş adresi (4 byte) üst üste: SP = 0Bh."), F_("PC + 2", [{ k: "aP1", l: "08h" }])),
    one(ROW["0902"], "NOP", "NOP", T2("1 byte", "1 byte"), splitPc("0903"),
      [T2("PC ← 0902h + 1 = 0903h", "PC ← 0902h + 1 = 0903h")], T2("Only PC changed.", "Sadece PC değişti."), F_("PC + 1")),
    ...retSteps(ROW["0903"], "0903", "0B", "00", "46"),
    ...retSteps(ROW["0046"], "0046", "09", "00", "34"),
    one(ROW["0034"], "NOP", "NOP", T2("1 byte · first instruction between ACALL and LCALL", "1 byte · ACALL ile LCALL arasındaki ilk komut"), splitPc("0035"),
      [T2("PC ← 0034h + 1 = 0035h", "PC ← 0034h + 1 = 0035h")],
      T2("Back in the main program. The stack is empty (SP = 07h) but stale values remain in 08h–0Bh.", "Ana programa dönüldü. Stack boş (SP = 07h) ama 08h–0Bh'de eski değerler duruyor."), F_("PC + 1")),
    one(ROW["0035"], "MOV R0,#10h", "MOV R0,#10h", T2("2 bytes", "2 byte"), { ...splitPc("0037"), m00: "10" },
      [T2("RAM[00h] ← 10h", "RAM[00h] ← 10h"), T2("PC ← 0035h + 2 = 0037h", "PC ← 0035h + 2 = 0037h")],
      T2("R0 is really RAM address 00h (Bank 0). If Bank 1 were selected, R0 would be 08h and this write would destroy a return address on the stack.",
         "R0 aslında RAM'in 00h adresidir (Bank 0). Bank 1 seçili olsaydı R0 = 08h olurdu ve bu yazma stack'teki dönüş adresini bozardı."), F_("PC + 2", [{ k: "irRam", row: "00", l: "10h" }])),
    ...callSteps(ROW["0037"], T2("LCALL FarSub (from main)", "LCALL FarSub (ana programdan)"), 3, "0037", "003A", "0900", "07"),
    one(ROW["0900"], "MOV P1,A", "MOV P1,A", T2("2 bytes", "2 byte"), splitPc("0902"),
      [T2("P1 ← A = 08h (already 08h, no visible change)", "P1 ← A = 08h (zaten 08h, görünür değişim yok)"), T2("PC ← 0902h", "PC ← 0902h")],
      T2("46h/00h are still sitting in 0Ah/0Bh, but with SP = 09h they are no longer part of the stack.", "0Ah/0Bh'deki 46h/00h hâlâ duruyor ama SP = 09h olduğu için stack'in parçası değil."), F_("PC + 2", [{ k: "aP1", l: "08h" }])),
    one(ROW["0902"], "NOP", "NOP", T2("1 byte", "1 byte"), splitPc("0903"),
      [T2("PC ← 0903h", "PC ← 0903h")], T2("Same subroutine, called from a different place this time.", "Aynı alt program, bu sefer farklı bir yerden çağrıldı."), F_("PC + 1")),
    ...retSteps(ROW["0903"], "0903", "09", "00", "3A"),
    one(ROW["003A"], "SJMP $", "SJMP $", T2("2 bytes · endless loop", "2 byte · sonsuz döngü"), {},
      [T2("Target = 003Ch + (−2) = 003Ah", "Hedef = 003Ch + (−2) = 003Ah"), T2("PC stays at 003Ah", "PC 003Ah'de kalır")],
      T2("The same RET (0903h) returned to 0046h the first time and to 003Ah the second time: the return address lives on the stack, not in the code. Not a single flash byte changed.",
         "Aynı RET (0903h) ilk seferde 0046h'ye, ikincisinde 003Ah'ye döndü: dönüş adresi kodda değil, stack'te yazılı. Flash'ta tek bir byte bile değişmedi."), F_("PC ← 003Ah"))
  ];

  // Durumları oluştur: her adımın tam kopyası = önceki adımın kopyası + o adımda değişenler
  const RAM_ADDRS = [];
  for (let i = 0x0F; i >= 0; i--) RAM_ADDRS.push(hex2(i));
  let st = { pch: "00", pcl: "00", sp: "07", a: "00", p1: "FF" };
  RAM_ADDRS.forEach(a => st["m" + a] = "??");
  const STEPS = DEFS.map(s => { st = { ...st, ...s.d }; return { ...s, v: { ...st } }; });
  // Register izleme paneli için her adıma tam register haritası eklenir
  STEPS.forEach(s => { s.v.regs = demoRegisters(s.v); });
  // Toplam makine çevrimi: komutun süresi, komutun son (mikro) adımında eklenir
  let cyc = 0, tUs = 0;
  STEPS.forEach((s, k) => {
    if (s.row >= 0 && (k === STEPS.length - 1 || STEPS[k + 1].row !== s.row)) { const n = A51.cyclesOf(FLASH[s.row].form); cyc += n; tUs += n * A51.cycleUs(); }
    s.v.cyc = cyc; s.v.t = tUs;
  });
  // Adım süresi (otomatik çalıştırma için): komutun süresi, o komutun mikro adımlarına eşit bölünür
  STEPS.forEach((s, k) => {
    if (s.row < 0) { s.dt = 0; return; }
    let a = k, b = k;
    while (a > 0 && STEPS[a - 1].row === s.row) a--;
    while (b < STEPS.length - 1 && STEPS[b + 1].row === s.row) b++;
    s.dt = A51.cyclesOf(FLASH[s.row].form) * A51.cycleUs() / (b - a + 1);
  });
  // Port pinleri için her adıma hafif bir işlemci kopyası: port latch'leri (SFR) ve kullanıcının verdiği dış girişler.
  // Pin seviyesi A51.pinLevel ile bulunur (latch AND dış giriş; ADuC841'de P1 yalnızca giriş). Program hiçbir pini
  // okumadığı için dış giriş programın akışını değiştirmez; yalnızca pin seviyesini (ve canlı grafiği) değiştirir.
  STEPS.forEach(s => {
    const sfr = new Uint8Array(256);
    Object.keys(A51.PORTS).forEach(a => { sfr[a] = parseInt(s.v.regs[A51.PORTS[a]], 16); });
    s.cpu = { sfr, ext: { 0x80: 0xFF, 0x90: 0xFF, 0xA0: 0xFF, 0xB0: 0xFF }, timeUs: s.v.t, pwm: { startUs: 0 } };
  });
  const sim = SIMULATIONS.find(s => s.id === "call-stack");

  return {
    id: "call-stack", title: sim.title, FLASH, ROW, STEPS, RAM_ADDRS, ramMode: "table",
    // Program yalnızca P1'e yazıyor (MOV P1,A): P1 çıkış. Diğer pinlere kullanıcı dış giriş verebilir.
    portUse: { 0x80: { write: 0, read: 0 }, 0x90: { write: 0xFF, read: 0 }, 0xA0: { write: 0, read: 0 }, 0xB0: { write: 0, read: 0 } },
    /**
     * Bir pinin dış girişini değiştirir; yeni seviye bu adımdan programın sonuna kadar geçerlidir.
     * @param {number} i - Adım. @param {number} a - Port adresi. @param {number} bit
     */
    setInput(i, a, bit) {
      const on = !(STEPS[i].cpu.ext[a] >> bit & 1);
      for (let k = i; k < STEPS.length; k++) {
        const c = STEPS[k].cpu;
        c.ext[a] = on ? c.ext[a] | 1 << bit : c.ext[a] & ~(1 << bit);
        scopeForget(c);   // sim/scope.js pin önbelleği
      }
    },
    opcodeInfo,
    cards: (p, v) => {
      const pk = v.pcl !== "--", po = p.pcl === "--" ? p.pch + "--" : p.pch + p.pcl;
      return [[t("pch"), p.pch, v.pch], [t("pcl"), p.pcl, v.pcl], [t("pc16"), po + "h", (pk ? v.pch + v.pcl : v.pch + "--") + "h"],
              [t("sp8"), p.sp + "h", v.sp + "h"], [t("acc"), p.a + "h", v.a + "h"], [t("p1"), p.p1 + "h", v.p1 + "h"]];
    },
    flowRam: () => ["0B", "0A", "09", "08", "07", "00"],
    portBox: v => ["P1", v.p1 + "h"]
  };
}
