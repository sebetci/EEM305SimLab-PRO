/**
 * @file        src/js/lab/labModel.js
 * @summary     Code Lab'da yazılan programdan simülasyon modeli üretir.
 * @description {@link buildLabModel} şu sırayla çalışır:
 *                1. `A51.assemble` ile kodu derler; hata varsa `null` döner.
 *                2. Flash tablosunu kurar (boş adres aralıkları tek bir "ara satır" olur).
 *                3. `A51.run` ile adım listesini üretir (en fazla 1500 adım).
 *                4. Simülasyon ekranının beklediği {@link Model} nesnesini döndürür.
 *              Editördeki kod tarayıcı hafızasında `"eem305.labCode"` anahtarıyla saklanır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/** Editördeki kodun tarayıcı hafızasındaki anahtarı. @type {string} */
const LAB_KEY = "eem305.labCode";
/**
 * Code Lab'ın sayfalar arası durumu. `model`: son derlenen program; editörde kod değişince `null` yapılır.
 * @type {{model: ?Model}}
 */
const labState = { model: null };
/**
 * Editöre yüklenecek kodu döndürür: tarayıcıda kayıtlı kod, yoksa ilk örnek program.
 * @returns {string}
 */
const getLabCode = () => ls.get(LAB_KEY, LAB_EXAMPLES[0].code);

/**
 * Assembly kodundan simülasyon modeli üretir.
 * @param {string} code - Assembly kaynak kodu.
 * @returns {?Model} Model; kodda assembler hatası varsa `null`.
 */
function buildLabModel(code) {
  const res = A51.assemble(code);
  if (res.errors.length) return null;
  const h4 = A51.h4;
  const FLASH = [], ROW = {};
  let prevEnd = null;
  // Flash tablosu: her komut/veri satırı bir satır; aradaki boş adresler tek bir "ara satır"
  res.items.forEach(i => {
    if (i.onlyLabel) return;
    if (prevEnd !== null && i.addr > prevEnd) {
      const vec = prevEnd <= 0x0003 && i.addr >= 0x0030;
      FLASH.push({ gap: vec ? { en: h4(prevEnd) + "h–" + h4(i.addr - 1) + "h: interrupt vectors / unused", tr: h4(prevEnd) + "h–" + h4(i.addr - 1) + "h: kesme vektörleri / boş" }
                            : { en: h4(prevEnd) + "h–" + h4(i.addr - 1) + "h: unused", tr: h4(prevEnd) + "h–" + h4(i.addr - 1) + "h: boş" } });
    }
    // Sadece etiket içeren satırların etiketini sonraki komuta taşı
    const lab = res.items.filter(x => x.onlyLabel && x.addr === i.addr).map(x => x.label).concat(i.label ? [i.label] : []).join(" ");
    i.row = FLASH.length;
    ROW[h4(i.addr)] = i.row;
    FLASH.push({ a: h4(i.addr), b: i.bytes.map(A51.h2), lab: lab ? lab + ":" : "", asm: i.asm, item: i });
    prevEnd = i.addr + i.len;
  });
  const STEPS = A51.run(res, 1500);
  return {
    id: "code-lab", title: { en: UI.en.labTitleSim, tr: UI.tr.labTitleSim }, FLASH, ROW, STEPS, ramMode: "grid", scrollFlash: true,
    opcodeInfo: row => A51.opcodeInfo(FLASH[row].item),
    cards: (p, v) => {
      const pk = v.pcl !== "--", po = p.pcl === "--" ? p.pch + "--" : p.pch + p.pcl;
      return [[t("pc16"), po + "h", (pk ? v.pch + v.pcl : v.pch + "--") + "h"], [t("sp8"), p.sp + "h", v.sp + "h"], [t("acc"), p.a + "h", v.a + "h"],
              [t("bReg"), p.b + "h", v.b + "h"], [t("dptr"), p.dptr + "h", v.dptr + "h"], [t("psw"), p.psw + "h·" + p.cy, v.psw + "h·" + v.cy]];
    },
    // Veri akışı diyagramı için 6 RAM hücresi: stack tepesinin çevresi + bu adımda kullanılan hücre
    flowRam: (v, s) => {
      const sp = parseInt(v.sp, 16);
      const top = Math.min(0x7F, Math.max(sp + 2, 4));
      const win = [0, 1, 2, 3, 4].map(i => h2x(top - i));
      const want = (s.fx || []).filter(f => f.row).map(f => f.row).find(r => !win.includes(r));
      return win.concat([want || (win.includes("00") ? h2x(Math.min(0x7F, top + 1)) : "00")]);
    },
    portBox: v => [v.port, v.pv + "h"],
    extra: { label: t("editCode"), onClick: () => location.hash = "#/lab" }
  };
}
