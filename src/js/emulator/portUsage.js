/**
 * @file        src/js/emulator/portUsage.js
 * @summary     Port kullanım analizi: program hangi port pinini OKUYOR, hangisine YAZIYOR?
 * @description Derlenmiş programın her komutunun `dir` ve `bit` operandlarına bakılır:
 *                - İlk operandı hedef olan komutlar (MOV P1,A · SETB P1.0 · ANL P1,#0Fh · POP P1 …) o pinlere YAZAR.
 *                - Diğer operandlar (MOV A,P1 · JB P1.0,… · MOV C,P1.3 · PUSH P1 · CJNE A,P1,…) pinleri OKUR.
 *                - Oku-değiştir-yaz komutları (ANL P1,… · SETB P1.0 · INC P1 · DJNZ P1,…) latch'i okur;
 *                  bu yüzden "pin okuma" sayılmaz. XCH A,P1 ise hem pinleri okur hem latch'e yazar.
 *
 *              Her pinin rolü:
 *
 *              | Rol    | Anlamı                                       | Kullanıcı girişi |
 *              |--------|----------------------------------------------|------------------|
 *              | `out`  | yalnızca yazılıyor: çıkış (LED, röle …)      | kapalı           |
 *              | `in`   | yalnızca okunuyor: giriş (buton, anahtar …)  | açık             |
 *              | `io`   | hem yazılıyor hem okunuyor                   | açık             |
 *              | `free` | program kullanmıyor                          | açık             |
 *
 *              Girişin okunabilmesi için pinin latch biti 1 olmalıdır (reset sonrası FFh). Program bir giriş
 *              pinine 0 yazarsa pin 0'a sürülür ve dış giriş okunamaz; simülasyon ekranı bunu ayrıca gösterir.
 *              Bu dosya ekrana dokunmaz.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.3.0 (2026-11-25)
 */

/**
 * Bir portun kullanımı. Her alan 8 bitlik bir maskedir: bit n = 1 > Px.n o şekilde kullanılıyor.
 * @typedef  {Object} PortUsage
 * @property {number} write  Programın yazdığı pinler.
 * @property {number} read   Programın PİN olarak okuduğu pinler.
 */

/**
 * Derlenmiş programdan port kullanımını çıkarır.
 * @param {Array<Object>} items - assemble() sonucundaki `items` (komut satırlarında `form` ve `o` dolu).
 * @returns {Object<number, PortUsage>} Port adresi (80h, 90h, A0h, B0h) > kullanım.
 */
function analyzePorts(items) {
  const use = {};
  Object.keys(PORTS).forEach(a => { use[a] = { write: 0, read: 0 }; });
  const mark = (addr, mask, kind) => { if (use[addr]) use[addr][kind] |= mask; };
  items.forEach(it => {
    const f = it.form, o = it.o;
    if (!f) return;
    // MOV dir,dir: assembler o.dir'e KAYNAK, o.dir2'ye HEDEF adresi koyar
    if (f.spec === "MOV dir,dir") { mark(o.dir, 0xFF, "read"); mark(o.dir2, 0xFF, "write"); return; }
    f.ops.forEach((role, i) => {
      if (role !== "dir" && role !== "bit") return;
      const [addr, mask] = role === "dir" ? [o.dir, 0xFF] : (([a, n]) => [a, 1 << n])(bitLoc(o.bit));
      if (i === 0 && f.writesFirst) {
        mark(addr, mask, "write");
        if (f.mn === "XCH") mark(addr, mask, "read");   // XCH pinleri okur, sonra latch'e yazar
      } else mark(addr, mask, "read");
    });
  });
  return use;
}

/**
 * Bir pinin rolü.
 * @param {PortUsage} u
 * @param {number} bit - 0–7.
 * @returns {"out"|"in"|"io"|"free"}
 */
function pinRole(u, bit) {
  const w = u.write >> bit & 1, r = u.read >> bit & 1;
  return w && r ? "io" : w ? "out" : r ? "in" : "free";
}

/**
 * Program bu portu kullanıyor mu?
 * @param {PortUsage} u
 * @returns {boolean}
 */
const portUsed = u => (u.write | u.read) !== 0;
