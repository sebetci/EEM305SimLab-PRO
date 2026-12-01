/**
 * @file        src/js/emulator/runner.js
 * @summary     Canlı çalışma motoru: derlenmiş programı komut komut çalıştırır ve her adımın tam durum kopyasını saklar.
 * @description Program reset durumundan başlatılır. {@link createEngine} bir motor döndürür; her `step()` çağrısı bir komut
 *              (ya da bir kesme yanıtı) işletir ve adım listesine ({@link Step}) ekler. Simülasyon ekranı bu listeyi gezer;
 *              "Geri" düğmesi komutu tersine işletmez, önceki kopyayı gösterir. Listenin sonuna gelince yeni adımlar
 *              istenildiği kadar üretilir (adım sınırı yoktur; bellek için yalnızca son {@link ENGINE_WINDOW} adım saklanır).
 *
 *              - Her adımda işlemcinin bağımsız bir kopyası (`s.cpu`) saklanır. Kullanıcı geçmiş bir adımda pin girişi
 *                verir, kesme tetikler, ADC işaretini ya da saati değiştirirse `restore(i)` o adıma döner, sonraki adımları
 *                siler ve program oradan yeni koşullarla yeniden çalışır.
 *              - `ACALL`/`LCALL` 4, `RET`/`RETI` 2 mikro adıma bölünür; diğer komutlar tek adımdır.
 *              - Bir komut bitince sırasıyla: DAC/PWM register yazmaları işlenir, ADC başlatma (SCONV/CCONV) kontrol edilir,
 *                timer'lar komutun cycle sayısı kadar ilerler, ADC dönüşümü ilerler, zaman eklenir, pinler örneklenir
 *                (dış kesmeler, sayaç girişleri). Sonraki komuttan önce bekleyen kesme varsa kesme yanıtı yapılır.
 *              - Durma: kendine atlayan komut (`SJMP $`) kesmeler kapalıyken, ya da komut olmayan bir adrese gelen PC.
 *                Kesmeler açıkken `SJMP $` bir bekleme döngüsüdür; program durmaz.
 *
 *              Dışarıya `A51.createEngine` ve (uyumluluk için) `A51.run` olarak açılır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/** Bellekte tutulan en fazla adım sayısı; aşılınca en eski 1000 adım silinir. @type {number} */
const ENGINE_WINDOW = 6000;

/**
 * Bir program için canlı çalışma motoru oluşturur.
 * @param {AsmResult} asmRes - `assemble()` sonucu; satırlarda `row` (flash tablosu satırı) alanı dolu olmalıdır.
 * @param {{signal?: function(number, number): number}} [opts] - signal(kanal, saniye) → ADC giriş gerilimi (V).
 * @returns {Object} Motor: `steps`, `events`, `base`, `done`, `step()`, `restore(i)`, `cpu`.
 */
