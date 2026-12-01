/**
 * @file        src/js/sim/registers.js
 * @summary     8051 register kataloğu ve simülasyon ekranındaki "İzlenen" register şeridi.
 * @description Bu dosya üç iş yapar:
 *                1. {@link REGISTERS} / {@link REGISTER_GROUPS}: 8051'in 38 register'ının listesi.
 *                   Ayarlar › Register'lar sekmesi bu listeden çizilir.
 *                2. {@link demoRegisters}: emülatör kullanmayan "Alt Program Çağrıları" simülasyonu için
 *                   register değer listesi üretir (Code Lab'da liste emulator/registerSnapshot.js'de üretilir).
 *                3. {@link renderWatchBar}: simülasyon ekranındaki "İzlenen" şeridini çizer.
 *
 *              Veri akışı:
 *
 *                  Ayarlar › Register'lar (onay kutuları) > settings.watchRegs > renderWatchBar > v.regs[id]
 *
 *              Register id'leri ÜÇ yerde aynı olmalıdır: bu dosyadaki {@link REGISTERS} ve
 *              {@link demoRegisters}, ayrıca emulator/registerSnapshot.js > `captureRegisters`.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Register listesindeki tek bir kayıt.
 * @typedef  {Object} RegisterInfo
 * @property {string} id           `v.regs` içindeki anahtar (ör. `"PSW"`, `"R0"`).
 * @property {string} group        {@link REGISTER_GROUPS} içindeki grup kimliği.
 * @property {?string} addr        SFR adresi (hex metin, ör. `"D0"`); SFR olmayanlarda `null` (PC, R0–R7, bayraklar).
 * @property {number} bits         Genişlik: 1, 8 ya da 16.
 * @property {string} reset        Reset sonrası değer (bilgi amaçlı).
 * @property {Bilingual} desc      Kısa açıklama.
 * @property {?string[]} fields    Bit adları, 7. bitten 0. bite (yalnızca alanlı register'larda).
 */

/**
 * Ayarlar › Register'lar sekmesindeki gruplar (sırasıyla).
 * @type {Array<{id: string, title: Bilingual}>}
 */
const REGISTER_GROUPS = [
  { id: "core", title: T2("Core Registers", "Temel Register'lar") },
  { id: "flags", title: T2("PSW Flags", "PSW Bayrakları") },
  { id: "bank", title: T2("Register Bank (R0–R7)", "Register Bankı (R0–R7)") },
  { id: "ports", title: T2("I/O Ports", "G/Ç Portları") },
  { id: "timers", title: T2("Timer / Counter", "Timer / Counter") },
  { id: "intr", title: T2("Interrupt Control", "Kesme Kontrolü") },
  { id: "serial", title: T2("Serial Port", "Seri Port") },
  { id: "power", title: T2("Power Control", "Güç Kontrolü") }
];

/**
 * Bir {@link RegisterInfo} kaydı oluşturur (listeyi kısa yazmak için).
 * @param {string} id
 * @param {string} group
 * @param {?string} addr
 * @param {number} bits
 * @param {string} reset
 * @param {Bilingual} desc
 * @param {string[]} [fields]
 * @returns {RegisterInfo}
 */
const R = (id, group, addr, bits, reset, desc, fields) => ({ id, group, addr, bits, reset, desc, fields: fields || null });
/**
 * 8051'in izlenebilen bütün register'ları (Ayarlar sayfasındaki sırayla).
 * @type {RegisterInfo[]}
 */
