/**
 * @file        src/js/emulator/signal.js
 * @summary     ADC girişleri için işaret modeli: kullanıcının yazdığı ifadeyi (ör. "1.25 + 1*sin(2*pi*50*t)") hesaplar.
 * @description Sayfanın güvenlik politikası (CSP) `eval` / `new Function` kullanımına izin vermez; bu yüzden ifade
 *              küçük bir ayrıştırıcıyla (recursive descent) bir ağaca çevrilip hesaplanır.
 *
 *              Değişken: `t` (saniye, reset'ten beri geçen simülasyon zamanı). Sabitler: `pi`, `e`.
 *              İşlemler: + − * / ^ ve parantez. Fonksiyonlar:
 *                sin cos tan abs sqrt exp log floor round sign min(a,b) max(a,b)
 *                sq(x)  : kare dalga  (sin(x) ≥ 0 ise 1, değilse −1)
 *                tri(x) : üçgen dalga (−1…1, periyot 2π)
 *                saw(x) : testere dalga (−1…1, periyot 2π)
 *              Sonuç volt cinsindendir; ADC 0…VREF aralığının dışını sınırlar (kırpar).
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/** Desteklenen fonksiyonlar. @type {Object<string, function(...number): number>} */
const SIGNAL_FUNCS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs, sqrt: Math.sqrt, exp: Math.exp, log: Math.log,
  floor: Math.floor, round: Math.round, sign: Math.sign, min: Math.min, max: Math.max,
  sq: x => (Math.sin(x) >= 0 ? 1 : -1),
  tri: x => { const p = ((x / (2 * Math.PI)) % 1 + 1) % 1; return p < 0.5 ? 4 * p - 1 : 3 - 4 * p; },
  saw: x => { const p = ((x / (2 * Math.PI)) % 1 + 1) % 1; return 2 * p - 1; }
};

/**
 * İfadeyi derler.
 * @param {string} src - İfade.
 * @returns {{fn: ?function(number): number, error: string}} fn(t) volt döndürür; hata varsa fn null.
 * @example compileSignal("1.25 + sin(2*pi*50*t)").fn(0.005)  // 2.25
 */
function compileSignal(src) {
  const toks = String(src).match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[A-Za-z_]\w*|[-+*/^(),]/g) || [];
  if (toks.join("") !== String(src).replace(/\s+/g, "")) return { fn: null, error: "?" };
  let i = 0;
  const peek = () => toks[i], take = x => { if (toks[i] !== x) throw "'" + x + "'"; i++; };
  const expr = () => { let a = term(); while (peek() === "+" || peek() === "-") { const op = toks[i++], b = term(), l = a; a = op === "+" ? t => l(t) + b(t) : t => l(t) - b(t); } return a; };
  const term = () => { let a = power(); while (peek() === "*" || peek() === "/") { const op = toks[i++], b = power(), l = a; a = op === "*" ? t => l(t) * b(t) : t => l(t) / b(t); } return a; };
  const power = () => { const a = unary(); if (peek() === "^") { i++; const b = power(); return t => Math.pow(a(t), b(t)); } return a; };
  const unary = () => { if (peek() === "-") { i++; const a = unary(); return t => -a(t); } if (peek() === "+") { i++; return unary(); } return primary(); };
  const primary = () => {
    const k = toks[i++];
    if (k === undefined) throw "end";
    if (k === "(") { const a = expr(); take(")"); return a; }
    if (/^[\d.]/.test(k)) { const v = parseFloat(k); return () => v; }
    const n = k.toLowerCase();
    if (n === "t") return t => t;
    if (n === "pi") return () => Math.PI;
    if (n === "e") return () => Math.E;
    if (SIGNAL_FUNCS[n]) {
      take("(");
      const args = [expr()];
      while (peek() === ",") { i++; args.push(expr()); }
      take(")");
      const f = SIGNAL_FUNCS[n];
      return t => f(...args.map(a => a(t)));
    }
    throw k;
  };
  try {
    const fn = expr();
    if (i !== toks.length) throw toks[i];
    if (!isFinite(fn(0))) return { fn: null, error: "NaN" };
    return { fn, error: "" };
  } catch (e) { return { fn: null, error: String(e) }; }
}
