/**
 * @file        src/js/lab/asmLanguage.js
 * @summary     Code Lab editörü (CodeMirror) için 8051 assembly dil desteği.
 * @description Üç parça sağlar:
 *                - {@link getAsmLanguage}: sözdizimi çözümleyici (komut, direktif, register, sayı, etiket, yorum).
 *                - {@link asmHighlight}: bu parçalara tema renklerini bağlar.
 *                - {@link asmCompletions}: otomatik tamamlama (komutlar, direktifler, register'lar, koddaki etiketler).
 *              Komut listesi emülatörden (`A51.MNEMONICS`) alındığı için emülatöre yeni bir komut
 *              eklenince renklendirme ve tamamlama kendiliğinden güncellenir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Dil tanımı yalnızca bir kez oluşturulur ve burada saklanır.
 * @type {?Object}
 */
let asm51Lang = null;
/**
 * 8051 assembly dil tanımını döndürür (ilk çağrıda oluşturur).
 * CodeMirror'ın `StreamLanguage` yapısı kullanılır: `token()` fonksiyonu satırı soldan sağa okur
 * ve her parçaya bir tür adı verir (`"keyword"`, `"number"`, `"comment"` …).
 * @returns {Object} CodeMirror dil eklentisi.
 */
function getAsmLanguage() {
  if (asm51Lang) return asm51Lang;
  const MN = new Set(A51.MNEMONICS.concat(["CALL"]));
  const DIR = new Set(["ORG", "EQU", "DB", "END"]);
  const REG = new Set(["A", "B", "C", "AB", "DPTR", "ACC", "PSW", "SP", "DPL", "DPH", "P0", "P1", "P2", "P3", "IE", "IP", "TMOD", "TCON", "TH0", "TL0", "TH1", "TL1", "SCON", "SBUF", "PCON",
    "R0", "R1", "R2", "R3", "R4", "R5", "R6", "R7", "CY", "OV", "AC", "RS0", "RS1", "EA", "TR0", "TR1", "TF0", "TF1"]);
  asm51Lang = CM.StreamLanguage.define({
    name: "asm8051",
    token(stream) {
      if (stream.eatSpace()) return null;
      if (stream.peek() === ";") { stream.skipToEnd(); return "comment"; }
      if (stream.match(/^'[^']*'/) || stream.match(/^"[^"]*"/)) return "string";
      if (stream.match(/^(0x[0-9a-f]+|[0-9][0-9a-f]*h|[01]+b|\d+)\b/i)) return "number";
      if (stream.match(/^[#@$+\-,]/)) return "operator";
      const sol = stream.sol();
      const w = stream.match(/^[A-Za-z_?][\w?]*(\.[0-7])?/);
      if (w) {
        const u = w[0].toUpperCase(), base = u.split(".")[0];
        if (sol && stream.peek() === ":") { stream.next(); return "labelName"; }
        if (MN.has(u)) return "keyword";
        if (DIR.has(u)) return "meta";
        if (REG.has(base)) return "atom";
        return "variableName";
      }
      stream.next();
      return null;
    },
    languageData: { commentTokens: { line: ";" } }
  });
  return asm51Lang;
}
/**
 * Sözdizimi parçalarının renklerini tanımlar. Renkler CSS değişkenleridir; tema değişince renkler de değişir.
 * @returns {Object} CodeMirror renklendirme eklentisi.
 */
function asmHighlight() {
  const tg = CM.tags;
  return CM.syntaxHighlighting(CM.HighlightStyle.define([
    { tag: tg.keyword, color: "var(--accent)", fontWeight: "600" },
    { tag: tg.meta, color: "#b45309", fontWeight: "600" },
    { tag: tg.atom, color: "var(--ok)" },
    { tag: tg.number, color: "var(--chg)" },
    { tag: tg.string, color: "var(--chg)" },
    { tag: tg.comment, color: "var(--muted)", fontStyle: "italic" },
    { tag: tg.labelName, color: "var(--pc)", fontWeight: "600" },
    { tag: tg.operator, color: "var(--muted)" },
    { tag: tg.variableName, color: "var(--text)" }
  ]));
}
/**
 * Otomatik tamamlama önerileri: komutlar, direktifler, register'lar ve koddaki etiketler.
 * @param {Object} ctx - CodeMirror tamamlama bağlamı (imlecin konumu ve belge).
 * @returns {?{from: number, options: Object[], validFor: RegExp}} Öneriler; imleçte kelime yoksa `null`.
 */
function asmCompletions(ctx) {
  const w = ctx.matchBefore(/[A-Za-z_?][\w?]*/);
  if (!w || (w.from === w.to && !ctx.explicit)) return null;
  const labels = [...ctx.state.doc.toString().matchAll(/^\s*([A-Za-z_?][\w?]*)\s*:/gm)].map(m => m[1]);
  const opts = A51.MNEMONICS.map(m => ({ label: m, type: "keyword" }))
    .concat(["ORG", "EQU", "DB", "END"].map(d => ({ label: d, type: "constant", detail: "directive" })))
    .concat(["A", "B", "C", "DPTR", "ACC", "PSW", "SP", "P0", "P1", "P2", "P3", "R0", "R1", "R2", "R3", "R4", "R5", "R6", "R7"].map(r => ({ label: r, type: "variable" })))
    .concat([...new Set(labels)].map(l => ({ label: l, type: "function", detail: "label" })));
  return { from: w.from, options: opts, validFor: /^[\w?]*$/ };
}
