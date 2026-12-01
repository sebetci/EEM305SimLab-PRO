/**
 * @file        src/js/emulator/assembler.js
 * @summary     İki geçişli 8051 assembler: kaynak kodu makine koduna (byte'lara) çevirir.
 * @description Neden iki geçiş? Bir komut, kodda daha AŞAĞIDA tanımlanan bir etikete atlayabilir.
 *              1. geçişte bütün etiketlerin adresleri toplanır (henüz bilinmeyen semboller 0 sayılır).
 *              2. geçişte bu adreslerle byte'lar üretilir ve menzil kontrolleri yapılır
 *                 (`rel` −128…+127, `a11` aynı 2 KB blok, `dir` 00h–FFh).
 *
 *              Desteklenenler:
 *                - Direktifler: `ORG`, `EQU`, `DB`, `END`
 *                - Sayılar: `0FFh`, `0x1F`, `1010b`, `25`, `'A'`; bulunulan adres `$`; toplama/çıkarma (`Etiket+2`)
 *                - Bitler: `P1.0`, `ACC.7`, `20h.3`, `CY`
 *                - `CALL` > `LCALL`, `JMP` > `LJMP` olarak derlenir (`JMP @A+DPTR` hariç).
 *
 *              Dışarıya `A51.assemble` olarak açılır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Derlenmiş tek bir satır.
 * @typedef  {Object} AsmItem
 * @property {number} addr              Satırın flash'taki adresi.
 * @property {string} label             Satırdaki etiket (yoksa boş).
 * @property {number} line              Kaynak koddaki satır numarası (1'den başlar).
 * @property {number} len               Byte sayısı.
 * @property {number[]} bytes           Makine kodu.
 * @property {string} asm               Satırın (etiketsiz, yorumsuz) metni.
 * @property {InstructionForm} [form]   Komut biçimi (bkz. instructionTable.js); veri ve etiket satırlarında yok.
 * @property {Operands} [o]             Çözülmüş operandlar.
 * @property {boolean} [data]           `DB` verisi ise `true`.
 * @property {boolean} [onlyLabel]      Yalnızca etiketten oluşan satır ise `true`.
 */

/**
 * Assembler'ın sonucu.
 * @typedef  {Object} AsmResult
 * @property {Array<{line: number, msg: Bilingual}>} errors  Satır bazlı hata listesi (her satırda en fazla bir hata).
 * @property {AsmItem[]} items                               Derlenmiş satırlar.
 * @property {Object<string, number>} sym                    Etiket ve `EQU` sembolleri (adlar BÜYÜK harf).
 */

// === Sayı ve ifade değerlendirme ===

/**
 * Tek bir sayı yazımını değere çevirir.
 * @param {string} t - Sayı metni: `0x1F`, `1Fh`, `1010b`, `25`, `25d` ya da `'A'`.
 * @returns {?number} Değer; tanınmazsa `null`.
 */
function parseNum(t) {
  let m;
  if ((m = t.match(/^0x([0-9a-f]+)$/i))) return parseInt(m[1], 16);
  if ((m = t.match(/^([0-9][0-9a-f]*)h$/i))) return parseInt(m[1], 16);
  if ((m = t.match(/^([01]+)b$/i))) return parseInt(m[1], 2);
  if ((m = t.match(/^(\d+)d?$/i))) return parseInt(m[1], 10);
  if ((m = t.match(/^'(.)'$/))) return m[1].charCodeAt(0);
  return null;
}
/**
 * Toplama/çıkarma içerebilen bir ifadeyi hesaplar (ör. `Tablo+2`, `$-1`, `P1`).
 * Her parça bir sayı, `$` (bulunulan adres), etiket/EQU sembolü, SFR adı ya da bit adı olabilir.
 * @param {string} e - İfade metni.
 * @param {{sym: Object<string, number>, pc: number, pass: number}} ctx - Sembol tablosu, bulunulan adres ve geçiş numarası.
 * @returns {number} Hesaplanan değer.
 * @throws {Bilingual} Değer eksikse ya da 2. geçişte sembol tanımsızsa.
 */
