/**
 * @file        src/js/pages/settings.js
 * @summary     Ayarlar sayfası (`#/settings`, `#/settings/registers`).
 * @description İki sekme vardır:
 *                - Genel: dil, tema, akış animasyonu, kaldığın yerden devam.
 *                - Register'lar: canlı izlenecek register'ların seçimi ve değer biçimi.
 *              Sekmeler ayrı adreslerdir; böylece simülasyondaki "Register'lar" düğmesi doğrudan
 *              `#/settings/registers`'a gidebilir.
 *
 *              Kaydetme davranışı:
 *                - Genel sekmedeki seçimler `setSetting()` ile kaydedilir ve bütün ekran yeniden çizilir
 *                  (dil/tema her yeri etkiler).
 *                - Register onay kutuları `updateSetting()` ile kaydedilir; ekran yeniden çizilmez,
 *                  yalnızca sayaçlar güncellenir (kaydırma konumu korunur).
 *                - "Varsayılan Ayarlara Dön" tarayıcıdaki kaydı silip `SETTING_DEFAULTS`'a döner.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Seçenek grubu (yan yana düğmeler) üretir; her düğme bir ayar değerini temsil eder.
 * Seçili değerin düğmesi vurgulanır.
 * @param {keyof Settings} key - Ayarın adı.
 * @param {Array<Array>} opts - `[[değer, etiket], …]`.
 * @returns {string} HTML metni.
 */
const seg = (key, opts) => '<div class="seg">' + opts.map(([v, lbl]) =>
  '<button data-k="' + key + '" data-v=\'' + JSON.stringify(v) + '\' class="' + (settings[key] === v ? "on" : "") + '">' + lbl + "</button>").join("") + "</div>";
/**
 * Ayarlar sayfasında tek bir satır: solda ad ve açıklama, sağda kontrol.
 * @param {string} lbl - Ayarın adı.
 * @param {string} hint - Kısa açıklama.
 * @param {string} ctl - Kontrolün HTML'i (ör. {@link seg} çıktısı).
 * @returns {string} HTML metni.
 */
const row = (lbl, hint, ctl) => '<div class="setRow"><div><div class="setLbl">' + lbl + '</div><div class="hint">' + hint + "</div></div><div>" + ctl + "</div></div>";

// === Genel sekmesi ===

/**
 * Genel sekmesinin HTML'i.
 * @returns {string}
 */
function generalTab() {
  return row(t("setLang"), t("setLangHint"), seg("lang", [["en", "English"], ["tr", "Türkçe"]])) +
    row(t("setTheme"), t("setThemeHint"), seg("theme", [["system", t("themeSystem")], ["light", t("themeLight")], ["dark", t("themeDark")]])) +
    row(t("setAnim"), t("setAnimHint"), seg("animation", [[true, t("on")], [false, t("off")]])) +
    row(t("setResume"), t("setResumeHint"), seg("resume", [[true, t("yes")], [false, t("no")]]));
}

// === Register'lar sekmesi ===

/**
 * Register'lar sekmesinin HTML'i: gruplar hâlinde onay kutuları, değer biçimi ve sayaç.
 * @returns {string}
 */
function registersTab() {
  const sel = new Set(settings.watchRegs || []);
  const groups = REGISTER_GROUPS.map(g => {
    const regs = REGISTERS.filter(r => r.group === g.id);
    return '<div class="regGroup" data-g="' + g.id + '"><label class="regGroupHead"><input type="checkbox" class="gChk" data-g="' + g.id + '">' + L(g.title) +
      '<span class="regGroupCount" data-gc="' + g.id + '"></span></label><div class="regGrid">' +
      regs.map(r => '<label class="regItem"><input type="checkbox" class="rChk" value="' + r.id + '"' + (sel.has(r.id) ? " checked" : "") + ">" +
        '<span class="regBody"><span class="regTop"><b class="mono">' + r.id + '</b><span class="regMeta mono">' + (r.addr ? r.addr + "h · " : "") + r.bits + " bit · " + t("regReset") + " " + r.reset + "</span></span>" +
        '<span class="regDesc">' + escHtml(L(r.desc)) + "</span>" + (r.fields ? '<span class="regFields mono">' + r.fields.join(" ") + "</span>" : "") + "</span></label>").join("") +
      "</div></div>";
  }).join("");
  return '<p class="regsLead">' + t("regsLead") + "</p>" +
    '<div class="regsBar"><div class="regsBarLeft"><span class="setLbl">' + t("watchFormat") + "</span>" +
    seg("watchFormat", [["hex", "Hex"], ["bin", t("fmtBin")], ["dec", t("fmtDec")]]) + "</div>" +
    '<div class="regsBarRight"><span class="regsCount mono" id="regsCount"></span><button class="btn" id="regsAll">' + ic("square-check") + t("regsAll") +
    '</button><button class="btn" id="regsNone">' + t("regsNone") + "</button></div></div>" +
    groups + '<div class="infoBox">' + t("regsNote") + "</div>";
}