function createEngine(asmRes, opts) {
  opts = opts || {};
  const code = new Uint8Array(65536);
  const at = {};   // adres > o adresteki komut satırı
  asmRes.items.forEach(it => { it.bytes.forEach((b, i) => code[(it.addr + i) & 0xFFFF] = b); if (it.form) at[it.addr] = it; });
  let c = createCpu(code);
  // known[a] = 1 > RAM[a] program tarafından yazıldı (yazılmamış hücreler "??" gösterilir)
  let known = new Uint8Array(256);
  const eng = { steps: [], events: [], base: 0, done: false, get cpu() { return c; }, step, restore, mutate, signal: opts.signal };
  const steps = eng.steps;

  /**
   * İşlemcinin o anki durumunun ekran kopyası.
   * @param {Object<string, string>} [over]
   * @returns {StepState}
   */
  const snap = over => {
    let a = c.sfr[0xE0], p = 0; while (a) { p ^= a & 1; a >>= 1; } c.sfr[0xD0] = (c.sfr[0xD0] & 0xFE) | p;
    const v = { pch: h2(c.pc >> 8), pcl: h2(c.pc), sp: h2(c.sfr[0x81]), a: h2(c.sfr[0xE0]), b: h2(c.sfr[0xF0]), psw: h2(c.sfr[0xD0]),
      dptr: h2(c.sfr[0x83]) + h2(c.sfr[0x82]), cy: String(CY(c)), port: PORTS[c.port], pv: h2(c.sfr[c.port]), spBase: c.spBase, bank: bankBase(c),
      cyc: c.cyc, t: c.timeUs };
    for (let i = 0; i < 128; i++) v["m" + h2(i)] = known[i] ? h2(c.ram[i]) : "??";
    Object.assign(v, over || {});
    v.regs = captureRegisters(c, v);
    return v;
  };

  /**
   * Adımı listeye ekler: ekran kopyası, süre ve işlemci kopyası ile.
   * @param {Step} s
   * @param {number} dt - Adımın simülasyon süresi (µs).
   * @param {Object} [over] - snap() ezmeleri.
   */
  const push = (s, dt, over) => {
    s.v = snap(over); s.dt = dt; s.cpu = cloneCpu(c); s.known = known.slice();
    const idx = eng.base + steps.length;
    c.events.forEach(e => { e.idx = idx; eng.events.push(e); });
    c.events = [];
    steps.push(s);
    if (steps.length > ENGINE_WINDOW) { steps.splice(0, 1000); eng.base += 1000; }
    if (eng.events.length > 20000) eng.events.splice(0, eng.events.length - 20000);
  };

  /**
   * Komut bittikten sonra çevre birimlerini n cycle ilerletir.
   * @param {number} n - Cycle.
   * @param {Set<number>} wrote - Komutun yazdığı SFR adresleri.
   * @param {string} mn - Komut adı (RETI sonrası kesme bekletmesi için).
   * @returns {Bilingual[]} "İşlemcinin İçinde Olanlar"a eklenecek notlar.
   */
  const after = (n, wrote, mn) => {
    c.log = [];
    if (coreOf().aduc) {
      if (wrote.has(0xAE)) { c.pwm.startUs = c.timeUs; c.log.push({ t: "note", m: T2("PWMCON written: PWM counter reset", "PWMCON yazıldı: PWM sayacı sıfırlandı") }); }
      dacUpdate(c, wrote);
      adcCheckStart(c);
    }
    tickTimers(c, n);
    const us = n * cycleUs();
    if (coreOf().aduc) adcTick(c, us, eng.signal);
    c.cyc += n; c.timeUs += us;
    samplePins(c);
    c.irqBlock = mn === "RETI" || wrote.has(0xA8) || wrote.has(0xB8);
    const notes = c.log.filter(l => l.t === "note").map(l => l.m);
    c.log = [];
    notes.unshift(T2(n + " cycle × " + coreOf().clocksPerCycle + " clock = " + fmtUs(us).en + " · total " + c.cyc + " cycle, " + fmtUs(c.timeUs).en,
                     n + " cycle × " + coreOf().clocksPerCycle + " saat = " + fmtUs(us).tr + " · toplam " + c.cyc + " cycle, " + fmtUs(c.timeUs).tr));
    return notes;
  };

  // Bu komutta yazılan RAM hücrelerini "bilinen" olarak işaretler
  const markKnown = () => c.log.forEach(l => { if (l.t === "ram" && l.a < 128) known[l.a] = 1; });

  c.p3Prev = pinLevel(c, 0xB0); c.p1Prev = pinLevel(c, 0x90);
  push({ row: -1, t: T2("Reset", "Reset"), sub: T2("Power-on / reset state", "Güç verme / reset durumu"), fx: [],
    ops: [T2("PC = 0000h (reset vector)", "PC = 0000h (reset vektörü)"), T2("SP = 07h, A = 00h, P0–P3 = FFh", "SP = 07h, A = 00h, P0–P3 = FFh"),
          T2("Port latches = FFh: every pin can be used as an input", "Port latch'leri = FFh: bütün pinler giriş olarak kullanılabilir"),
          T2("Timers stopped, interrupts disabled (TMOD = TCON = IE = 00h); cycle counter = 0", "Timer'lar durur, kesmeler kapalı (TMOD = TCON = IE = 00h); cycle sayacı = 0")]
      .concat(coreOf().aduc ? [T2("ADuC841: ADCCON1 = 40h (ADC off), DACCON = 04h (DACs off), PWMCON = 00h (PWM off); P1 is an input port",
                                 "ADuC841: ADCCON1 = 40h (ADC kapalı), DACCON = 04h (DAC'lar kapalı), PWMCON = 00h (PWM kapalı); P1 giriş portudur")] : []),
    n: T2("Execution always starts at 0000h. Internal RAM contents are undefined after power-on (??).", "Program her zaman 0000h'den başlar. Güç verildiğinde dahili RAM içeriği belirsizdir (??)."), stop: false }, 0);

  /**
   * Bir komut (ya da kesme yanıtı) işletir ve adım(lar) ekler.
   * @returns {boolean} Program durduysa false.
   */
  function step() {
    if (eng.done) return false;
    // === Kesme yanıtı: bekleyen kesme varsa sıradaki komut yerine donanım bir LCALL yapar ===
    const irq = pendingIrq(c);
    if (irq) {
      const sp0 = c.sfr[0x81], r = enterIrq(c, irq);
      known[r.s1] = 1; known[r.s2] = 1;
      const n = coreOf().irqCycles, notes = after(n, new Set(), "");
      const lv = r.level ? T2("high", "yüksek") : T2("low", "düşük");
      push({ row: -1, t: T2("Interrupt: " + irq.id, "Kesme: " + irq.id), sub: T2("vector " + h4(irq.vec) + "h · " + n + " cycle", "vektör " + h4(irq.vec) + "h · " + n + " cycle"),
        fx: [{ k: "toRam", from: "pc", row: h2(r.s1), l: "PCL " + h2(r.ret) + "h" }, { k: "toRam", from: "pc", row: h2(r.s2), l: "PCH " + h2(r.ret >> 8) + "h" }, { k: "pcSet", l: "PC ← " + h4(irq.vec) + "h" }],
        ops: [T2("Interrupt request accepted: " + irq.id + " (" + irq.name.en + "), priority " + lv.en, "Kesme isteği kabul edildi: " + irq.id + " (" + irq.name.tr + "), öncelik " + lv.tr),
              T2("SP ← " + h2(sp0) + "h + 1, RAM[" + h2(r.s1) + "h] ← PCL = " + h2(r.ret) + "h", "SP ← " + h2(sp0) + "h + 1, RAM[" + h2(r.s1) + "h] ← PCL = " + h2(r.ret) + "h"),
              T2("SP ← " + h2(r.s2) + "h, RAM[" + h2(r.s2) + "h] ← PCH = " + h2(r.ret >> 8) + "h", "SP ← " + h2(r.s2) + "h, RAM[" + h2(r.s2) + "h] ← PCH = " + h2(r.ret >> 8) + "h"),
              T2("PC ← " + h4(irq.vec) + "h (interrupt vector)", "PC ← " + h4(irq.vec) + "h (kesme vektörü)"),
              irq.autoClear ? T2(irq.id + " flag cleared by hardware", irq.id + " bayrağı donanımca silindi") : T2(irq.id + " flags are NOT cleared by hardware: clear them in the ISR", irq.id + " bayrakları donanımca SİLİNMEZ: kesme alt programında silin")].concat(notes),
        n: T2("Between two instructions the CPU found an enabled interrupt request. Like an LCALL done by hardware, the return address (" + h4(r.ret) + "h) goes to the stack and execution continues at the vector. RETI returns to " + h4(r.ret) + "h.",
              "İki komut arasında işlemci izinli bir kesme isteği buldu. Donanımın yaptığı bir LCALL gibi dönüş adresi (" + h4(r.ret) + "h) stack'e yazılır ve program vektörden devam eder. RETI " + h4(r.ret) + "h'ye döner.") }, n * cycleUs());
      return true;
    }
    const ins = at[c.pc];
    if (!ins) {
      push({ row: -1, t: T2("Stopped", "Durdu"), sub: T2("No instruction at PC", "PC'de komut yok"), fx: [], ops: [T2("PC = " + h4(c.pc) + "h", "PC = " + h4(c.pc) + "h")],
        n: T2("PC points to an address that holds no instruction of this program. On real hardware the CPU would execute whatever bytes are there. A common cause is a corrupted return address on the stack.",
              "PC, bu programa ait komut bulunmayan bir adresi gösteriyor. Gerçek donanımda işlemci orada ne varsa onu çalıştırırdı. Sık görülen sebep, stack'teki dönüş adresinin bozulmasıdır."), stop: true }, 0);
      eng.done = true;
      return false;
    }
    const pc0 = c.pc, next = (pc0 + ins.len) & 0xFFFF, mn = ins.form.mn, t = T2(ins.asm, ins.asm), n = cyclesOf(ins.form), dtAll = n * cycleUs();
    const lenTxt = T2(ins.len + (ins.len > 1 ? " bytes" : " byte"), ins.len + " byte");
    // === ACALL / LCALL: 4 mikro adım (dönüş adresi > PCL stack'e > PCH stack'e > atlama) ===
    if (mn === "ACALL" || mn === "LCALL") {
      const tgt = ins.o.addr, s0 = c.sfr[0x81], s1 = (s0 + 1) & 255, s2 = (s0 + 2) & 255;
      c.pc = next;
      push({ row: ins.row, t, sub: T2("Micro-step 1/4 · Compute the return address", "Mikro adım 1/4 · Dönüş adresinin hesaplanması"), fx: [{ k: "fetch" }, { k: "pcSet", l: "PC + " + ins.len }],
        ops: [T2("PC ← " + h4(pc0) + "h + " + ins.len + " = " + h4(next) + "h", "PC ← " + h4(pc0) + "h + " + ins.len + " = " + h4(next) + "h")],
        n: T2("PC now holds the address of the next instruction: this is the return address.", "PC artık sıradaki komutun adresini tutuyor: bu dönüş adresidir.") }, dtAll / 4);
      c.sfr[0x81] = s1; c.ram[s1] = next & 255; known[s1] = 1;
      push({ row: ins.row, t, sub: T2("Micro-step 2/4 · Push PCL", "Mikro adım 2/4 · PCL stack'e yazılıyor"), fx: [{ k: "toRam", from: "pc", row: h2(s1), l: "PCL " + h2(next) + "h" }],
        ops: [T2("SP ← " + h2(s0) + "h + 1 = " + h2(s1) + "h", "SP ← " + h2(s0) + "h + 1 = " + h2(s1) + "h"), T2("RAM[" + h2(s1) + "h] ← PCL = " + h2(next) + "h", "RAM[" + h2(s1) + "h] ← PCL = " + h2(next) + "h")],
        n: T2("The low byte of the return address goes to the stack first.", "Dönüş adresinin önce düşük byte'ı stack'e yazılır.") }, dtAll / 4);
      c.sfr[0x81] = s2; c.ram[s2] = next >> 8; known[s2] = 1;
      push({ row: ins.row, t, sub: T2("Micro-step 3/4 · Push PCH", "Mikro adım 3/4 · PCH stack'e yazılıyor"), fx: [{ k: "toRam", from: "pc", row: h2(s2), l: "PCH " + h2(next >> 8) + "h" }],
        ops: [T2("SP ← " + h2(s1) + "h + 1 = " + h2(s2) + "h", "SP ← " + h2(s1) + "h + 1 = " + h2(s2) + "h"), T2("RAM[" + h2(s2) + "h] ← PCH = " + h2(next >> 8) + "h", "RAM[" + h2(s2) + "h] ← PCH = " + h2(next >> 8) + "h")],
        n: T2("The return address " + h4(next) + "h is now on the stack. SP points to its high byte.", "Dönüş adresi " + h4(next) + "h artık stack'te. SP yüksek byte'ını gösteriyor.") }, dtAll / 4);
      c.pc = tgt;
      const notes = after(n, new Set([0x81]), mn);
      push({ row: ins.row, t, sub: T2("Micro-step 4/4 · Jump to the subroutine · " + n + " cycle", "Mikro adım 4/4 · Alt programa atlama · " + n + " cycle"), fx: [{ k: "pcSet", l: "PC ← " + h4(tgt) + "h" }],
        ops: [T2("PC ← " + h4(tgt) + "h", "PC ← " + h4(tgt) + "h")].concat(notes), n: DESC[mn] }, dtAll / 4);
      return true;
    }
    // === RET / RETI: 2 mikro adım (PCH stack'ten > PCL stack'ten) ===
    if (mn === "RET" || mn === "RETI") {
      const s0 = c.sfr[0x81], s1 = (s0 - 1) & 255, s2 = (s0 - 2) & 255, hi = c.ram[s0], lo = c.ram[s1];
      c.sfr[0x81] = s1; c.pc = (hi << 8) | (c.pc & 255);
      push({ row: ins.row, t, sub: T2("Micro-step 1/2 · Pop PCH", "Mikro adım 1/2 · PCH stack'ten okunuyor"), fx: [{ k: "fetch" }, { k: "fromRam", to: "pc", row: h2(s0), l: "PCH " + h2(hi) + "h" }],
        ops: [T2("PCH ← RAM[" + h2(s0) + "h] = " + h2(hi) + "h", "PCH ← RAM[" + h2(s0) + "h] = " + h2(hi) + "h"), T2("SP ← " + h2(s0) + "h − 1 = " + h2(s1) + "h", "SP ← " + h2(s0) + "h − 1 = " + h2(s1) + "h")],
        n: T2("The last byte pushed (PCH) is read first.", "En son yazılan byte (PCH) ilk okunur.") }, dtAll / 2, { pcl: "--" });
      c.sfr[0x81] = s2; c.pc = (hi << 8) | lo;
      const ops = [T2("PCL ← RAM[" + h2(s1) + "h] = " + h2(lo) + "h", "PCL ← RAM[" + h2(s1) + "h] = " + h2(lo) + "h"), T2("SP ← " + h2(s1) + "h − 1 = " + h2(s2) + "h", "SP ← " + h2(s1) + "h − 1 = " + h2(s2) + "h"), T2("PC = " + h4(c.pc) + "h", "PC = " + h4(c.pc) + "h")];
      if (mn === "RETI") {
        const l = c.isr.pop();
        ops.push(l === undefined ? T2("No interrupt was running: RETI acted like RET", "Çalışan kesme yoktu: RETI bir RET gibi davrandı")
                                 : T2("Interrupt priority level released (" + (l ? "high" : "low") + "); one more instruction runs before the next interrupt", "Kesme öncelik seviyesi serbest bırakıldı (" + (l ? "yüksek" : "düşük") + "); sonraki kesmeden önce bir komut daha çalışır"));
      }
      const notes = after(n, new Set([0x81]), mn);
      push({ row: ins.row, t, sub: T2("Micro-step 2/2 · Pop PCL · " + n + " cycle", "Mikro adım 2/2 · PCL stack'ten okunuyor · " + n + " cycle"), fx: [{ k: "fromRam", to: "pc", row: h2(s1), l: "PCL " + h2(lo) + "h" }],
        ops: ops.concat(notes),
        n: mn === "RETI" ? T2("Return from interrupt complete. The interrupted program continues where it was.", "Kesmeden dönüş tamamlandı. Kesilen program kaldığı yerden devam eder.")
                         : T2("Return complete. The RAM cells keep their values; only SP moved down.", "Dönüş tamamlandı. RAM hücreleri silinmez, sadece SP aşağı iner.") }, dtAll / 2);
      return true;
    }
    // === Sıradan komut: instructionTable.js'teki işlem çalıştırılır ===
    c.log = []; c.reads = []; c.cond = undefined; c.pswChanged = false;
    const pswBefore = c.sfr[0xD0];
    c.pc = next;
    c.rmw = ins.form.rmw;
    ins.form.ex(c, ins.o);
    c.rmw = false;
    markKnown();
    const jumped = c.pc !== next;
    const ops = [T2("PC ← " + h4(pc0) + "h + " + ins.len + " = " + h4(next) + "h", "PC ← " + h4(pc0) + "h + " + ins.len + " = " + h4(next) + "h")];
    const fx = [{ k: "fetch" }, { k: "pcSet", l: jumped ? "PC ← " + h4(c.pc) + "h" : "PC + " + ins.len }];
    const srcA = /,A$|,A,/.test(ins.form.spec) || (mn === "PUSH" && ins.o.dir === 0xE0);
    const pinRead = c.log.find(l => l.t === "pin");
    const wrote = new Set(c.log.filter(l => l.t === "sfr").map(l => l.a));
    c.log.forEach(l => {
      if (l.t === "pin") {
        const nm = PORTS[l.a];
        ops.push(T2(nm + " pins read: latch " + b8(l.latch) + " AND input " + b8(l.ext) + " = " + b8(l.v) + " (" + h2(l.v) + "h)",
                    nm + " pinleri okunur: latch " + b8(l.latch) + " AND dış giriş " + b8(l.ext) + " = " + b8(l.v) + " (" + h2(l.v) + "h)"));
      } else if (l.t === "latch") {
        const nm = PORTS[l.a];
        ops.push(T2(nm + " latch read = " + b8(l.v) + " (read-modify-write: latch, not pins)", nm + " latch'i okunur = " + b8(l.v) + " (oku-değiştir-yaz: pinler değil latch)"));
      } else if (l.t === "ram") {
        const bank = l.a < 32 && (l.a & 0xF8) === bankBase(c) ? " (R" + (l.a & 7) + ")" : "";
        ops.push(T2("RAM[" + h2(l.a) + "h]" + bank + " ← " + h2(l.v) + "h", "RAM[" + h2(l.a) + "h]" + bank + " ← " + h2(l.v) + "h"));
        if (l.a < 128) fx.push({ k: "toRam", from: srcA ? "a" : "ir", row: h2(l.a), l: h2(l.v) + "h" });
      } else if (l.t === "sfr") {
        const nm = SFR_NAME[l.a] || h2(l.a) + "h";
        if (l.a === 0xE0) {
          ops.push(T2("A ← " + h2(l.v) + "h", "A ← " + h2(l.v) + "h"));
          const ra = c.reads.find(x => x < 128);
          if (pinRead) c.port = pinRead.a;
          fx.push(pinRead ? { k: "bus", from: "p1", to: "a", l: h2(l.v) + "h" } : ra !== undefined ? { k: "fromRam", to: "a", row: h2(ra), l: h2(l.v) + "h" } : { k: "bus", from: "ir", to: "a", l: h2(l.v) + "h" });
        } else {
          ops.push(T2(nm + " ← " + h2(l.v) + "h", nm + " ← " + h2(l.v) + "h"));
          if (PORTS[l.a]) {
            c.port = l.a;
            fx.push({ k: "bus", from: srcA ? "a" : "ir", to: "p1", l: h2(l.v) + "h" });
            ops.push(portBitChanges(PORTS[l.a], l.old, l.v));
          }
        }
      }
    });
    if (c.sfr[0xD0] !== pswBefore && (c.sfr[0xD0] & 0xFE) !== (pswBefore & 0xFE)) ops.push(T2("PSW ← " + h2(c.sfr[0xD0]) + "h (CY = " + CY(c) + ")", "PSW ← " + h2(c.sfr[0xD0]) + "h (CY = " + CY(c) + ")"));
    if (c.cond !== undefined) ops.push(c.cond ? T2("Condition true > jump to " + h4(c.pc) + "h", "Koşul doğru > " + h4(c.pc) + "h adresine atla") : T2("Condition false > continue at " + h4(next) + "h", "Koşul yanlış > " + h4(next) + "h ile devam"));
    else if (jumped) ops.push(T2("PC ← " + h4(c.pc) + "h (jump)", "PC ← " + h4(c.pc) + "h (atlama)"));
    const self = jumped && c.pc === pc0 && c.cond === undefined;
    const notes = after(n, wrote, mn);
    const halt = self && !irqEnabled(c);
    push({ row: ins.row, t, sub: T2(lenTxt.en + " · " + n + " cycle", lenTxt.tr + " · " + n + " cycle"), fx, ops: ops.concat(notes),
      n: halt ? T2("The instruction jumps to itself, so the program stays here forever (end of program).", "Komut kendisine atlıyor, program burada sonsuza kadar bekler (programın sonu).")
         : self ? T2("The instruction jumps to itself; interrupts are enabled, so the CPU waits here for an interrupt.", "Komut kendisine atlıyor; kesmeler açık olduğu için işlemci burada kesme bekler.")
         : (DESC[mn] || T2("", "")), stop: halt }, dtAll);
    if (halt) eng.done = true;
    return !halt;
  }

  /**
   * i. adıma (dizideki sıra) döner: sonraki adımları ve olayları siler, işlemciyi o adımın kopyasından yükler.
   * @param {number} i
   * @returns {void}
   */
  function restore(i) {
    i = Math.max(0, Math.min(i, steps.length - 1));
    steps.length = i + 1;
    c = cloneCpu(steps[i].cpu); known = steps[i].known.slice();
    eng.done = !!steps[i].stop;
    const lim = eng.base + i;
    while (eng.events.length && eng.events[eng.events.length - 1].idx > lim) eng.events.pop();
  }

  /**
   * i. adımda dış bir olay uygular (pin girişi, elle kesme tetikleme …): o adıma döner (sonrası silinir), fn ile işlemciyi
   * değiştirir, pinleri örnekler ve olayın açıklamasını o adımın "İşlemcinin İçinde Olanlar" listesine ekler.
   * @param {number} i - Adım (dizideki sıra).
   * @param {function(Cpu): void} fn
   * @param {Bilingual} what - Olayın açıklaması.
   * @returns {void}
   */
  function mutate(i, fn, what) {
    restore(i);
    c.log = [];
    fn(c);
    samplePins(c);
    const notes = c.log.filter(l => l.t === "note").map(l => l.m);
    c.log = [];
    const s = steps[steps.length - 1];
    s.ops = s.ops.concat([T2("● External event: " + what.en, "● Dış olay: " + what.tr)], notes);
    s.cpu = cloneCpu(c);
    if (s.v.pcl !== "--") s.v = snap();
    if (s.stop && irqEnabled(c)) { s.stop = false; eng.done = false; }
  }

  return eng;
}