function evalExpr(e, ctx) {
  const s = e.replace(/\s+/g, "");
  if (!s) throw T2("Missing value", "Değer eksik");
  const parts = s.match(/[+-]?[^+-]+/g);
  let total = 0;
  for (let p of parts) {
    let sign = 1;
    if (p[0] === "+" || p[0] === "-") { if (p[0] === "-") sign = -1; p = p.slice(1); }
    let v = parseNum(p);
    const U = p.toUpperCase();
    if (v === null) {
      if (p === "$") v = ctx.pc;
      else if (U in ctx.sym) v = ctx.sym[U];
      else if (U in SFR) v = SFR[U];
      else if (U in BITS) v = BITS[U];
      else if (/^[0-9a-f]+h$/i.test(p)) v = parseInt(p.slice(0, -1), 16);
      // 1. geçişte henüz tanımlanmamış etiketler 0 sayılır; 2. geçişte gerçek değeri bilinir
      else if (ctx.pass === 1 && /^[A-Z_.?][\w.?]*$/i.test(p)) v = 0;
      else throw T2("Unknown symbol: " + p, "Tanımsız sembol: " + p);
    }
    total += sign * v;
  }
  return total;
}
/**
 * Bir bit adresini hesaplar. `X.n` yazımında X bit adreslenebilir bir byte olmalıdır
 * (RAM 20h–2Fh ya da adresi 8'in katı olan bir SFR).
 * @param {string} e - Bit ifadesi: `P1.0`, `ACC.7`, `20h.3` ya da `CY` gibi bir bit adı.
 * @param {{sym: Object<string, number>, pc: number, pass: number}} ctx - Değerlendirme bağlamı.
 * @returns {number} Bit adresi.
 * @throws {Bilingual} Byte bit adreslenebilir değilse (2. geçişte).
 */
function evalBit(e, ctx) {
  const m = e.replace(/\s+/g, "").match(/^(.+)\.([0-7])$/);
  if (m) {
    const base = evalExpr(m[1], ctx);
    if (base >= 0x20 && base <= 0x2F) return (base - 0x20) * 8 + +m[2];
    if (base >= 0x80 && (base & 7) === 0) return base + +m[2];
    if (ctx.pass === 1) return 0;
    throw T2("Not bit-addressable: " + m[1], "Bit adreslenemez: " + m[1]);
  }
  return evalExpr(e, ctx);
}

// === Operand türü ===

/**
 * Kaynak koddaki bir operandın türünü belirler.
 * @param {string} tok - Operand metni (ör. `"A"`, `"R3"`, `"@R0"`, `"#05h"`, `"P1"`).
 * @returns {{k: string, n?: number, i?: number, e?: string}} `k`: tür (`"A"`, `"Rn"`, `"@Ri"`, `"#"` sabit, `"e"` ifade);
 *          `n`/`i`: register numarası; `e`: değerlendirilecek ifade.
 */
function opKind(tok) {
  const u = tok.toUpperCase().replace(/\s+/g, "");
  if (["A", "AB", "C", "DPTR", "@A+DPTR"].includes(u)) return { k: u };
  let m = u.match(/^R([0-7])$/); if (m) return { k: "Rn", n: +m[1] };
  m = u.match(/^@R([01])$/); if (m) return { k: "@Ri", i: +m[1] };
  if (u[0] === "#") return { k: "#", e: tok.trim().slice(1) };
  return { k: "e", e: tok.trim() };
}
/**
 * Bir operandın, komut biçimindeki bir role uyup uymadığını söyler.
 * @param {string} role - Biçimdeki rol (ör. `"Rn"`, `"#imm"`, `"dir"`).
 * @param {{k: string}} ok - {@link opKind} sonucu.
 * @returns {boolean}
 */
const fits = (role, ok) => {
  if (["A", "AB", "C", "DPTR", "@A+DPTR", "Rn", "@Ri"].includes(role)) return ok.k === role;
  if (role[0] === "#") return ok.k === "#";
  return ok.k === "e";
};
/**
 * Operand listesini virgüllerden böler; tırnak içindeki virgülleri bölmez (`DB 'a,b'`).
 * @param {string} s - Komut adından sonraki metin.
 * @returns {string[]} Kırpılmış operandlar.
 */
