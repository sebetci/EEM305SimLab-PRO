/**
 * @file        src/js/emulator/runner.js
 * @summary     Derlenmiş programı çalıştırır ve her adımın tam durum kopyasını içeren adım listesini üretir.
 * @description Program reset durumundan başlatılır. Her komut işletildikten sonra işlemcinin bir
 *              KOPYASI alınır ({@link Step}). Simülasyon ekranı yalnızca bu listeyi gezer; "Geri" düğmesi
 *              komutu tersine işletmez, önceki kopyayı gösterir.
 *
 *              - `ACALL`/`LCALL` 4, `RET`/`RETI` 2 mikro adıma bölünür (stack'in nasıl dolup boşaldığı
 *                görünsün diye); diğer komutlar tek adımdır.
 *              - Durma koşulları: kendine atlayan komut (`SJMP $`), komut olmayan bir adrese gelen PC
 *                ya da adım sınırı (Code Lab'da 1500).
 *
 *              Dışarıya `A51.run` olarak açılır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Derlenmiş programı çalıştırıp adım listesini üretir.
 * @param {AsmResult} asmRes - `assemble()` sonucu; satırlarda `row` (flash tablosu satırı) alanı dolu olmalıdır
 *        (bkz. lab/labModel.js).
 * @param {number} limit - En fazla adım sayısı.
 * @returns {Step[]} İlk eleman reset durumu; son eleman programın durduğu adım.
 */
