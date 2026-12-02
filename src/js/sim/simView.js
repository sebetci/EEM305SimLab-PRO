/**
 * @file        src/js/sim/simView.js
 * @summary     Ortak simülasyon ekranı: hem "Alt Program Çağrıları" hem Code Lab simülasyonu bunu kullanır.
 * @description Ekran bir kez kurulur; adım değişince yalnızca `render()` çalışır.
 *
 *              ADIM GEÇİŞİ: `model.STEPS` önceden hesaplanmış bir dizidir; her elemanı bir adımın
 *              tam durumudur. `cur` gösterilen adımın indeksidir. İleri/Geri/Baştan düğmeleri,
 *              ← > Home End tuşları ve zaman çizelgesine tıklama yalnızca `cur`'u değiştirir ve
 *              `render()`'ı çağırır. "Geri" bir komutu tersine işletmez, önceki kopyayı gösterir.
 *              `cur`, tarayıcı hafızasında `"eem305.step.<model.id>"` anahtarıyla saklanır.
 *
 *              EKRAN BÖLÜMLERİ ve `render()` içindeki karşılıkları:
 *                - `#regs`  üst şerit register kartları ({@link Model}.cards)
 *                - `#watch` İzlenen register'lar şeridi (sim/registers.js > renderWatchBar)
 *                - `#fTab`  flash tablosu · `#rTab` RAM tablosu ya da ızgarası
 *                - `#flow`  veri akışı SVG'si (sim/dataFlow.js) · paket animasyonları (sim/animations.js)
 *                - `#opv` `#ops` `#note`  opcode açılımı, işlemci içi işlemler, açıklama
 *                - `#tl`    zaman çizelgesi (sim/timeline.js)
 *
 *              Yeni bir simülasyon, aşağıdaki {@link Model} alanlarını taşıyan bir nesne üretmelidir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.5.0 (2026-12-01)
 */

/**
 * Flash tablosunun bir satırı: ya bir program satırı ya da boş adres aralığını belirten bir ara satır.
 * @typedef  {Object} FlashRow
 * @property {string} [a]          Adres (4 haneli hex, ör. `"0030"`).
 * @property {string[]} [b]        Byte'lar (ör. `["74", "05"]`).
 * @property {string} [lab]        Etiket (ör. `"Main:"`).
 * @property {string} [asm]        Komut metni.
 * @property {Bilingual} [gap]     Ara satır metni (ör. "0003h–002Fh: kesme vektörleri"); varsa diğer alanlar yok.
 */

/**
 * Bir adımdaki işlemci durumunun TAM kopyası. Değerler onaltılık metindir.
 * RAM hücreleri de bu nesnede `m00` … `m7F` anahtarlarıyla tutulur (`"??"`: henüz yazılmadı).
 * @typedef  {Object} StepState
 * @property {string} pch          PC'nin yüksek byte'ı.
 * @property {string} pcl          PC'nin düşük byte'ı (`"--"`: RET sırasında henüz yüklenmedi).
 * @property {string} sp           Stack pointer.
 * @property {string} a            Akümülatör.
 * @property {string} [b]          B register'ı.
 * @property {string} [psw]        PSW.
 * @property {string} [dptr]       DPTR (4 hane).
 * @property {string} [cy]         Elde bayrağı (`"0"`/`"1"`).
 * @property {string} [port]       Diyagramda gösterilen portun adı (ör. `"P1"`).
 * @property {string} [pv]         O portun değeri.
 * @property {number} [spBase]     Stack'in başladığı adres (bu adresin üstü stack sayılır).
 * @property {number} [bank]       Aktif register bankının RAM'deki başlangıç adresi.
 * @property {Object<string, string>} regs  Bütün register'lar: id > değer (bkz. emulator/registerSnapshot.js).
 */

/**
 * Simülasyonun tek bir adımı.
 * @typedef  {Object} Step
 * @property {number} row          İşletilen komutun {@link FlashRow} indeksi (`-1`: reset ya da durma).
 * @property {Bilingual} t         Başlık (genellikle komut metni).
 * @property {Bilingual} sub       Alt başlık (byte sayısı ya da "Mikro adım 2/4 …").
 * @property {Bilingual[]} ops     "İşlemcinin İçinde Olanlar" listesi (register transfer gösterimi).
 * @property {Bilingual} n         Açıklama metni.
 * @property {FlowArrow[]} fx      Veri akışı diyagramında çizilecek oklar (bkz. sim/dataFlow.js).
 * @property {StepState} v         O adımdaki işlemci durumunun tam kopyası.
 * @property {boolean} [stop]      `true`: program bu adımda durdu.
 */