/**
 * Register'lar sekmesindeki onay kutularının olaylarını bağlar: seçimi ayara yazar,
 * sayaçları ve grup kutularını (tümü / kısmen seçili) günceller.
 * @returns {void}
 */
function bindRegisterTab() {
  const boxes = [...app.querySelectorAll(".rChk")];
  const sync = () => {
    const ids = boxes.filter(b => b.checked).map(b => b.value);
    // Seçim sırası katalog sırasıyla aynı tutulur (izleme şeridi bu sırayla çizilir)
    updateSetting("watchRegs", REGISTERS.map(r => r.id).filter(id => ids.includes(id)));
    $("regsCount").textContent = t("regsCount").replace("{n}", ids.length).replace("{total}", REGISTERS.length);
    REGISTER_GROUPS.forEach(g => {
      const gb = boxes.filter(b => b.closest(".regGroup").dataset.g === g.id), on = gb.filter(b => b.checked).length;
      const gChk = app.querySelector('.gChk[data-g="' + g.id + '"]');
      gChk.checked = on === gb.length; gChk.indeterminate = on > 0 && on < gb.length;
      app.querySelector('[data-gc="' + g.id + '"]').textContent = on + " / " + gb.length;
    });
  };
  boxes.forEach(b => b.onchange = sync);
  app.querySelectorAll(".gChk").forEach(g => g.onchange = () => {
    boxes.filter(b => b.closest(".regGroup").dataset.g === g.dataset.g).forEach(b => { b.checked = g.checked; });
    sync();
  });
  $("regsAll").onclick = () => { boxes.forEach(b => { b.checked = true; }); sync(); };
  $("regsNone").onclick = () => { boxes.forEach(b => { b.checked = false; }); sync(); };
  sync();
}

// === Sayfa ===

/**
 * Ayarlar sayfasını `#app` içine çizer.
 * @param {"general"|"registers"} [tab="general"] - Açılacak sekme.
 * @returns {Promise<void>}
 */
async function renderSettings(tab = "general") {
  const tabLink = (id, href, label) => '<a class="tab' + (tab === id ? " on" : "") + '" href="' + href + '">' + label + "</a>";
  const back = navState.returnTo ? '<button class="btn" id="backSim">' + ic("arrow-left") + t("backToSim") + "</button>" : "";
  app.innerHTML = '<div class="wrap" style="max-width:' + (tab === "registers" ? 1080 : 820) + 'px"><div class="card">' +
    '<div class="setHead"><h2>' + t("setTitle") + "</h2>" + back + "</div>" +
    '<div class="tabs">' + tabLink("general", "#/settings", t("setTabGeneral")) + tabLink("registers", "#/settings/registers", ic("list-checks") + t("setTabRegs")) + "</div>" +
    (tab === "registers" ? registersTab() : generalTab()) +
    '<div class="saveBar"><button class="btn" id="resetDef">' + t("resetDefaults") + '</button><span class="saveMsg" id="saveMsg"></span></div>' +
    '<div class="infoBox">' + t("persistInfo") + "</div></div></div>";

  app.querySelectorAll(".seg button").forEach(b => b.onclick = () => setSetting(b.dataset.k, JSON.parse(b.dataset.v)));
  if (tab === "registers") bindRegisterTab();
  if ($("backSim")) $("backSim").onclick = () => { navState.restoreStep = true; location.hash = navState.returnTo; };
  $("resetDef").onclick = () => { resetSettings(); setTimeout(() => $("saveMsg") && ($("saveMsg").textContent = t("restored")), 0); };
}