function run(asmRes, limit) {
  const code = new Uint8Array(65536);
  const at = {};   // adres > o adresteki komut satırı
  asmRes.items.forEach(it => { it.bytes.forEach((b, i) => code[(it.addr + i) & 0xFFFF] = b); if (it.form) at[it.addr] = it; });
  const c = createCpu(code);
  // known[a] = 1 > RAM[a] program tarafından yazıldı (yazılmamış hücreler "??" gösterilir)
  const known = new Uint8Array(256);
  const steps = [];
  /**
   * İşlemcinin o anki durumunun kopyasını alır.
   * @param {Object<string, string>} [over] - Kopyada ezilecek alanlar (ör. RET sırasında `{ pcl: "--" }`).
   * @returns {StepState}
   */
  const snap = over => {
    // Parite bitini (PSW.0) güncelle: A'daki 1'lerin sayısı tekse P = 1
    let a = c.sfr[0xE0], p = 0; while (a) { p ^= a & 1; a >>= 1; } c.sfr[0xD0] = (c.sfr[0xD0] & 0xFE) | p;
    const v = { pch: h2(c.pc >> 8), pcl: h2(c.pc), sp: h2(c.sfr[0x81]), a: h2(c.sfr[0xE0]), b: h2(c.sfr[0xF0]), psw: h2(c.sfr[0xD0]),
      dptr: h2(c.sfr[0x83]) + h2(c.sfr[0x82]), cy: String(CY(c)), port: PORTS[c.port], pv: h2(c.sfr[c.port]), spBase: c.spBase, bank: bankBase(c) };
    for (let i = 0; i < 128; i++) v["m" + h2(i)] = known[i] ? h2(c.ram[i]) : "??";
    Object.assign(v, over || {});
    // Register izleme paneli için tüm register'ların değeri
    v.regs = captureRegisters(c, v);
    return v;
  };
  // Bu komutta yazılan RAM hücrelerini "bilinen" olarak işaretler
  const markKnown = () => c.log.forEach(l => { if (l.t === "ram" && l.a < 128) known[l.a] = 1; });
  steps.push({ row: -1, t: T2("Reset", "Reset"), sub: T2("Power-on / reset state", "Güç verme / reset durumu"), fx: [],
    ops: [T2("PC = 0000h (reset vector)", "PC = 0000h (reset vektörü)"), T2("SP = 07h, A = 00h, P0–P3 = FFh", "SP = 07h, A = 00h, P0–P3 = FFh")],
    n: T2("Execution always starts at 0000h. Internal RAM contents are undefined after power-on (??).", "Program her zaman 0000h'den başlar. Güç verildiğinde dahili RAM içeriği belirsizdir (??)."), v: snap() });
  let halted = false;   // program kendiliğinden durduysa true (adım sınırına ulaşılmadıysa)
  while (steps.length < limit) {
    const ins = at[c.pc];
    if (!ins) {
      steps.push({ row: -1, t: T2("Stopped", "Durdu"), sub: T2("No instruction at PC", "PC'de komut yok"), fx: [], ops: [T2("PC = " + h4(c.pc) + "h", "PC = " + h4(c.pc) + "h")],
        n: T2("PC points to an address that holds no instruction of this program. On real hardware the CPU would execute whatever bytes are there. A common cause is a corrupted return address on the stack.",
              "PC, bu programa ait komut bulunmayan bir adresi gösteriyor. Gerçek donanımda işlemci orada ne varsa onu çalıştırırdı. Sık görülen sebep, stack'teki dönüş adresinin bozulmasıdır."), v: snap(), stop: true });
      halted = true; break;
    }
    const pc0 = c.pc, next = (pc0 + ins.len) & 0xFFFF, mn = ins.form.mn, t = T2(ins.asm, ins.asm);
    const lenTxt = T2(ins.len + (ins.len > 1 ? " bytes" : " byte"), ins.len + " byte");
    // === ACALL / LCALL: 4 mikro adım (dönüş adresi > PCL stack'e > PCH stack'e > atlama) ===
    if (mn === "ACALL" || mn === "LCALL") {
      const tgt = ins.o.addr, s0 = c.sfr[0x81], s1 = (s0 + 1) & 255, s2 = (s0 + 2) & 255;
      c.pc = next;
      steps.push({ row: ins.row, t, sub: T2("Micro-step 1/4 · Compute the return address", "Mikro adım 1/4 · Dönüş adresinin hesaplanması"), fx: [{ k: "fetch" }, { k: "pcSet", l: "PC + " + ins.len }],
        ops: [T2("PC ← " + h4(pc0) + "h + " + ins.len + " = " + h4(next) + "h", "PC ← " + h4(pc0) + "h + " + ins.len + " = " + h4(next) + "h")],
        n: T2("PC now holds the address of the next instruction: this is the return address.", "PC artık sıradaki komutun adresini tutuyor: bu dönüş adresidir."), v: snap() });
      c.sfr[0x81] = s1; c.ram[s1] = next & 255; known[s1] = 1;
      steps.push({ row: ins.row, t, sub: T2("Micro-step 2/4 · Push PCL", "Mikro adım 2/4 · PCL stack'e yazılıyor"), fx: [{ k: "toRam", from: "pc", row: h2(s1), l: "PCL " + h2(next) + "h" }],
        ops: [T2("SP ← " + h2(s0) + "h + 1 = " + h2(s1) + "h", "SP ← " + h2(s0) + "h + 1 = " + h2(s1) + "h"), T2("RAM[" + h2(s1) + "h] ← PCL = " + h2(next) + "h", "RAM[" + h2(s1) + "h] ← PCL = " + h2(next) + "h")],
        n: T2("The low byte of the return address goes to the stack first.", "Dönüş adresinin önce düşük byte'ı stack'e yazılır."), v: snap() });
      c.sfr[0x81] = s2; c.ram[s2] = next >> 8; known[s2] = 1;
      steps.push({ row: ins.row, t, sub: T2("Micro-step 3/4 · Push PCH", "Mikro adım 3/4 · PCH stack'e yazılıyor"), fx: [{ k: "toRam", from: "pc", row: h2(s2), l: "PCH " + h2(next >> 8) + "h" }],
        ops: [T2("SP ← " + h2(s1) + "h + 1 = " + h2(s2) + "h", "SP ← " + h2(s1) + "h + 1 = " + h2(s2) + "h"), T2("RAM[" + h2(s2) + "h] ← PCH = " + h2(next >> 8) + "h", "RAM[" + h2(s2) + "h] ← PCH = " + h2(next >> 8) + "h")],
        n: T2("The return address " + h4(next) + "h is now on the stack. SP points to its high byte.", "Dönüş adresi " + h4(next) + "h artık stack'te. SP yüksek byte'ını gösteriyor."), v: snap() });
      c.pc = tgt;
      steps.push({ row: ins.row, t, sub: T2("Micro-step 4/4 · Jump to the subroutine", "Mikro adım 4/4 · Alt programa atlama"), fx: [{ k: "pcSet", l: "PC ← " + h4(tgt) + "h" }],
        ops: [T2("PC ← " + h4(tgt) + "h", "PC ← " + h4(tgt) + "h")], n: DESC[mn], v: snap() });
      continue;
    }
    // === RET / RETI: 2 mikro adım (PCH stack'ten > PCL stack'ten) ===
    if (mn === "RET" || mn === "RETI") {
      const s0 = c.sfr[0x81], s1 = (s0 - 1) & 255, s2 = (s0 - 2) & 255, hi = c.ram[s0], lo = c.ram[s1];
      c.sfr[0x81] = s1; c.pc = (hi << 8) | (c.pc & 255);
      steps.push({ row: ins.row, t, sub: T2("Micro-step 1/2 · Pop PCH", "Mikro adım 1/2 · PCH stack'ten okunuyor"), fx: [{ k: "fetch" }, { k: "fromRam", to: "pc", row: h2(s0), l: "PCH " + h2(hi) + "h" }],
        ops: [T2("PCH ← RAM[" + h2(s0) + "h] = " + h2(hi) + "h", "PCH ← RAM[" + h2(s0) + "h] = " + h2(hi) + "h"), T2("SP ← " + h2(s0) + "h − 1 = " + h2(s1) + "h", "SP ← " + h2(s0) + "h − 1 = " + h2(s1) + "h")],
        n: T2("The last byte pushed (PCH) is read first.", "En son yazılan byte (PCH) ilk okunur."), v: snap({ pcl: "--" }) });
      c.sfr[0x81] = s2; c.pc = (hi << 8) | lo;
      steps.push({ row: ins.row, t, sub: T2("Micro-step 2/2 · Pop PCL", "Mikro adım 2/2 · PCL stack'ten okunuyor"), fx: [{ k: "fromRam", to: "pc", row: h2(s1), l: "PCL " + h2(lo) + "h" }],
        ops: [T2("PCL ← RAM[" + h2(s1) + "h] = " + h2(lo) + "h", "PCL ← RAM[" + h2(s1) + "h] = " + h2(lo) + "h"), T2("SP ← " + h2(s1) + "h − 1 = " + h2(s2) + "h", "SP ← " + h2(s1) + "h − 1 = " + h2(s2) + "h"), T2("PC = " + h4(c.pc) + "h", "PC = " + h4(c.pc) + "h")],
        n: T2("Return complete. The RAM cells keep their values; only SP moved down.", "Dönüş tamamlandı. RAM hücreleri silinmez, sadece SP aşağı iner."), v: snap() });
      continue;
    }
    // === Sıradan komut: instructionTable.js'teki işlem çalıştırılır ===
    c.log = []; c.reads = []; c.cond = undefined; c.pswChanged = false;
    const pswBefore = c.sfr[0xD0];
    c.pc = next;
    ins.form.ex(c, ins.o);
    markKnown();
    const jumped = c.pc !== next;
    const ops = [T2("PC ← " + h4(pc0) + "h + " + ins.len + " = " + h4(next) + "h", "PC ← " + h4(pc0) + "h + " + ins.len + " = " + h4(next) + "h")];
    const fx = [{ k: "fetch" }, { k: "pcSet", l: jumped ? "PC ← " + h4(c.pc) + "h" : "PC + " + ins.len }];
    // Yazılan değer A'dan mı geliyor? (veri akışı okunun başlangıcı A kutusu mu, IR mı)
    const srcA = /,A$|,A,/.test(ins.form.spec) || (mn === "PUSH" && ins.o.dir === 0xE0);
    // Bu komutta yapılan her yazma: "İşlemcinin İçinde Olanlar" satırı + veri akışı oku
    c.log.forEach(l => {
      if (l.t === "ram") {
        const bank = l.a < 32 && (l.a & 0xF8) === bankBase(c) ? " (R" + (l.a & 7) + ")" : "";
        ops.push(T2("RAM[" + h2(l.a) + "h]" + bank + " ← " + h2(l.v) + "h", "RAM[" + h2(l.a) + "h]" + bank + " ← " + h2(l.v) + "h"));
        if (l.a < 128) fx.push({ k: "toRam", from: srcA ? "a" : "ir", row: h2(l.a), l: h2(l.v) + "h" });
      } else {
        const nm = SFR_NAME[l.a] || h2(l.a) + "h";
        if (l.a === 0xE0) {
          ops.push(T2("A ← " + h2(l.v) + "h", "A ← " + h2(l.v) + "h"));
          const ra = c.reads.find(x => x < 128);
          fx.push(ra !== undefined ? { k: "fromRam", to: "a", row: h2(ra), l: h2(l.v) + "h" } : { k: "bus", from: "ir", to: "a", l: h2(l.v) + "h" });
        } else {
          ops.push(T2(nm + " ← " + h2(l.v) + "h", nm + " ← " + h2(l.v) + "h"));
          if (PORTS[l.a]) { c.port = l.a; fx.push({ k: "bus", from: srcA ? "a" : "ir", to: "p1", l: h2(l.v) + "h" }); }
        }
      }
    });
    if (c.sfr[0xD0] !== pswBefore && (c.sfr[0xD0] & 0xFE) !== (pswBefore & 0xFE)) ops.push(T2("PSW ← " + h2(c.sfr[0xD0]) + "h (CY = " + CY(c) + ")", "PSW ← " + h2(c.sfr[0xD0]) + "h (CY = " + CY(c) + ")"));
    if (c.cond !== undefined) ops.push(c.cond ? T2("Condition true > jump to " + h4(c.pc) + "h", "Koşul doğru > " + h4(c.pc) + "h adresine atla") : T2("Condition false > continue at " + h4(next) + "h", "Koşul yanlış > " + h4(next) + "h ile devam"));
    else if (jumped) ops.push(T2("PC ← " + h4(c.pc) + "h (jump)", "PC ← " + h4(c.pc) + "h (atlama)"));
    // Kendine atlayan komut (SJMP $): programın sonu
    const self = jumped && c.pc === pc0 && c.cond === undefined;
    steps.push({ row: ins.row, t, sub: lenTxt, fx, ops,
      n: self ? T2("The instruction jumps to itself, so the program stays here forever (end of program).", "Komut kendisine atlıyor, program burada sonsuza kadar bekler (programın sonu).") : (DESC[mn] || T2("", "")), v: snap() });
    if (self) { halted = true; break; }
  }
  // Adım sınırına ulaşıldıysa son adıma açıklama eklenir
  if (!halted) {
    const last = steps[steps.length - 1];
    last.n = T2("Step limit (" + limit + ") reached. The program may be in an endless loop.", "Adım sınırına (" + limit + ") ulaşıldı. Program sonsuz bir döngüde olabilir.");
    last.stop = true;
  }
  return steps;
}