/**
 * Bir simülasyon modeli: ekranın ihtiyaç duyduğu her şey. İki üretici vardır:
 * `sim/models/callStackModel.js` (elle yazılmış) ve `lab/labModel.js` (emülatörden).
 * @typedef  {Object} Model
 * @property {string} id                         Kimlik (tarayıcı hafızasındaki adım anahtarı için).
 * @property {Bilingual} title                   Başlık.
 * @property {FlashRow[]} FLASH                  Flash tablosunda gösterilen satırlar.
 * @property {Object<string, number>} ROW        Adres > FLASH satır indeksi (PC'nin hangi satırı gösterdiğini bulmak için).
 * @property {Step[]} STEPS                      Önceden hesaplanmış adımlar.
 * @property {function(number): {bytes: Array<{addr: string, hex: string, mean: Bilingual}>, formula: Bilingual}} opcodeInfo
 *           FLASH satır indeksi > "Opcode Açılımı" paneli içeriği.
 * @property {function(StepState, StepState): Array<Array<string>>} cards
 *           (önceki durum, şimdiki durum) > üst şeritteki register kartları: `[[ad, eskiDeğer, yeniDeğer], …]`.
 * @property {"table"|"grid"} ramMode            `"table"`: seçili adreslerin listesi · `"grid"`: 00h–7Fh ızgarası.
 * @property {string[]} [RAM_ADDRS]              `"table"` modunda gösterilecek adresler.
 * @property {function(StepState, Step): string[]} flowRam   Veri akışı diyagramında gösterilecek 6 RAM adresi.
 * @property {function(StepState): string[]} portBox         Diyagramdaki port kutusu: `[portAdı, değer]`.
 * @property {boolean} [scrollFlash]             `true`: flash tablosu işletilen satıra kaydırılır.
 * @property {{label: string, onClick: function(): void}} [extra]  Araç çubuğunda ek düğme (Code Lab: "Kodu Düzenle").
 */

/**
 * Simülasyon ekranını `root` içine kurar, olayları bağlar ve ilk adımı çizer.
 * @param {HTMLElement} root - Ekranın çizileceği eleman (genellikle `app`).
 * @param {Model} model - Gösterilecek simülasyon.
 * @returns {void}
 */
