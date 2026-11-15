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
 * @version     1.2.0 (2026-11-15)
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
  const { FLASH, ROW, STEPS } = model;
  const grid = model.ramMode === "grid";
  root.innerHTML =
    '<div class="simPage"><div class="simHead">' +
      '<div class="toolbar"><button class="btn" id="bBack">' + ic("arrow-left") + t("back") + "</button>" + (model.extra ? '<button class="btn" id="bExtra">' + ic("pencil-line") + model.extra.label + "</button>" : "") +
      '<span class="chip">' + COURSE.code + '</span><span class="title">' + L(model.title) + '</span><span class="spacer"></span>' +
      '<span class="keys">' + t("keysHint") + '</span><button class="btn" id="bRegs" title="' + t("watchEditHint") + '">' + ic("list-checks") + t("watchEdit") + '</button><button class="iconBtn" id="bSet" title="' + t("settings") + '">' + ic("settings") + "</button></div>" +
      '<div class="progress"><div id="prog"></div></div>' +
      '<div class="headRow"><div class="stepInfo"><div><span class="stepTitle" id="sTitle"></span><span class="stepSub" id="sSub"></span></div><div class="pills" id="sLine"></div></div>' +
      '<div class="ctrl"><div class="ctrlBtns"><button class="btn big" id="bReset" title="Home">' + ic("rotate-ccw") + t("reset") + '</button><button class="btn big" id="bPrev" title="←">' + ic("chevron-left") + t("prev") +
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
        '<div class="legend"><span><span class="sw" style="background:var(--chg)"></span>' + t("lgFlow") + '</span><span><span class="sw" style="background:var(--pc)"></span>' + t("lgPcPtr") + '</span><span><span class="sw" style="background:var(--accent)"></span>' + t("lgSpPtr") + "</span></div></section>" +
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
    $("cnt").textContent = t("step") + " " + cur + " / " + (STEPS.length - 1);
    $("prog").style.width = (cur / Math.max(1, STEPS.length - 1) * 100) + "%";
    $("sTitle").textContent = L(s.t);
    $("sSub").innerHTML = L(s.sub) + (s.stop ? '<span class="stopBadge">' + t("stopped") + "</span>" : "");
    $("bPrev").disabled = cur === 0;
    $("bNext").disabled = cur === STEPS.length - 1;

    const pcKnown = v.pcl !== "--", pcAddr = v.pch + v.pcl;
    const pcRow = pcKnown ? ROW[pcAddr] : undefined;
    const execTxt = s.row < 0 ? t("noneYet") : FLASH[s.row].asm + " @ " + FLASH[s.row].a + "h";
    const pcTxt = pcKnown ? pcAddr + "h > " + (pcRow !== undefined ? FLASH[pcRow].asm : t("noInstrAt")) : t("loading");
    $("sLine").innerHTML = '<span class="pill exec mono"><b>EXEC</b> ' + execTxt + '</span><span class="pill pcp mono"><b>PC</b> ' + t("pointsTo") + " " + pcTxt + "</span>";

    $("regs").innerHTML = model.cards(p, v).map(c => '<div class="reg' + (c[1] !== c[2] ? " changed" : "") + '"><div class="name">' + c[0] + '</div><div class="val mono">' + showVal(c[1], c[2]) + "</div></div>").join("");
    // İzlenen register'lar (Ayarlar › Register'lar sekmesinde seçilenler)
    renderWatchBar($("watch"), p, v);

    // Flash tablosu
    let fh = "<tr><th></th><th>" + t("addr") + "</th><th>" + t("bytes") + "</th><th>" + t("label") + "</th><th>" + t("instr") + "</th></tr>";
    FLASH.forEach((f, k) => {
      if (f.gap) { fh += '<tr class="gap"><td colspan="5">' + L(f.gap) + "</td></tr>"; return; }
      const isExec = k === s.row, isPc = k === pcRow;
      fh += '<tr id="fr' + k + '" class="' + (isExec ? "exec" : "") + '"><td class="badges">' + (isExec ? '<span class="b exec">EXEC</span>' : "") + (isPc ? '<span class="b pc">PC</span>' : "") +
            "</td><td>" + f.a + "h</td><td>" + f.b.join(" ") + '</td><td class="lbl">' + (f.lab || "") + "</td><td>" + f.asm + "</td></tr>";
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
    if (chart) chart.update("none");
    animateStep($("flow"));
  }

  // === Zaman çizelgesi: tıklanan adıma atlar ===
  const chart = createTimeline($("tl"), STEPS, () => cur, x => { cur = x; render(); });

  /**
   * Gösterilen adımı `d` kadar kaydırır (sınırlar içinde) ve yeniden çizer.
   * @param {number} d - `+1` ileri, `-1` geri.
   * @returns {void}
   */
  const go = d => { const n = Math.min(STEPS.length - 1, Math.max(0, cur + d)); if (n !== cur) { cur = n; render(); } };
  $("bNext").onclick = () => go(1);
  $("bPrev").onclick = () => go(-1);
  $("bReset").onclick = () => { cur = 0; render(); };
  $("bBack").onclick = () => location.hash = "#/";
  // Ayarlar'a giderken dönüş adresi hatırlanır ("Simülasyona Dön" butonu için)
  $("bSet").onclick = () => { navState.returnTo = location.hash; location.hash = "#/settings"; };
  $("bRegs").onclick = () => { navState.returnTo = location.hash; location.hash = "#/settings/registers"; };
  if (model.extra) $("bExtra").onclick = model.extra.onClick;
  setKeyHandler(e => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (e.key === "Home") { e.preventDefault(); cur = 0; render(); }
    else if (e.key === "End") { e.preventDefault(); cur = STEPS.length - 1; render(); }
  });
  render();
}