function splitOps(s) {
  const out = []; let cur = "", q = false;
  for (const ch of s) { if (ch === "'" || ch === '"') q = !q; if (ch === "," && !q) { out.push(cur); cur = ""; } else cur += ch; }
  if (cur.trim()) out.push(cur);
  return out.map(x => x.trim());
}
/**
 * Satırdaki `;` yorumunu atar; tırnak içindeki `;` karakterine dokunmaz.
 * @param {string} line - Kaynak satır.
 * @returns {string} Yorumsuz satır.
 */
function stripComment(line) {
  let q = false;
  for (let i = 0; i < line.length; i++) { const ch = line[i]; if (ch === "'" || ch === '"') q = !q; if (ch === ";" && !q) return line.slice(0, i); }
  return line;
}

// === Assembler (iki geçiş) ===

/**
 * 8051 assembly kaynak kodunu derler.
 * @param {string} src - Kaynak kod.
 * @returns {AsmResult} Hatalar, derlenmiş satırlar ve sembol tablosu.
 * @example
 * const res = assemble("        ORG 0000h
Loop:   SJMP Loop
        END");
 * res.items[0].bytes  // [0x80, 0xFE]
 */
function assemble(src) {
  const lines = src.replace(/\r/g, "").split("\n");
  const errors = [];
  const sym = {};
  const items = [];
  // Ön çözümleme: her satır etiket, komut adı ve operandlara ayrılır (iki geçişte de kullanılır)
  const parsed = lines.map((raw, idx) => {
    let s = stripComment(raw).trim();
    const r = { line: idx + 1, raw, label: "", mn: "", ops: [], text: "" };
    if (!s) return r;
    let m = s.match(/^([A-Za-z_?][\w?]*)\s*:\s*(.*)$/);
    if (m) { r.label = m[1]; s = m[2].trim(); }
    m = s.match(/^([A-Za-z_?][\w?]*)\s+EQU\s+(.+)$/i);
    if (m) { r.equ = [m[1], m[2]]; return r; }
    if (!s) return r;
    m = s.match(/^(\S+)\s*(.*)$/);
    r.mn = m[1].toUpperCase(); r.ops = m[2] ? splitOps(m[2]) : []; r.text = s;
    if (r.mn === "CALL") r.mn = "LCALL";
    if (r.mn === "JMP" && !(r.ops[0] && r.ops[0].toUpperCase().replace(/\s/g, "") === "@A+DPTR")) r.mn = "LJMP";
    return r;
  });
  for (let pass = 1; pass <= 2; pass++) {
    let pc = 0; items.length = 0;
    for (const r of parsed) {
      const ctx = { sym, pc, pass };
      try {
        if (r.equ) { sym[r.equ[0].toUpperCase()] = evalExpr(r.equ[1], ctx); continue; }
        if (r.label) {
          const L = r.label.toUpperCase();
          if (pass === 1 && L in sym) throw T2("Duplicate label: " + r.label, "Tekrarlanan etiket: " + r.label);
          sym[L] = pc;
        }
        if (!r.mn) { if (r.label && pass === 2) items.push({ addr: pc, label: r.label, line: r.line, len: 0, bytes: [], asm: "", onlyLabel: true }); continue; }
        if (r.mn === "END") break;
        if (r.mn === "ORG") { pc = evalExpr(r.ops.join(","), ctx) & 0xFFFF; continue; }
        if (r.mn === "DB") {
          const bytes = [];
          r.ops.forEach(o => { const q = o.match(/^["'](.*)["']$/); if (q && q[1].length > 1) [...q[1]].forEach(ch => bytes.push(ch.charCodeAt(0) & 255)); else bytes.push(evalExpr(o, ctx) & 255); });
          items.push({ addr: pc, label: r.label, line: r.line, len: bytes.length, bytes, asm: r.text, data: true });
          pc += bytes.length; continue;
        }
        if (!MNEMONICS.includes(r.mn)) throw T2("Unknown or unsupported instruction: " + r.mn, "Bilinmeyen ya da desteklenmeyen komut: " + r.mn);
        // Komut adı ve operand türlerine uyan ilk biçim aranır (ör. MOV A,#imm ile MOV A,dir ayrımı)
        const kinds = r.ops.map(opKind);
        const form = FORMS.find(f => f.mn === r.mn && f.ops.length === kinds.length && f.ops.every((role, i) => fits(role, kinds[i])));
        if (!form) throw T2("Invalid operands for " + r.mn, r.mn + " için geçersiz operand");
        const o = {}; const bytes = [form.op]; const next = pc + form.len; let dirCount = 0;
        form.ops.forEach((role, i) => {
          const k = kinds[i];
          if (role === "Rn") { o.n = k.n; bytes[0] = form.op | k.n; }
          else if (role === "@Ri") { o.i = k.i; bytes[0] = form.op | k.i; }
          else if (role === "#imm") { o.imm = evalExpr(k.e, ctx) & 255; bytes.push(o.imm); }
          else if (role === "#imm16") { o.imm16 = evalExpr(k.e, ctx) & 0xFFFF; bytes.push(o.imm16 >> 8, o.imm16 & 255); }
          else if (role === "dir") { const v = evalExpr(k.e, ctx); if (pass === 2 && (v < 0 || v > 255)) throw T2("Direct address out of range: " + k.e, "Doğrudan adres aralık dışında: " + k.e); if (dirCount++ === 0) o.dir = v & 255; else o.dir2 = v & 255; bytes.push(v & 255); }
          else if (role === "bit") { o.bit = evalBit(k.e, ctx) & 255; bytes.push(o.bit); }
          else if (role === "rel") {
            const tgt = evalExpr(k.e, ctx); const off = tgt - next;
            if (pass === 2 && (off < -128 || off > 127)) throw T2("Jump target out of range (−128…+127): " + k.e, "Atlama hedefi menzil dışında (−128…+127): " + k.e);
            o.rel = tgt & 0xFFFF; o.off = off; bytes.push(off & 255);
          }
          // a11: hedefin üst 3 biti opcode byte'ının üst 3 bitine yazılır
          else if (role === "a11") {
            const tgt = evalExpr(k.e, ctx);
            if (pass === 2 && (tgt & 0xF800) !== (next & 0xF800)) throw T2("ACALL/AJMP target is outside the current 2 KB block: " + k.e, "ACALL/AJMP hedefi aynı 2 KB blokta değil: " + k.e);
            o.addr = tgt & 0xFFFF; bytes[0] = (((tgt >> 8) & 7) << 5) | form.op; bytes.push(tgt & 255);
          }
          else if (role === "a16") { o.addr = evalExpr(k.e, ctx) & 0xFFFF; bytes.push(o.addr >> 8, o.addr & 255); }
        });
        // MOV dir,dir: yazılışta önce hedef gelir ama makine kodunda önce KAYNAK, sonra HEDEF kodlanır
        if (form.spec === "MOV dir,dir") { const d = o.dir, s2 = o.dir2; o.dir = s2; o.dir2 = d; bytes[1] = s2; bytes[2] = d; }
        items.push({ addr: pc, label: r.label, line: r.line, len: form.len, bytes, asm: r.text, form, o });
        pc += form.len;
      } catch (err) {
        // 1. geçişte yalnızca kesin hatalar (iki dilli mesajı olanlar) kaydedilir; her satır için tek hata
        if (pass === 2 || err.en) { if (!errors.some(e => e.line === r.line)) errors.push({ line: r.line, msg: err.en ? err : T2(String(err), String(err)) }); }
      }
    }
    if (errors.length && pass === 2) break;
  }
  if (!errors.length && !items.some(i => i.form)) errors.push({ line: 1, msg: T2("No instructions found.", "Hiç komut bulunamadı.") });
  return { errors, items, sym };
}

