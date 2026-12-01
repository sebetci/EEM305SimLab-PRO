/**
 * @file        src/js/lab/labModel.js
 * @summary     Code Lab'da yazılan programdan simülasyon modeli üretir.
 * @description {@link buildLabModel} şu sırayla çalışır:
 *                1. `A51.assemble` ile kodu derler; hata varsa `null` döner.
 *                2. Flash tablosunu kurar (boş adres aralıkları tek bir "ara satır" olur).
 *                3. `A51.createEngine` ile canlı çalışma motorunu kurar; adımlar ihtiyaç oldukça üretilir (adım sınırı yok).
 *                4. Simülasyon ekranının beklediği {@link Model} nesnesini döndürür.
 *              Editördeki kod tarayıcı hafızasında `"eem305.labCode"` anahtarıyla saklanır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/** Editördeki kodun tarayıcı hafızasındaki anahtarı. @type {string} */
const LAB_KEY = "eem305.labCode";

/**
 * ADC kanallarının (ADC0–ADC7 = P1.0–P1.7) varsayılan işaret modelleri (volt; t saniye). Bkz. emulator/signal.js.
 * @type {string[]}
 */
const DEFAULT_SIGNALS = ["1.25 + 1*sin(2*pi*1000*t)", "0.5", "1.25 + 1.2*tri(2*pi*500*t)", "2.5*(sq(2*pi*200*t)+1)/2", "0", "0", "0", "0"];
/**
 * Code Lab'ın sayfalar arası durumu. `model`: son derlenen program; editörde kod değişince `null` yapılır.
 * @type {{model: ?Model}}
 */
const labState = { model: null, signals: (() => { try { return JSON.parse(ls.get("eem305.signals", "null")) || null; } catch (e) { return null; } })() || DEFAULT_SIGNALS.slice() };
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
    FLASH.push({ a: h4(i.addr), b: i.bytes.map(A51.h2), lab: lab ? lab + ":" : "", asm: i.asm, item: i, form: i.form });
    prevEnd = i.addr + i.len;
  });
  // ADC girişlerinin işaret modelleri (signal.js); derlenemeyen ifade 0 V verir
  let compiled = labState.signals.map(x => A51.compileSignal(x));
  const engine = A51.createEngine(res, { signal: (ch, t) => (compiled[ch] && compiled[ch].fn ? compiled[ch].fn(t) : 0) });
  const model = {
    id: "code-lab", title: { en: UI.en.labTitleSim, tr: UI.tr.labTitleSim }, FLASH, ROW, STEPS: engine.steps, ramMode: "grid", scrollFlash: true,
    engine,
    portUse: A51.analyzePorts(res.items),
    /**
     * i. adıma kadar adım üretir (canlı motor: adımlar ihtiyaç oldukça hesaplanır).
     * @param {number} i
     * @returns {void}
     */
    ensure(i) { let g = 0; while (engine.steps.length - 1 < i && !engine.done && g++ < 100000) engine.step(); },
    /**
     * i. adımda bir pinin dış girişini tersine çevirir; sonraki adımlar yeni girişle yeniden hesaplanır.
     * @param {number} i
     * @param {number} a - Port adresi.
     * @param {number} bit
     */
    setInput(i, a, bit) {
      engine.mutate(i, c => { c.ext[a] ^= 1 << bit; }, T2(A51.PORTS[a] + "." + bit + " input ← " + (engine.steps[i].cpu.ext[a] >> bit & 1 ? 0 : 1),
                                                       A51.PORTS[a] + "." + bit + " dış girişi ← " + (engine.steps[i].cpu.ext[a] >> bit & 1 ? 0 : 1)));
    },
    /**
     * i. adımda bir kesme kaynağını elle tetikler: INT0/INT1 için pine 1→0→1 darbesi (kenar) ya da pini 0/1 yapma (seviye),
     * diğerleri için bayrağı 1 yapma.
     * @param {number} i
     * @param {string} id - Kaynak (IE0, IE1, TF0, TF1, TF2, ADCI).
     */
    trigger(i, id) {
      const pin = { IE0: 2, IE1: 3 }[id];
      if (pin !== undefined) {
        const edge = engine.steps[i].cpu.sfr[0x88] >> (pin === 2 ? 0 : 2) & 1;
        engine.mutate(i, c => {
          if (edge) { c.ext[0xB0] |= 1 << pin; A51.samplePins(c); c.ext[0xB0] &= ~(1 << pin); A51.samplePins(c); c.ext[0xB0] |= 1 << pin; }
          else c.ext[0xB0] ^= 1 << pin;
        }, edge ? T2("1→0→1 pulse on P3." + pin, "P3." + pin + " pinine 1→0→1 darbesi") : T2("P3." + pin + " input toggled", "P3." + pin + " girişi değiştirildi"));
        return;
      }
      const src = A51.irqSources().find(x => x.id === id);
      engine.mutate(i, c => { const [a, b] = src.flags[0]; c.sfr[a] |= 1 << b; }, T2(id + " ← 1 (set by hand)", id + " ← 1 (elle kuruldu)"));
    },
    /**
     * Bir ADC kanalının işaret modelini değiştirir; i. adımdan sonrası yeniden hesaplanır.
     * @param {number} i
     * @param {number} ch
     * @param {string} expr
     * @returns {string} Hata metni (boşsa geçerli).
     */
    setSignal(i, ch, expr) {
      const r = A51.compileSignal(expr);
      if (!r.fn) return r.error || "?";
      labState.signals[ch] = expr; compiled[ch] = r;
      ls.set("eem305.signals", JSON.stringify(labState.signals));
      engine.restore(i);
      return "";
    },
    signals: () => labState.signals,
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
  model.ensure(1);
  return model;
}