function SimView(root, model) {
  const { FLASH, ROW } = model;
  // Code Lab'da adımlar canlı motorla (model.engine) üretilir: dizi aynı kalır, sonuna adım eklenir ya da
  // geçmiş bir adımdan sonrası silinip yeniden hesaplanır. Elle yazılmış simülasyonlarda dizi sabittir.
  const STEPS = model.STEPS, eng = model.engine || null;
  let base = eng ? eng.base : 0;
  /** Sağ sütundaki sekmelerin durumu (seçili sekme, ADC kanalı, işaret hatası). */
  const ui = { tab: ls.get("eem305.ptab", "ports"), adcCh: undefined, sigErr: "" };
  const grid = model.ramMode === "grid";
  root.innerHTML =
    '<div class="simPage"><div class="simHead">' +
      '<div class="toolbar"><button class="btn" id="bBack">' + ic("arrow-left") + t("back") + "</button>" + (model.extra ? '<button class="btn" id="bExtra">' + ic("pencil-line") + model.extra.label + "</button>" : "") +
      '<span class="chip">' + COURSE.code + '</span><span class="title">' + L(model.title) + '</span><span class="spacer"></span>' +
      '<span class="runCtl"><span class="seg"><button id="mMan">' + L(T2("Manual", "Manuel")) + '</button><button id="mAuto">' + L(T2("Auto", "Otomatik")) + '</button></span>' +
      '<button class="btn primary" id="bRun"></button><select id="selScale" title="' + L(T2("Time scale: time on screen = simulated time × scale", "Zaman ölçeği: ekrandaki süre = simülasyon süresi × ölçek")) + '"></select></span>' +
      '<span class="simT mono" id="simT"></span>' +
      '<button class="btn" id="bRegs" title="' + t("watchEditHint") + '">' + ic("list-checks") + t("watchEdit") + '</button><button class="iconBtn" id="bSet" title="' + t("settings") + '">' + ic("settings") + "</button></div>" +
      '<div class="progress"><div id="prog"></div></div>' +
      '<div class="headRow"><div class="stepInfo"><div><span class="stepTitle" id="sTitle"></span><span class="stepSub" id="sSub"></span></div><div class="pills" id="sLine"></div></div>' +
      '<div class="ctrl"><div class="ctrlBtns"><button class="btn big" id="bReset" title="' + L(T2("Back to the start: step 0, pin inputs and elapsed time cleared (Home)", "Başa dön: adım 0, pin girişleri ve geçen süre sıfırlanır (Home)")) + '">' + ic("rotate-ccw") + t("reset") + '</button><button class="btn big" id="bPrev" title="←">' + ic("chevron-left") + t("prev") +
      '</button><button class="btn primary big" id="bNext" title=">">' + t("next") + ic("chevron-right", "r") + '</button></div><span class="counter mono" id="cnt"></span></div>' +
      '<div class="regs" id="regs"></div></div>' +
      '<div class="watchBar" id="watch" hidden></div>' +
    "</div>" +
    '<div class="cols">' +
      '<section class="panel"><div class="pTitle">' + t("flash") + "<small>" + t("flashNote") + '</small></div><div class="tblWrap' + (model.scrollFlash ? " scroll" : "") + '" id="fWrap"><table class="mono" id="fTab"></table></div>' +
        '<div class="legend"><span><span class="b exec">EXEC</span>' + t("lgExec") + '</span><span><span class="b pc">PC</span>' + t("lgPc") + "</span></div></section>" +
      '<section class="panel"><div class="pTitle">' + t("ram") + "<small>" + (grid ? t("ramNoteGrid") : t("ramNote")) + '</small></div><div class="tblWrap"><table class="mono' + (grid ? " ramGrid" : "") + '" id="rTab"></table></div>' +
        (grid
          ? '<div class="legend"><span><span class="b sp">SP</span>' + t("lgSp") + '</span><span><span class="b stack">STACK</span>' + t("lgStack") + '</span><span><span class="b" style="background:var(--chgBg);color:var(--chg)">XX</span>' + t("lgChg") + '</span><span><span class="b" style="background:var(--soft);color:var(--muted)">Rn</span>' + t("lgBank") + "</span></div>"
          : '<div class="legend"><span><span class="b sp">SP</span>' + t("lgSp") + '</span><span><span class="b stack">STACK</span>' + t("lgStack") + '</span><span><span class="b stale">OLD</span>' + t("lgStale") + "</span></div>") +
      "</section>" +
      '<section class="panel"><div class="pTitle">' + t("flowTitle") + "<small>" + t("flowNote") + '</small></div><div class="flowBox" id="flow"></div>' +
        // Osilatör ve zamanlama: her iki modda görünür (sim/scope.js). Manuelde son komutlar, otomatikte akan pencere.
        '<div id="scopeWrap"><div class="sub">' + ic("activity") + L(T2("Oscillator and Signals", "Osilatör ve Sinyaller")) + '<span class="scopeClk mono" id="scopeClk"></span></div><canvas id="scope"></canvas><div id="scopeInfo"></div></div>' +
        '<div class="legend"><span><span class="sw" style="background:var(--chg)"></span>' + t("lgFlow") + '</span><span><span class="sw" style="background:var(--pc)"></span>' + t("lgPcPtr") + '</span><span><span class="sw" style="background:var(--accent)"></span>' + t("lgSpPtr") + "</span></div></section>" +
      '<section class="panel portPanel" id="portPanel"><div class="pTabs" id="ptabs"></div><div id="ports"></div></section>' +
      '<section class="panel full"><div class="explGrid">' +
        '<div><div class="sub">' + t("opcode") + '</div><div id="opv"></div></div>' +
        '<div><div class="sub">' + t("inside") + '</div><ol class="ops" id="ops"></ol></div>' +
        '<div><div class="sub">' + t("why") + '</div><div class="note" id="note"></div></div>' +
        '<div><div class="sub">' + ic("activity") + t("timeline") + ' <span class="subHint">· ' + t("timelineHint") + '</span></div><div class="tlBox"><canvas id="tl"></canvas></div></div>' +
      "</div></section>" +
    "</div></div>";

  /** Bu simülasyonun adım numarasının tarayıcı hafızasındaki anahtarı. */
  const stepKey = "eem305.step." + model.id;
  // Açılış adımı: "Kaldığın Yerden Devam" açıksa ya da Ayarlar'dan geri dönülüyorsa son adım
  let cur = settings.resume || navState.restoreStep ? (+ls.get(stepKey, 0) || 0) : 0;
  navState.restoreStep = false;
  if (eng && cur > 0) model.ensure(cur);
  if (cur >= STEPS.length || cur < 0) cur = 0;
  /**
   * Değer değiştiyse eskisini üstü çizili, yenisini vurgulu gösterir.
   * @param {string} o - Önceki değer.
   * @param {string} n - Şimdiki değer.
   * @returns {string} HTML metni.
   */
  const showVal = (o, n) => o !== n ? '<span class="old">' + o + '</span><span class="chg">' + n + "</span>" : n;

  /**
   * Ekranı `STEPS[cur]`'dan BAŞTAN çizer. `p` önceki adımın durumudur; değişen değerler
   * `p` ile `v` karşılaştırılarak vurgulanır.
   * @returns {void}
   */
  function render() {
    ls.set(stepKey, cur);
    const s = STEPS[cur], v = s.v, p = (STEPS[cur - 1] || STEPS[0]).v;
    $("cnt").textContent = t("step") + " " + (base + cur) + " / " + (base + STEPS.length - 1) + (eng && !eng.done ? "+" : "");
    $("prog").style.width = (cur / Math.max(1, STEPS.length - 1) * 100) + "%";
    $("sTitle").textContent = L(s.t);
    $("sSub").innerHTML = L(s.sub) + (s.stop ? '<span class="stopBadge">' + t("stopped") + "</span>" : "");
    $("bPrev").disabled = cur === 0;
    $("bNext").disabled = cur === STEPS.length - 1 && (!eng || eng.done);

    const pcKnown = v.pcl !== "--", pcAddr = v.pch + v.pcl;
    const pcRow = pcKnown ? ROW[pcAddr] : undefined;
    const execTxt = s.row < 0 ? t("noneYet") : FLASH[s.row].asm + " @ " + FLASH[s.row].a + "h";
    const pcTxt = pcKnown ? pcAddr + "h > " + (pcRow !== undefined ? FLASH[pcRow].asm : t("noInstrAt")) : t("loading");
    $("sLine").innerHTML = '<span class="pill exec mono"><b>EXEC</b> ' + execTxt + '</span><span class="pill pcp mono"><b>PC</b> ' + t("pointsTo") + " " + pcTxt + "</span>";

    const cards = model.cards(p, v);
    if (v.cyc !== undefined) cards.push([t("cycCard") + " · " + L(A51.fmtUs(v.t || 0)), String(p.cyc), String(v.cyc)]);
    $("regs").innerHTML = cards.map(c => '<div class="reg' + (c[1] !== c[2] ? " changed" : "") + '"><div class="name">' + c[0] + '</div><div class="val mono">' + showVal(c[1], c[2]) + "</div></div>").join("");
    // İzlenen register'lar (Ayarlar › Register'lar sekmesinde seçilenler)
    renderWatchBar($("watch"), p, v);

    // Flash tablosu
    let fh = "<tr><th></th><th>" + t("addr") + "</th><th>" + t("bytes") + "</th><th>" + t("label") + '</th><th title="' + t("cycColHint") + '">' + t("cycCol") + "</th><th>" + t("instr") + "</th></tr>";
    FLASH.forEach((f, k) => {
      if (f.gap) { fh += '<tr class="gap"><td colspan="6">' + L(f.gap) + "</td></tr>"; return; }
      const isExec = k === s.row, isPc = k === pcRow;
      fh += '<tr id="fr' + k + '" class="' + (isExec ? "exec" : "") + '"><td class="badges">' + (isExec ? '<span class="b exec">EXEC</span>' : "") + (isPc ? '<span class="b pc">PC</span>' : "") +
            "</td><td>" + f.a + "h</td><td>" + f.b.join(" ") + '</td><td class="lbl">' + (f.lab || "") + "</td><td>" + (f.form ? cycBadge(A51.cyclesOf(f.form)) : "") + "</td><td>" + f.asm + "</td></tr>";
    });
    $("fTab").innerHTML = fh;
    if (model.scrollFlash) { const el = $("fr" + (s.row >= 0 ? s.row : pcRow)); if (el) { const w = $("fWrap"); const top = el.offsetTop - w.clientHeight / 2; w.scrollTop = Math.max(0, top); } }

    // RAM
    const sp = parseInt(v.sp, 16);
    if (grid) {
      let rh = "<tr><th></th>" + [...Array(16)].map((_, i) => "<th>" + i.toString(16).toUpperCase() + "</th>").join("") + "</tr>";
      for (let r = 0; r < 8; r++) {
        rh += "<tr><th>" + r.toString(16).toUpperCase() + "0</th>";
        for (let c = 0; c < 16; c++) {
          const a = r * 16 + c, k = "m" + h2x(a), val = v[k];
          const cls = [];
          if (val === "??") cls.push("u");
          if (a >= v.bank && a < v.bank + 8) cls.push("bk");
          if (a > v.spBase && a <= sp) cls.push("st");
          if (p[k] !== val) cls.push("cg");
          if (a === sp) cls.push("sp");
          rh += '<td class="' + cls.join(" ") + '" title="' + h2x(a) + 'h">' + val + "</td>";
        }
        rh += "</tr>";
      }
      $("rTab").innerHTML = rh;
    } else {
      let rh = "<tr><th>" + t("addr") + "</th><th>" + t("value") + '</th><th class="colRegion">' + t("region") + "</th><th>" + t("state") + "</th></tr>";
      model.RAM_ADDRS.forEach(a => {
        const n = parseInt(a, 16), key = "m" + a;
        const region = t("bank") + " " + (n < 8 ? "0 · R" + n : "1 · R" + (n - 8));
        let tag = "";
        if (n === sp) tag = '<span class="b sp">SP</span>';
        if (n >= 8 && n <= sp) tag += '<span class="b stack">STACK</span>';
        else if (n >= 8 && n > sp && v[key] !== "??") tag = '<span class="b stale">OLD</span>';
        rh += "<tr><td>" + a + "h</td><td" + (n >= 8 && n > sp ? ' class="dimv"' : "") + ">" + showVal(p[key], v[key]) +
              '</td><td class="reg2 colRegion">' + region + "</td><td>" + tag + "</td></tr>";
      });
      $("rTab").innerHTML = rh;
    }

    // Açıklama
    if (s.row < 0 || !FLASH[s.row].b) $("opv").innerHTML = '<div class="formula">' + t("noInstr") + "</div>";
    else {
      const info = model.opcodeInfo(s.row);
      $("opv").innerHTML = '<div class="bytes">' + info.bytes.map(b => '<div class="byte"><div class="addr mono">flash[' + b.addr + ']</div><div class="hex mono">' + b.hex +
        'h <span class="bin">' + bin8(b.hex) + '</span></div><div class="mean">' + L(b.mean) + "</div></div>").join("") + "</div>";
    }
    $("ops").innerHTML = s.ops.map(o => "<li>" + L(o) + "</li>").join("");
    const extra = (s.row >= 0 && FLASH[s.row].b) ? L(model.opcodeInfo(s.row).formula) : "";
    $("note").innerHTML = escHtml(L(s.n)) + (extra ? '<div class="noteExtra">' + escHtml(extra) + "</div>" : "");
    $("flow").innerHTML = drawFlow(model, s, v, pcRow);
    renderPeriph(s, p, v);
    renderRun();
    syncChart();
    if (chart) chart.update("none");
    animateStep($("flow"));
  }

  /**
   * Portları bit düzeyinde çizer: latch (o adımdaki SFR), dış giriş (sıradaki komutun göreceği seviye),
   * pin (latch AND dış giriş) ve yön. Bir önceki adıma göre değişen bitler vurgulanır.
   * @param {StepState} p - Önceki adımın durumu.
   * @param {StepState} v - Bu adımın durumu.
   */
  function renderPorts(p, v) {
    // Dört port her zaman gösterilir; modelde kullanım bilgisi yoksa bütün pinler "kullanılmıyor" sayılır
    const NONE = { write: 0, read: 0 }, use = model.portUse || {}, used = [0x80, 0x90, 0xA0, 0xB0];
    const st = STEPS[cur].cpu, stP = (STEPS[cur - 1] || STEPS[cur]).cpu;
    const extOf = (c, a) => (c ? c.ext[a] : 0xFF), pinOf = (c, a, latch) => (c ? A51.pinLevel(c, a) : latch);
    const bits = [7, 6, 5, 4, 3, 2, 1, 0];
    const ROLE = { out: ["roleOut", "roleOutTip"], in: ["roleIn", "roleInTip"], io: ["roleIo", "roleIoTip"], free: ["roleFree", "roleFreeTip"] };
    let h = '<div class="portGrid">';
    used.forEach(a => {
      const n = portName(a), u = use[a] || NONE;
      const latch = parseInt(v.regs[n], 16), latchP = parseInt(p.regs[n], 16);
      const ext = extOf(st, a), pin = pinOf(st, a, latch), pinP = pinOf(stP, a, latchP);
      const chg = (x, y, b) => ((x ^ y) >> b & 1 ? " chg" : "");
      h += '<table class="mono port"><tr><th>' + n + " <small>" + h2x(a) + "h</small></th>" + bits.map(b => "<th>." + b + "</th>").join("") + "<th>hex</th></tr>";
      h += '<tr><th title="' + t("portLatchHint") + '">' + t("portLatch") + "</th>" + bits.map(b => '<td class="' + chg(latch, latchP, b) + '">' + (latch >> b & 1) + "</td>").join("") + "<td>" + h2x(latch) + "h</td></tr>";
      h += '<tr><th title="' + t("portExtHint") + '">' + t("portExt") + "</th>" + bits.map(b => {
        if (roleOf(u, b) === "out" && !(a === 0x90 && A51.coreOf().aduc)) return '<td class="locked" title="' + t("portLocked") + '">·</td>';
        if (!model.setInput) return '<td class="fixed" title="' + t("portFixed") + '">' + (ext >> b & 1) + "</td>";
        const on = ext >> b & 1;
        return '<td class="in"><button class="swb ' + (on ? "on" : "off") + '" data-port="' + a + '" data-bit="' + b + '" title="' + t("portClick") + " " + n + "." + b + '">' + on + "</button></td>";
      }).join("") + "<td>" + h2x(ext) + "h</td></tr>";
      h += '<tr><th title="' + t("portPinHint") + '">' + t("portPin") + "</th>" + bits.map(b => {
        const masked = roleOf(u, b) !== "out" && !(latch >> b & 1) && (ext >> b & 1);
        return '<td class="' + (pin >> b & 1 ? "hi" : "lo") + chg(pin, pinP, b) + (masked ? " masked" : "") + '"' + (masked ? ' title="' + t("portMasked") + '"' : "") + ">" + (pin >> b & 1) + "</td>";
      }).join("") + "<td>" + h2x(pin) + "h</td></tr>";
      h += "<tr><th>" + t("portDir") + "</th>" + bits.map(b => { const r = roleOf(u, b); return '<td class="role ' + r + '" title="' + t(ROLE[r][1]) + '">' + t(ROLE[r][0]) + "</td>"; }).join("") + "<td></td></tr></table>";
    });
    $("ports").innerHTML = h + '</div><div class="portNote">' + t("portLegend") +
      (A51.coreOf().aduc ? " " + L(T2("ADuC841: Port 1 is input only (analog or digital); writing 1 to a P1 bit selects analog input, 0 digital input.", "ADuC841: Port 1 yalnızca giriştir (analog ya da dijital); P1 bitine 1 yazmak analog, 0 yazmak dijital girişi seçer.")) : "") + "</div>";
  }

  /**
   * Sağ sütun: sekme düğmeleri ve seçili sekmenin içeriği.
   * @param {Step} s
   * @param {StepState} p
   * @param {StepState} v
   */
  function renderPeriph(s, p, v) {
    const tabs = [["ports", T2("Ports", "Portlar")], ["osc", T2("Oscillator", "Osilatör")]];
    if (eng) tabs.push(["timers", T2("Timers", "Timer")], ["irq", T2("Interrupts", "Kesme")]);
    if (eng && A51.coreOf().aduc) tabs.push(["adc", T2("ADC", "ADC")], ["dac", T2("DAC", "DAC")], ["pwm", T2("PWM", "PWM")]);
    if (!tabs.some(x => x[0] === ui.tab)) ui.tab = "ports";
    $("ptabs").innerHTML = tabs.map(([id, nm]) => '<button data-tab="' + id + '" class="' + (id === ui.tab ? "on" : "") + '">' + L(nm) + "</button>").join("");
    if (ui.tab === "ports") { renderPorts(p, v); return; }
    const ctx = { model, s, v, st: STEPS[cur].cpu, ui, auto: run.mode === "auto" };
    $("ports").innerHTML = { osc: renderOsc, timers: renderTimers, irq: renderIrq, adc: renderAdc, dac: renderDac, pwm: renderPwm }[ui.tab](ctx);
  }

  // === Sağ sütun olayları: sekme, pin girişi, kesme tetikleme, ADC işareti, saat ===
  $("ptabs").onclick = e => { const b = e.target.closest("[data-tab]"); if (!b) return; ui.tab = b.dataset.tab; ls.set("eem305.ptab", ui.tab); render(); };
  $("ports").onclick = e => {
    const sw = e.target.closest("[data-port]");
    if (sw && model.setInput) { model.setInput(cur, +sw.dataset.port, +sw.dataset.bit); render(); return; }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "irq" && model.trigger) { model.trigger(cur, b.dataset.id); render(); }
    else if (b.dataset.act === "preset") setClockUi(A51.CLOCK.core, +b.dataset.mhz);
    else if (b.dataset.act === "sigPreset") applySignal(b.dataset.expr);
  };
  $("ports").onchange = e => {
    const el = e.target, act = el.dataset.act;
    if (act === "core") setClockUi(el.value, A51.CLOCK.mhz);
    else if (act === "mhz") { const f = parseFloat(el.value); if (f > 0) setClockUi(A51.CLOCK.core, f); }
    else if (act === "adcCh") { ui.adcCh = +el.value; ui.sigErr = ""; render(); }
    else if (act === "sig") applySignal(el.value);
  };

  /**
   * Seçili ADC kanalının işaret modelini değiştirir (bu adımdan sonrası yeniden hesaplanır).
   * @param {string} expr
   */
  function applySignal(expr) {
    if (!model.setSignal) return;
    const ch = ui.adcCh ?? A51.adcConfig(STEPS[cur].cpu).ch;
    ui.sigErr = model.setSignal(cur, ch, expr);
    if (ui.sigErr) ui.sigErr = L(T2("Invalid expression near: ", "Geçersiz ifade, şurada: ")) + ui.sigErr;
    render();
  }

  /**
   * Çekirdek ya da kristal değişikliği. Kristal değişirse Code Lab bu adımdan itibaren yeni süreyle yeniden hesaplanır;
   * çekirdek değişirse program baştan başlar (komut süreleri ve çevre birimleri değişir).
   * @param {string} core
   * @param {number} mhz
   */
  function setClockUi(core, mhz) {
    if (stopRun) stopRun();
    if (eng) { if (core !== A51.CLOCK.core) { labState.model = null; ls.set(stepKey, 0); } else eng.restore(cur); }
    navState.restoreStep = true;
    updateSetting("core", core); setSetting("xtal", mhz);
  }

  // === Zaman çizelgesi: tıklanan adıma atlar. Adım sayısı değişince (canlı motor) yeniden kurulur. ===
  let chart = createTimeline($("tl"), STEPS, () => cur, x => { cur = x; render(); }), chartLen = STEPS.length, chartAt = 0;
  /** Zaman çizelgesini adım listesiyle eşitler (otomatik çalıştırmada en fazla 2 kez/s). */
  function syncChart() {
    if (STEPS.length === chartLen) return;
    const now = performance.now();
    if (run.on && now - chartAt < 500) return;
    chartAt = now; chartLen = STEPS.length;
    if (chart) chart.destroy();
    chart = createTimeline($("tl"), STEPS, () => Math.min(cur, STEPS.length - 1), x => { cur = x; render(); });
  }

  /** Motor yeni adım üretir; eski adımlar silindiyse (bellek penceresi) gösterilen adım kaydırılır. @returns {boolean} */
  function grow() {
    if (!eng || eng.done) return false;
    eng.step();
    if (eng.base !== base) { cur -= eng.base - base; base = eng.base; if (cur < 0) cur = 0; }
    return true;
  }

  // === Otomatik çalıştırma: her adım kendi süresi (dt) × ölçek kadar ekranda kalır ===
  // Ölçekler: pozitif değer = zaman ölçeği (ekrandaki süre = simülasyon süresi × ölçek);
  // negatif değer = sabit hız (her adım |değer| ms ekranda kalır, komutun gerçek süresinden bağımsız)
  const SCALES = [1, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, -500, -1000, -2000, -5000];
  // Çalıştırma durumu. mode: "manual" (düğmeler / ok tuşları) | "auto" (Run ile kendiliğinden ilerler).
  // realMs / simUs: önceki çalıştırma aralıklarında geçen gerçek süre (ms) ve simülasyon zamanı (µs);
  // segStart / segSim: içinde bulunulan aralığın başladığı an ve simülasyon zamanı; adv: son adım geçişinin anı (canlı grafik için).
  const run = { on: false, timer: null, last: 0, debt: 0, scale: +ls.get("eem305.scale", 1e6) || 1e6, mode: ls.get("eem305.runMode", "manual"),
    realMs: 0, simUs: 0, segStart: 0, segSim: 0, adv: 0, clk: null };
  $("selScale").innerHTML = SCALES.map(k => '<option value="' + k + '"' + (k === run.scale ? " selected" : "") + ">" +
    (k < 0 ? L(T2("Fixed: every step ", "Sabit: her adım ")) + L(A51.fmtUs(-k * 1000)) :
     "×" + k.toLocaleString(lang()) + (k === 1 ? L(T2(" (real time)", " (gerçek zaman)")) : " · 1 µs → " + L(A51.fmtUs(k)))) + "</option>").join("");
  $("selScale").onchange = () => { run.scale = +$("selScale").value; ls.set("eem305.scale", run.scale); renderRun(); };
  /** Adımın ekrandaki süresi (ms). Süresi 0 olan mikro adımlar yavaş ölçekte de görünsün diye en az 250 ms. */
  const stepMs = s => { if (run.scale < 0) return -run.scale; const ms = (s.dt || 0) * run.scale / 1000; return ms > 0 ? ms : run.scale >= 1e5 ? 250 : 0; };
  /** Sayfadan çıkıldıysa (adres değişti) zamanlayıcılar durur. @returns {boolean} */
  // Bu SimView'in kendi öğeleri. Kimlikle aramak (`$("simT")`) yetmez: Reset ya da bir ayar sayfayı yeniden kurunca
  // yeni sayfada aynı kimlikli öğeler olur ve eski SimView'in zamanlayıcıları "hâlâ sayfadayım" sanıp çalışmayı sürdürür
  // (iki simülasyon aynı ekrana sırayla çizer). Öğe nesnesinin kendisi sayfadan kalkınca `isConnected` false olur.
  const simTEl = $("simT"), scopeEl = $("scope"), scopeInfoEl = $("scopeInfo"), scopeClkEl = $("scopeClk");
  const gone = () => { if (simTEl.isConnected) return false; run.on = false; clearTimeout(run.timer); clearInterval(run.clk); return true; };
  function tick() {
    if (!run.on || gone()) return;
    const now = performance.now();
    run.debt += now - run.last; run.last = now;
    let moved = false, guard = 0, wait = 40;
    while (guard++ < 5000) {
      if (cur >= STEPS.length - 1 && !grow()) { stopRun(); break; }
      const ms = stepMs(STEPS[cur + 1]);
      if (ms > run.debt) { wait = Math.max(16, Math.min(ms - run.debt, 1000)); break; }
      run.debt -= ms; cur++; moved = true; run.adv = now - run.debt;
      if (STEPS[cur].stop) { stopRun(); break; }
    }
    if (guard >= 5000) run.debt = 0;
    // Ekran en fazla ~10 kez/s yeniden çizilir (hızlı ölçeklerde her adımı çizmek tarayıcıyı kilitler); duruşta hemen çizilir
    if (moved) run.dirty = true;
    if (run.dirty && (!run.on || now - (run.drawn || 0) >= 100)) { run.dirty = false; run.drawn = now; render(); }
    if (run.on) run.timer = setTimeout(tick, run.dirty ? Math.min(wait, 100) : wait);
  }
  function startRun() {
    if (run.mode !== "auto") return;
    run.on = true; run.last = run.adv = run.segStart = performance.now(); run.debt = 0; run.segSim = scopeT(STEPS, cur);
    clearInterval(run.clk); run.clk = setInterval(renderClock, 100);
    renderRun(); tick();
  }
  function stopRun() {
    if (gone()) return;
    if (run.on) { run.realMs += performance.now() - run.segStart; run.simUs += scopeT(STEPS, cur) - run.segSim; }
    run.on = false; clearTimeout(run.timer); clearInterval(run.clk);
    if (run.dirty) { run.dirty = false; render(); } else renderRun();   // bekleyen çizim varsa ekran son adımı göstersin
  }
  /** Manuel / otomatik mod seçimi; manuele geçince çalışma durur. @param {string} m */
  function setMode(m) { if (m === "manual") stopRun(); run.mode = m; ls.set("eem305.runMode", m); renderRun(); }
  $("bRun").onclick = () => run.on ? stopRun() : startRun();
  $("mMan").onclick = () => setMode("manual"); $("mAuto").onclick = () => setMode("auto");
  /** Geçen gerçek süre: dakika:saniye.onda biri (ör. 1:05.3). @param {number} ms @returns {string} */
  const fmtClock = ms => { const d = Math.floor(ms / 100), m = Math.floor(d / 600), sec = (d % 600) / 10; return m + ":" + (sec < 10 ? "0" : "") + sec.toLocaleString(lang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
  /**
   * Süre bilgisi (sabit genişlikte iki satır; metin uzayıp kısalınca üst şerit kaymaz):
   *  1. simülasyon zamanı · otomatik modda sıradaki adımın ekrandaki süresi
   *  2. otomatik modda "Run"dan beri geçen gerçek süre ve simülasyon zamanı (duraklatılan aralıklar sayılmaz)
   */
  function renderClock() {
    if (gone()) return;
    const tt = STEPS[cur].v.t || 0, auto = run.mode === "auto";
    // Çalışırken simülasyon zamanı ve sıradaki adıma kalan süre canlı akar (yavaş ölçekte bir adım dakikalar sürebilir)
    const live = run.on ? scopeNow() : tt;
    let l1 = "sim " + L(A51.fmtUs(live)), l2 = "";
    if (auto) {
      const nx = STEPS[cur + 1] || STEPS[cur], ms = stepMs(nx);
      l1 += " · " + (run.on ? L(T2("next step in ", "sıradaki adım ")) + L(A51.fmtUs(Math.max(0, ms - (performance.now() - run.adv)) * 1000)) + L(T2("", " sonra"))
                            : L(T2("next ", "sıradaki ")) + L(A51.fmtUs(ms * 1000)));
      const real = run.realMs + (run.on ? performance.now() - run.segStart : 0), sim = run.simUs + (run.on ? live - run.segSim : 0);
      l2 = '<span class="' + (run.on ? "live" : "") + '">' + (run.on ? "● " : "⏸ ") + L(T2("since Run ", "Run'dan beri ")) + "<b>" + fmtClock(real) + "</b> · sim " + L(A51.fmtUs(sim)) + "</span>";
    }
    $("simT").innerHTML = "<span>" + l1 + "</span><span>" + l2 + "</span>";
    $("simT").title = L(T2("Simulated time since reset; in Auto mode also the real time elapsed since Run (pauses excluded, cleared by Reset)",
                           "Reset'ten beri geçen simülasyon zamanı; otomatik modda ayrıca Run'dan beri geçen gerçek süre (duraklatmalar sayılmaz, Reset sıfırlar)"));
  }
  /** Çalıştırma çubuğu: mod düğmeleri, Run, ölçek ve süreler. */
  function renderRun() {
    const auto = run.mode === "auto";
    $("mMan").classList.toggle("on", !auto); $("mAuto").classList.toggle("on", auto);
    // Manuel modda Run ve ölçek görünür ama pasiftir: çubuğun genişliği iki modda aynı kalır (araç çubuğu kaymaz)
    $("bRun").disabled = !auto; $("selScale").disabled = !auto;
    $("bRun").title = auto ? "" : L(T2("Switch to Auto to run", "Çalıştırmak için Otomatik'e geçin"));
    $("bRun").innerHTML = run.on ? "⏸ " + L(T2("Pause", "Duraklat")) : "▶ " + L(T2("Run", "Çalıştır"));
    document.body.classList.toggle("running", run.on);
    renderClock();
  }

  // === Osilatör ve sinyaller (veri akışı kartının altında, her iki modda): sim/scope.js ===
  // Sağ kenar "şimdi"dir; çalışırken bir adımın süresi boyunca gerçek zamanla akar.
  // Manuelde Next / Back ile adım değişince grafik yeni zamana 450 ms'de kayarak geçer (sıçramaz).
  const glide = { from: 0, to: 0, at: 0 };
  const scopeNow = () => {
    const t0 = STEPS[cur].v.t || 0, nx = STEPS[cur + 1], now = performance.now();
    if (run.on && nx) {
      const ms = stepMs(nx);
      glide.to = glide.from = t0 + (ms > 0 ? Math.min(1, (now - run.adv) / ms) : 0) * ((nx.v.t || 0) - t0);
      return glide.to;
    }
    if (t0 !== glide.to) { glide.from = glideAt(now); glide.to = t0; glide.at = now; }
    return glideAt(now);
  };
  /** Geçişin o anki zamanı (yumuşak bitiş). @param {number} now @returns {number} */
  const glideAt = now => { const k = Math.min(1, (now - glide.at) / 450), e = 1 - Math.pow(1 - k, 3); return glide.from + (glide.to - glide.from) * e; };
  (function scopeLoop() {
    let last = 0;
    const frame = now => {
      if (!scopeEl.isConnected) return;   // bu SimView'in sayfası kalktı: döngü biter
      if (now - last > 33) {
        last = now;
        drawScope(scopeEl, scopeInfoEl, { steps: STEPS, cur, tNow: scopeNow(), scale: run.mode === "auto" ? run.scale : null, portUse: model.portUse, clkEl: scopeClkEl });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  })();

  /**
   * Gösterilen adımı `d` kadar kaydırır (sınırlar içinde) ve yeniden çizer.
   * @param {number} d - `+1` ileri, `-1` geri.
   * @returns {void}
   */
  const go = d => {
    if (d > 0 && cur >= STEPS.length - 1) grow();
    const n = Math.min(STEPS.length - 1, Math.max(0, cur + d));
    if (n !== cur) { cur = n; render(); }
  };
  $("bNext").onclick = () => go(1);
  $("bPrev").onclick = () => go(-1);
  /**
   * Her şeyi başa döndürür: çalışma durur, adım 0'a dönülür, kullanıcının verdiği pin girişleri, kesme tetiklemeleri ve
   * geçen süre silinir. Model baştan kurulur (Code Lab: emülatör yeniden başlatılır; ADC işaret modelleri ve saat ayarı korunur).
   */
  function resetAll() {
    stopRun();
    if (eng) labState.model = null;
    ls.set(stepKey, 0); navState.restoreStep = false;
    route();
  }
  $("bReset").onclick = resetAll;
  $("bBack").onclick = () => { stopRun(); location.hash = "#/"; };
  // Ayarlar'a giderken dönüş adresi hatırlanır ("Simülasyona Dön" butonu için)
  $("bSet").onclick = () => { navState.returnTo = location.hash; location.hash = "#/settings"; };
  $("bRegs").onclick = () => { navState.returnTo = location.hash; location.hash = "#/settings/registers"; };
  if (model.extra) $("bExtra").onclick = model.extra.onClick;
  setKeyHandler(e => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (e.key === "Home") { e.preventDefault(); resetAll(); }
    else if (e.key === "End") { e.preventDefault(); cur = STEPS.length - 1; render(); }
    else if (e.key === " " && run.mode === "auto") { e.preventDefault(); run.on ? stopRun() : startRun(); }
  });
  render();
}

/**
 * Makine çevrimi rozeti: flash tablosunun "cycle" sütununda yalnızca sayı (ör. "2"); üzerine gelince süre; rengi süreye göre değişir (1 cycle sade, 2 cycle turuncu, 4 cycle kırmızı).
 * @param {number} n - Makine çevrimi.
 * @returns {string} HTML.
 */
function cycBadge(n) {
  return '<span class="mc mc' + Math.min(n, 4) + '" title="' + n + " " + t("cycCol") + " = " + L(A51.fmtUs(n * A51.cycleUs())) + " (" + A51.coreOf().name + ", " + A51.CLOCK.mhz + ' MHz)">' + n + "</span>";
}

/** Port adresinin adı (90h > "P1"). @param {number} a @returns {string} */
const portName = a => A51.PORTS[a];

/** Pinin rolü ("out" | "in" | "io" | "free"). @param {PortUsage} u @param {number} b @returns {string} */
const roleOf = (u, b) => A51.pinRole(u, b);