/**
 * Derlenmiş programı en fazla `limit` adım çalıştırıp adım listesini döndürür (eski arayüz; testler ve uyumluluk).
 * @param {AsmResult} asmRes
 * @param {number} limit
 * @returns {Step[]}
 */
function run(asmRes, limit) {
  const e = createEngine(asmRes);
  while (!e.done && e.steps.length < limit) e.step();
  const steps = e.steps.slice(0, limit);
  if (!e.done) {
    const last = steps[steps.length - 1];
    last.n = T2("Step limit (" + limit + ") reached. The program may be in an endless loop.", "Adım sınırına (" + limit + ") ulaşıldı. Program sonsuz bir döngüde olabilir.");
    last.stop = true;
  }
  return steps;
}

/**
 * Süreyi okunur iki dilli metne çevirir (ns, µs, ms, s).
 * @param {number} us - Mikrosaniye.
 * @returns {Bilingual}
 */
function fmtUs(us) {
  const [v, u] = us < 1 ? [us * 1000, "ns"] : us < 1000 ? [us, "µs"] : us < 1e6 ? [us / 1000, "ms"] : [us / 1e6, "s"];
  const s = String(+v.toFixed(3));
  return T2(s + " " + u, s.replace(".", ",") + " " + u);
}

/**
 * Bir port latch'inin değişen bitlerini tek tek yazan iki dilli satır (ör. "P1: 0000 0001 > 0000 0101 · P1.2: 0→1").
 * @param {string} name - Port adı (ör. "P1").
 * @param {number} old - Eski latch değeri.
 * @param {number} neu - Yeni latch değeri.
 * @returns {Bilingual}
 */
function portBitChanges(name, old, neu) {
  const diff = (old ^ neu) & 255, bits = [];
  for (let b = 7; b >= 0; b--) if (diff >> b & 1) bits.push(name + "." + b + ": " + (old >> b & 1) + "→" + (neu >> b & 1));
  return diff ? T2(name + " bits: " + b8(old) + " → " + b8(neu) + " · " + bits.join(", "), name + " bitleri: " + b8(old) + " → " + b8(neu) + " · " + bits.join(", "))
              : T2(name + " bits: " + b8(neu) + " (no bit changed)", name + " bitleri: " + b8(neu) + " (hiçbir bit değişmedi)");
}
