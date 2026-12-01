/**
 * @file        src/js/pages/lab.js
 * @summary     Code Lab editörü (`#/lab`): CodeMirror editörü, assembler mesaj paneli ve hızlı başvuru.
 * @description - Yazarken 350 ms sonra assembler çalışır ve hatalı satırlar işaretlenir.
 *              - "Derle ve Simüle Et" (Ctrl+Enter): hata yoksa model üretilir ve `#/lab/run`'a gidilir.
 *              - Kod her değişiklikte tarayıcı hafızasına yazılır (`LAB_KEY`).
 *              - .asm dosyası açma / indirme ve örnek yükleme düğmeleri.
 *              `CM` genel nesnesi `vendor/codemirror/codemirror.min.js` dosyasından gelir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Code Lab editör sayfasını `#app` içine çizer ve editörü kurar.
 * @returns {void}
 */
function renderLab() {
  app.innerHTML =
    '<div class="labPage"><div class="labHead"><h2>' + ic("code-xml") + t("labTitle") + "</h2>" +
      '<button class="btn primary" id="lRun">' + ic("play") + t("labRun") + '</button><button class="btn" id="lOpen">' + ic("folder-open") + t("labOpen") + '</button><button class="btn" id="lSave">' + ic("download") + t("labSave") + "</button>" +
      '<select id="lEx"><option value="">' + t("labExamples") + "</option>" + LAB_EXAMPLES.map((e, i) => '<option value="' + i + '">' + L(e.name) + "</option>").join("") + "</select>" +
      '<span class="hintKey">Ctrl+Enter</span><input type="file" id="lFile" accept=".asm,.a51,.s,.txt" style="display:none"></div>' +
    '<div class="labBody"><div class="editor" id="lEditor"></div>' +
      '<div class="side"><div class="card"><h3>' + ic("cpu") + t("labErrors") + '</h3><div id="lMsg"></div></div>' +
      '<div class="card"><h3>' + ic("info") + t("labRef") + '</h3><div class="ref">' + t("labRefBody") + "</div></div>" +
      '<div class="card"><h3>' + ic("book-open") + t("labSupported") + '</h3><div class="mnList">' + A51.MNEMONICS.map(m => "<span>" + m + "</span>").join("") + "</div></div></div></div></div>";

  /**
   * Sağdaki "Assembler" panelini günceller: hata listesi ya da "Hazır" mesajı. Hataya tıklanınca o satıra gidilir.
   * @param {?AsmResult} res - Assembler sonucu; `null` ise yalnızca "Hazır" mesajı.
   */
  const showMsg = res => {
    if (!$("lMsg")) return;
    $("lMsg").innerHTML = res && res.errors.length
      ? res.errors.map(e => '<div class="errItem" data-l="' + e.line + '">' + t("labLine") + " " + e.line + ": " + L(e.msg) + "</div>").join("")
      : '<span class="okMsg">' + t("labOk") + "</span>";
    $("lMsg").querySelectorAll(".errItem").forEach(el => el.onclick = () => goLine(+el.dataset.l));
  };
  // Assembler hatalarını editörde satır işaretleri olarak gösterir
  const asmLinter = CM.linter(view => {
    const res = A51.assemble(view.state.doc.toString());
    showMsg(res);
    return res.errors.map(e => { const ln = view.state.doc.line(Math.min(e.line, view.state.doc.lines)); return { from: ln.from, to: Math.max(ln.from, ln.to), severity: "error", message: L(e.msg) }; });
  }, { delay: 350 });
  /**
   * "Derle ve Simüle Et": kodu derler; hata yoksa modeli üretip simülasyon ekranına geçer.
   * @returns {boolean} CodeMirror kısayolu için her zaman `true` (tuş olayı işlendi).
   */
  const runIt = () => {
    const code = view.state.doc.toString();
    const res = A51.assemble(code);
    showMsg(res);
    if (res.errors.length) { goLine(res.errors[0].line); return true; }
    labState.model = buildLabModel(code);
    ls.set("eem305.step.code-lab", 0);
    location.hash = "#/lab/run";
    return true;
  };
  // Editör renkleri: CSS değişkenleri kullanıldığı için açık/koyu temaya uyar
  const theme = CM.EditorView.theme({
    "&": { height: "100%", fontSize: "13.5px", backgroundColor: "var(--card)", color: "var(--text)" },
    ".cm-scroller": { fontFamily: "var(--monoFont)", lineHeight: "1.6" },
    ".cm-content": { caretColor: "var(--accent)" },
    ".cm-gutters": { backgroundColor: "var(--soft)", color: "var(--dim)", borderRight: "1px solid var(--border)" },
    ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--accent) 7%, transparent)" },
    ".cm-activeLineGutter": { backgroundColor: "color-mix(in srgb, var(--accent) 12%, transparent)", color: "var(--text)" },
    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": { backgroundColor: "color-mix(in srgb, var(--accent) 25%, transparent) !important" },
    "&.cm-focused": { outline: "none" },
    ".cm-tooltip": { backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: "8px", color: "var(--text)" },
    ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--accent)", color: "var(--onAccent)" },
    ".cm-cursor": { borderLeftColor: "var(--accent)" },
    ".cm-matchingBracket": { backgroundColor: "transparent" }
  }, { dark: effectiveTheme() === "dark" });
  // Editörün kendisi ve eklentileri (kısayollar, renklendirme, hata işaretleri, otomatik tamamlama)
  const view = new CM.EditorView({
    parent: $("lEditor"),
    state: CM.EditorState.create({
      doc: getLabCode(),
      extensions: [
        CM.keymap.of([{ key: "Mod-Enter", run: runIt }, CM.indentWithTab]),
        CM.basicSetup, getAsmLanguage(), asmHighlight(), theme,
        CM.lintGutter(), asmLinter,
        CM.autocompletion({ override: [asmCompletions] }),
        CM.EditorState.tabSize.of(8),
        CM.EditorView.updateListener.of(u => { if (u.docChanged) { ls.set(LAB_KEY, u.state.doc.toString()); labState.model = null; } })
      ]
    })
  });
  /** Editördeki kodun tamamını değiştirir (örnek yükleme, dosya açma). */
  const setCode = code => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } });
  /** Editörde `n`. satırı seçer ve görünür hâle getirir. */
  const goLine = n => { const ln = view.state.doc.line(Math.min(Math.max(1, n), view.state.doc.lines)); view.dispatch({ selection: { anchor: ln.from, head: ln.to }, scrollIntoView: true }); view.focus(); };

  $("lRun").onclick = runIt;
  $("lOpen").onclick = () => $("lFile").click();
  $("lFile").onchange = async () => { const f = $("lFile").files[0]; if (!f) return; setCode(await f.text()); };
  $("lSave").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([view.state.doc.toString()], { type: "text/plain" })); a.download = "program.asm"; document.body.appendChild(a); a.click(); a.remove(); };
  $("lEx").onchange = () => {
    const i = $("lEx").value; if (i === "") return;
    const cur = view.state.doc.toString();
    if (cur.trim() && cur !== LAB_EXAMPLES[i].code && !confirm(t("discardConfirm"))) { $("lEx").value = ""; return; }
    setCode(LAB_EXAMPLES[i].code); $("lEx").value = "";
  };
  showMsg(null);
  view.focus();
}
