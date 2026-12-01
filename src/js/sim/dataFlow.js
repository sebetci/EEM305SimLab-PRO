/**
 * @file        src/js/sim/dataFlow.js
 * @summary     Simülasyon ekranındaki "Veri Akışı" diyagramını (SVG) çizer.
 * @description Üç blok çizilir: FLASH | CPU (IR, PC, SP, A, port) | RAM. Ayrıca iki sabit işaretçi
 *              vardır: PC > flash satırı (mor) ve SP > stack tepesi (mavi). O adımda taşınan veri,
 *              adımın `fx` listesindeki her kayıt için turuncu bir ok olarak çizilir. Okların üzerindeki
 *              hareketli paketleri `sim/animations.js` ekler.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Veri akışı diyagramında çizilecek bir ok.
 *
 * | `k`        | Ok                                   | Diğer alanlar          |
 * |------------|--------------------------------------|------------------------|
 * | `fetch`    | işletilen flash satırı > IR          | —                      |
 * | `pcSet`    | IR > PC (PC güncellemesi)            | `l`                    |
 * | `bus`      | CPU içi veri yolu (kutudan kutuya)   | `from`, `to`, `l`      |
 * | `toRam`    | CPU kutusu > RAM hücresi             | `from`, `row`, `l`     |
 * | `fromRam`  | RAM hücresi > CPU kutusu             | `to`, `row`, `l`       |
 *
 * Kısaltmalar (callStackModel.js'te kullanılır): `irA`, `aP1`, `irRam`, `push`, `pop`.
 * @typedef  {Object} FlowArrow
 * @property {string} k                    Ok türü (yukarıdaki tablo).
 * @property {string} [l]                  Okun ve paketin üzerindeki etiket (ör. `"PCL 03h"`).
 * @property {("ir"|"pc"|"sp"|"a"|"p1")} [from]  Başlangıç kutusu.
 * @property {("ir"|"pc"|"sp"|"a"|"p1")} [to]    Bitiş kutusu.
 * @property {string} [row]                RAM hücresinin adresi (2 haneli hex, ör. `"08"`).
 */

/**
 * Bir adımın veri akışı diyagramını üretir.
 * @param {Model} model - Simülasyon modeli (`FLASH`, `flowRam()`, `portBox()` kullanılır).
 * @param {Step} s - Gösterilen adım (`s.row`: işletilen satır, `s.fx`: oklar).
 * @param {StepState} v - Adımın durum kopyası.
 * @param {number} [pcRow] - PC'nin gösterdiği FLASH satırının indeksi.
 * @returns {string} `<svg>` metni.
 */