const REGISTERS = [
  // Temel register'lar
  R("PC", "core", null, 16, "0000", T2("Program counter: address of the next instruction to fetch.", "Program sayacı: okunacak sıradaki komutun adresi.")),
  R("A", "core", "E0", 8, "00", T2("Accumulator (ACC): operand and result of most arithmetic and logic instructions.", "Akümülatör (ACC): aritmetik ve mantık komutlarının çoğunun operandı ve sonucu.")),
  R("B", "core", "F0", 8, "00", T2("B register: used by MUL AB and DIV AB, otherwise a general-purpose register.", "B register'ı: MUL AB ve DIV AB'de kullanılır, diğer durumlarda genel amaçlıdır.")),
  R("PSW", "core", "D0", 8, "00", T2("Program status word: flags and register-bank select.", "Program durum sözcüğü: bayraklar ve register bankı seçimi."), ["CY", "AC", "F0", "RS1", "RS0", "OV", "–", "P"]),
  R("SP", "core", "81", 8, "07", T2("Stack pointer: address of the top of the stack in internal RAM.", "Stack pointer: dahili RAM'deki stack tepesinin adresi.")),
  R("DPTR", "core", null, 16, "0000", T2("Data pointer (DPH:DPL): 16-bit address for MOVC and JMP @A+DPTR.", "Veri işaretçisi (DPH:DPL): MOVC ve JMP @A+DPTR için 16 bit adres.")),
  R("DPH", "core", "83", 8, "00", T2("High byte of DPTR.", "DPTR'nin yüksek byte'ı.")),
  R("DPL", "core", "82", 8, "00", T2("Low byte of DPTR.", "DPTR'nin düşük byte'ı.")),
  // PSW bayrakları
  R("CY", "flags", null, 1, "0", T2("Carry flag (PSW.7): carry/borrow of the last arithmetic operation; also the Boolean accumulator.", "Elde bayrağı (PSW.7): son aritmetik işlemin eldesi/borcu; bit işlemlerinde akümülatör.")),
  R("AC", "flags", null, 1, "0", T2("Auxiliary carry (PSW.6): carry out of bit 3, used for BCD.", "Yardımcı elde (PSW.6): 3. bitten taşma, BCD işlemlerinde kullanılır.")),
  R("F0", "flags", null, 1, "0", T2("User flag 0 (PSW.5).", "Kullanıcı bayrağı 0 (PSW.5).")),
  R("RS1", "flags", null, 1, "0", T2("Register-bank select bit 1 (PSW.4).", "Register bankı seçim biti 1 (PSW.4).")),
  R("RS0", "flags", null, 1, "0", T2("Register-bank select bit 0 (PSW.3).", "Register bankı seçim biti 0 (PSW.3).")),
  R("OV", "flags", null, 1, "0", T2("Overflow flag (PSW.2): signed overflow, or MUL/DIV result status.", "Taşma bayrağı (PSW.2): işaretli taşma ya da MUL/DIV sonuç durumu.")),
  R("P", "flags", null, 1, "0", T2("Parity flag (PSW.0): 1 if A holds an odd number of 1 bits.", "Parite bayrağı (PSW.0): A'daki 1 sayısı tekse 1 olur.")),
  // Register bankı (aktif bank)
  ...[0, 1, 2, 3, 4, 5, 6, 7].map(n => R("R" + n, "bank", null, 8, "??", T2("R" + n + " of the active bank (RAM address = bank × 8 + " + n + ").", "Aktif bankın R" + n + " register'ı (RAM adresi = bank × 8 + " + n + ")."))),
  // Portlar
  ...[["P0", "80"], ["P1", "90"], ["P2", "A0"], ["P3", "B0"]].map(([id, a]) => R(id, "ports", a, 8, "FF", T2("Port " + id[1] + " latch.", "Port " + id[1] + " tutucusu (latch)."))),
  // Timer / Counter
  R("TMOD", "timers", "89", 8, "00", T2("Timer mode: GATE, C/T and mode bits for Timer 1 (upper nibble) and Timer 0 (lower nibble).", "Timer modu: Timer 1 (üst 4 bit) ve Timer 0 (alt 4 bit) için GATE, C/T ve mod bitleri."), ["GATE", "C/T", "M1", "M0", "GATE", "C/T", "M1", "M0"]),
  R("TCON", "timers", "88", 8, "00", T2("Timer control: run and overflow flags of the timers, external interrupt flags.", "Timer kontrolü: timer çalıştırma ve taşma bayrakları, harici kesme bayrakları."), ["TF1", "TR1", "TF0", "TR0", "IE1", "IT1", "IE0", "IT0"]),
  R("TH0", "timers", "8C", 8, "00", T2("Timer 0 high byte.", "Timer 0 yüksek byte'ı.")),
  R("TL0", "timers", "8A", 8, "00", T2("Timer 0 low byte.", "Timer 0 düşük byte'ı.")),
  R("TH1", "timers", "8D", 8, "00", T2("Timer 1 high byte.", "Timer 1 yüksek byte'ı.")),
  R("TL1", "timers", "8B", 8, "00", T2("Timer 1 low byte.", "Timer 1 düşük byte'ı.")),
  // Kesme
  R("IE", "intr", "A8", 8, "00", T2("Interrupt enable: global (EA) and per-source enable bits.", "Kesme izni: genel (EA) ve kaynak bazında izin bitleri."), ["EA", "–", "–", "ES", "ET1", "EX1", "ET0", "EX0"]),
  R("IP", "intr", "B8", 8, "00", T2("Interrupt priority: high-priority bit for each source.", "Kesme önceliği: her kaynak için yüksek öncelik biti."), ["–", "–", "–", "PS", "PT1", "PX1", "PT0", "PX0"]),
  // Seri port
  R("SCON", "serial", "98", 8, "00", T2("Serial control: mode bits, receive enable, TI/RI flags.", "Seri port kontrolü: mod bitleri, alma izni, TI/RI bayrakları."), ["SM0", "SM1", "SM2", "REN", "TB8", "RB8", "TI", "RI"]),
  R("SBUF", "serial", "99", 8, "??", T2("Serial data buffer (undefined after reset).", "Seri veri tamponu (reset sonrası belirsiz).")),
  // Güç
  R("PCON", "power", "87", 8, "00", T2("Power control: SMOD (baud doubler), idle and power-down bits.", "Güç kontrolü: SMOD (baud ikiye katlama), idle ve power-down bitleri."), ["SMOD", "–", "–", "–", "GF1", "GF0", "PD", "IDL"])
];
/**
 * Register id > kayıt (hızlı arama için).
 * @type {Object<string, RegisterInfo>}
 */
const REGISTER_BY_ID = Object.fromEntries(REGISTERS.map(r => [r.id, r]));

// === Elle yazılmış simülasyon için register listesi ===

/**
 * "Alt Program Çağrıları" simülasyonunun durum kopyasından bütün register'ların değer listesini üretir.
 * Bu simülasyon yalnızca `pch`, `pcl`, `sp`, `a`, `p1` ve `m00`…`m0F` tutar; programın dokunmadığı
 * register'lar reset değerinde kalır. Bank 0 seçilidir (PSW = 00h + parite biti).
 * @param {StepState} v - Adımın durum kopyası.
 * @returns {Object<string, string>} Register id > değer metni.
 */
function demoRegisters(v) {
  const a = parseInt(v.a, 16);
  let p = 0, x = a; while (x) { p ^= x & 1; x >>= 1; }
  const regs = { PC: v.pch + v.pcl, A: v.a, B: "00", PSW: "0" + p, SP: v.sp, DPTR: "0000", DPH: "00", DPL: "00",
    CY: "0", AC: "0", F0: "0", RS1: "0", RS0: "0", OV: "0", P: String(p),
    P0: "FF", P1: v.p1, P2: "FF", P3: "FF", TMOD: "00", TCON: "00", TH0: "00", TL0: "00", TH1: "00", TL1: "00",
    IE: "00", IP: "00", SCON: "00", SBUF: "??", PCON: "00" };
  for (let n = 0; n < 8; n++) regs["R" + n] = v["m0" + n] ?? "??";
  return regs;
}

// === Değer biçimlendirme ===

/**
 * İzleme şeridinde gösterilecek değeri biçimlendirir.
 * @param {RegisterInfo} reg - Register kaydı.
 * @param {string|undefined} raw - Ham değer (hex metin, `"??"` ya da `"--"` içerebilir).
 * @param {"hex"|"bin"|"dec"} fmt - Biçim: `"hex"` > `5Ah` · `"bin"` > `5Ah` + `0101 1010` · `"dec"` > `5Ah` + `90`.
 * @returns {{main: string, sub: string}} `main`: ana değer, `sub`: altındaki ek gösterim (boş olabilir).
 */
function formatValue(reg, raw, fmt) {
  if (raw === undefined) return { main: "—", sub: "" };
  if (reg.bits === 1) return { main: raw, sub: "" };
  const known = /^[0-9A-F]+$/.test(raw);
  const main = raw + (known || raw.includes("-") ? "h" : "");
  if (!known || fmt === "hex") return { main, sub: "" };
  const n = parseInt(raw, 16);
  if (fmt === "dec") return { main, sub: String(n) };
  return { main, sub: n.toString(2).padStart(reg.bits, "0").replace(/(\d{4})(?=\d)/g, "$1 ") };
}

// === Simülasyon ekranındaki izleme şeridi ===

/**
 * "İzlenen" register şeridini çizer. Hiç register seçilmediyse şerit gizlenir.
 * Değeri değişen register vurgulanır ve eski değeri üstü çizili gösterilir.
 * @param {?HTMLElement} el - Şerit elemanı (`#watch`).
 * @param {StepState} p - Önceki adımın durumu.
 * @param {StepState} v - Şimdiki adımın durumu.
 * @returns {void}
 */
function renderWatchBar(el, p, v) {
  if (!el) return;
  const ids = (settings.watchRegs || []).filter(id => REGISTER_BY_ID[id]);
  el.hidden = !ids.length;
  if (!ids.length) { el.innerHTML = ""; return; }
  const cur = v.regs || {}, prev = (p && p.regs) || cur, fmt = settings.watchFormat;
  el.innerHTML = '<div class="wTitle">' + t("watchTitle") + "</div>" + ids.map(id => {
    const r = REGISTER_BY_ID[id], now = formatValue(r, cur[id], fmt), changed = prev[id] !== cur[id];
    const tip = id + (r.addr ? " · " + r.addr + "h" : "") + " · " + r.bits + " bit\n" + L(r.desc) + (r.fields ? "\n" + r.fields.join(" ") : "");
    return '<div class="wReg' + (changed ? " changed" : "") + '" title="' + escHtml(tip).replace(/"/g, "&quot;") + '">' +
      '<div class="wName">' + id + (r.addr ? "<small>" + r.addr + "h</small>" : "") + "</div>" +
      '<div class="wVal mono">' + (changed ? '<span class="old">' + formatValue(r, prev[id], "hex").main + "</span>" : "") + now.main + "</div>" +
      (now.sub ? '<div class="wSub mono">' + now.sub + "</div>" : "") + "</div>";
  }).join("");
}