function drawFlow(model, s, v, pcRow) {
  const FLASH = model.FLASH;
  /** `<` karakterini kaçışlar (SVG metni içine yazmak için). */
  const esc = x => String(x).replace(/</g, "&lt;");
  // Blokların yatay konumları ve genişlikleri (SVG koordinatları): F = flash, C = CPU, B = CPU kutuları, R = RAM
  const FX = 6, FW = 222, CX = 270, CW = 192, BX = 296, BW = 152, RX = 506, RW = 208;
  const busX = 282;
  // Flash satırları (en fazla 14; uzun programlarda işletilen satırın etrafı)
  let fr = FLASH.map((f, k) => ({ f, k })).filter(x => x.f.a && x.f.b);
  if (fr.length > 14) {
    const focus = s.row >= 0 ? s.row : (pcRow ?? 0);
    const i = Math.max(0, fr.findIndex(x => x.k >= focus));
    const start = Math.min(Math.max(0, i - 6), fr.length - 14);
    fr = fr.slice(start, start + 14);
  }
  const fIdx = k => fr.findIndex(x => x.k === k);
  const fY = k => 46 + fIdx(k) * 29 + 12;
  const ramAddrs = model.flowRam(v, s);
  const ramY = [50, 98, 146, 194, 242, 352];
  const rY = a => { const i = ramAddrs.indexOf(a); return i < 0 ? 0 : ramY[i] + 20; };
  const sp = parseInt(v.sp, 16), spBase = v.spBase ?? 7;
  // CPU kutularının dikey konumları
  const box = { ir: 52, pc: 136, sp: 220, a: 304, p1: 388 };
  const mid = k => box[k] + 22;
  // İnce, sabit boyutlu ok başı (çizgi kalınlığından bağımsız)
  const mk = (id, c) => '<marker id="' + id + '" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M1,1.5 L9,5 L1,8.5 L3.2,5 z" fill="' + c + '" stroke="' + c + '" stroke-width="0.6" stroke-linejoin="round"/></marker>';
  let g = "<defs>" + mk("mChg", "var(--chg)") + mk("mPc", "var(--pc)") + mk("mSp", "var(--accent)") + "</defs>";
  const blk = (x, w, title) => '<rect x="' + x + '" y="4" width="' + w + '" height="458" rx="12" fill="var(--soft)" stroke="var(--border)"/><text x="' + (x + w / 2) + '" y="27" text-anchor="middle" font-size="12" font-weight="700" fill="var(--muted)">' + title + "</text>";
  g += blk(FX, FW, t("flashShort")) + blk(CX, CW, t("cpu")) + blk(RX, RW, t("ramShort"));
  // İç veri yolu
  g += '<line x1="' + busX + '" y1="' + mid("ir") + '" x2="' + busX + '" y2="' + mid("p1") + '" stroke="var(--border)" stroke-width="5" stroke-linecap="round"/>';
  ["ir", "pc", "sp", "a", "p1"].forEach(k => g += '<line x1="' + busX + '" y1="' + mid(k) + '" x2="' + BX + '" y2="' + mid(k) + '" stroke="var(--border)" stroke-width="3"/>');
  g += '<text x="' + (CX + CW / 2) + '" y="452" text-anchor="middle" font-size="10" fill="var(--muted)">' + t("bus") + "</text>";
  fr.forEach(x => {
    const y = fY(x.k) - 12, ex = x.k === s.row, isPc = x.k === pcRow;
    g += '<rect x="' + (FX + 6) + '" y="' + y + '" width="' + (FW - 12) + '" height="24" rx="5" fill="' + (ex ? "var(--accentBg)" : "var(--card)") + '" stroke="' + (isPc ? "var(--pc)" : "var(--border)") + '" stroke-width="' + (isPc ? 2 : 1) + '"/>' +
         '<text x="' + (FX + 13) + '" y="' + (y + 16) + '" font-size="11.5" fill="var(--muted)">' + x.f.a + '</text><text x="' + (FX + 56) + '" y="' + (y + 16) + '" font-size="12" fill="' + (ex ? "var(--accent)" : "var(--text)") + '" font-weight="' + (ex ? 700 : 400) + '">' + esc(x.f.asm.length > 18 ? x.f.asm.slice(0, 17) + "…" : x.f.asm) + "</text>";
  });
  const port = model.portBox(v);
  const cb = (key, label, val, hl) => '<rect x="' + BX + '" y="' + box[key] + '" width="' + BW + '" height="44" rx="8" fill="var(--card)" stroke="' + (hl || "var(--border)") + '" stroke-width="' + (hl ? 2 : 1) + '"/>' +
    '<text x="' + (BX + 11) + '" y="' + (box[key] + 27) + '" font-size="12" fill="var(--muted)" font-weight="700">' + label + '</text><text x="' + (BX + BW - 11) + '" y="' + (box[key] + 28) + '" font-size="15" text-anchor="end" fill="var(--text)" font-weight="700">' + val + "</text>";
  g += cb("ir", "IR", s.row >= 0 && FLASH[s.row].b ? FLASH[s.row].b.join(" ") : "--") + cb("pc", "PC", v.pch + " " + v.pcl, "var(--pc)") + cb("sp", "SP", v.sp + "h", "var(--accent)") + cb("a", "A", v.a + "h") + cb("p1", port[0], port[1]);
  ramAddrs.forEach((a, i) => {
    const y = ramY[i], n = parseInt(a, 16), isSp = n === sp, inStack = n > spBase && n <= sp, val = v["m" + a] ?? "??", stale = n > spBase && n > sp && val !== "??";
    g += '<rect x="' + (RX + 8) + '" y="' + y + '" width="' + (RW - 16) + '" height="40" rx="7" fill="' + (inStack ? "var(--okBg)" : "var(--card)") + '" stroke="' + (isSp ? "var(--accent)" : "var(--border)") + '" stroke-width="' + (isSp ? 2 : 1) + '"/>' +
         '<text x="' + (RX + 18) + '" y="' + (y + 25) + '" font-size="12" fill="var(--muted)">' + a + 'h</text><text x="' + (RX + RW - 18) + '" y="' + (y + 26) + '" font-size="15" text-anchor="end" font-weight="700" fill="' + (stale ? "var(--dim)" : "var(--text)") + '">' + val + "</text>";
  });
  g += '<text x="' + (RX + RW / 2) + '" y="318" text-anchor="middle" font-size="12" fill="var(--muted)">⋮</text>';
  const FR = FX + FW, RL = RX + 8, BR = BX + BW;
  // Sabit işaretçiler: PC > flash, SP > RAM
  if (pcRow !== undefined && v.pcl !== "--" && fIdx(pcRow) >= 0) {
    const y = fY(pcRow);
    g += '<path d="M' + BX + "," + (mid("pc") + 8) + " L" + (busX + 8) + "," + (mid("pc") + 8) + " C" + (FR + 34) + "," + (mid("pc") + 8) + " " + (FR + 26) + "," + y + " " + FR + "," + y + '" fill="none" stroke="var(--pc)" stroke-width="1.6" marker-end="url(#mPc)"/>';
  }
  if (rY(v.sp)) g += '<path d="M' + BR + "," + mid("sp") + " C" + (BR + 34) + "," + mid("sp") + " " + (RL - 30) + "," + rY(v.sp) + " " + RL + "," + rY(v.sp) + '" fill="none" stroke="var(--accent)" stroke-width="1.6" marker-end="url(#mSp)"/>';
  // Bu adımdaki veri hareketleri
  const flow = (d, lx, ly, l, anchor) => '<path class="anim" data-l="' + esc(l || "") + '" d="' + d + '" fill="none" stroke="var(--chg)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#mChg)"/>' +
    (l ? '<text class="fl" x="' + lx + '" y="' + ly + '" text-anchor="' + (anchor || "middle") + '">' + esc(l) + "</text>" : "");
  const midX = (FR + busX) / 2, midR = (BR + RL) / 2;
  // Kısaltmaları tam ok tanımına çevirir (ör. push > toRam from pc)
  const alias = f => ({ irA: { k: "bus", from: "ir", to: "a", l: f.l }, aP1: { k: "bus", from: "a", to: "p1", l: f.l }, irRam: { k: "toRam", from: "ir", row: f.row, l: f.l },
    push: { k: "toRam", from: "pc", row: f.row, l: f.l }, pop: { k: "fromRam", to: "pc", row: f.row, l: f.l } })[f.k] || f;
  (s.fx || []).map(alias).forEach(f => {
    if (f.k === "fetch" && s.row >= 0 && fIdx(s.row) >= 0) {
      const y = fY(s.row), ty = box.ir + 12;
      g += flow("M" + FR + "," + y + " C" + (FR + 40) + "," + y + " " + (BX - 40) + "," + ty + " " + BX + "," + ty, midX, Math.min(y, ty) - 8, FLASH[s.row].b.join(" "));
    }
    if (f.k === "pcSet") g += flow("M" + (BX + 76) + "," + (box.ir + 44) + " L" + (BX + 76) + "," + box.pc, BX + 84, box.ir + 70, f.l, "start");
    if (f.k === "bus" && box[f.from] !== undefined && box[f.to] !== undefined && f.from !== f.to) {
      const y1 = mid(f.from), y2 = mid(f.to);
      g += flow("M" + BX + "," + y1 + " L" + busX + "," + y1 + " L" + busX + "," + y2 + " L" + BX + "," + y2, BX + BW / 2, box[f.to] - 8, f.l);
    }
    if (f.k === "toRam" && rY(f.row)) {
      const y1 = mid(f.from), y2 = rY(f.row);
      g += flow("M" + BR + "," + y1 + " C" + (BR + 34) + "," + y1 + " " + (RL - 34) + "," + y2 + " " + RL + "," + y2, midR, Math.min(y1, y2) - 8, f.l);
    }
    if (f.k === "fromRam" && rY(f.row)) {
      const y1 = rY(f.row), y2 = mid(f.to);
      g += flow("M" + RL + "," + y1 + " C" + (RL - 34) + "," + y1 + " " + (BR + 34) + "," + y2 + " " + BR + "," + y2, midR, Math.min(y1, y2) - 8, f.l);
    }
  });
  return '<svg class="flowSvg" viewBox="0 0 720 466" preserveAspectRatio="xMidYMid meet" role="img" aria-label="data flow">' + g + "</svg>";
}
