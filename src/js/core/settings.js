/**
 * @file        src/js/core/settings.js
 * @summary     Kullanıcı ayarları, dil seçimi ve tema.
 * @description Ayarlar iki katmandan birleşir; sağdaki soldakini ezer:
 *
 *                  SETTING_DEFAULTS (bu dosya)  >  localStorage ("eem305.settings")
 *
 *              `SETTING_DEFAULTS` programın ilk açılıştaki ayarlarıdır; varsayılan dili ya da
 *              temayı değiştirmek için yalnızca bu satırı düzenlemek yeterlidir. Kullanıcı Ayarlar
 *              sayfasında bir şey değiştirince yeni değer tarayıcı hafızasına yazılır.
 *
 *              {@link settings} tek bir nesnedir ve yerinde değiştirilir; böylece onu kullanan
 *              bütün dosyalar her zaman güncel değeri görür.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.4.0 (2026-11-25)
 */

/**
 * Programın ayarları.
 * @typedef  {Object} Settings
 * @property {"en"|"tr"} lang                      Arayüz dili.
 * @property {"system"|"light"|"dark"} theme       Renk teması; `"system"` işletim sistemini izler.
 * @property {boolean} animation                   Veri akışı ve geçiş animasyonları açık mı.
 * @property {boolean} resume                      Simülasyon son bakılan adımdan mı açılsın.
 * @property {string[]} watchRegs                  Canlı izlenen register'ların id'leri (bkz. sim/registers.js > REGISTERS).
 * @property {"hex"|"bin"|"dec"} watchFormat       İzleme şeridindeki değer biçimi.
 * @property {"aduc841"|"i8051"} core              Çekirdek: ADuC841 (tek çevrimli) ya da klasik 8051 (bkz. emulator/clock.js).
 * @property {number} xtal                         Kristal frekansı (MHz).
 */

// === Tarayıcı hafızası (localStorage) ===

/**
 * `localStorage` için güvenli erişim. Tarayıcı hafızası kapalıysa ya da gizli moddaysa
 * hata fırlatmak yerine sessizce varsayılan değeri döndürür / hiçbir şey yapmaz.
 * @namespace
 */
const ls = {
  /**
   * Bir değeri okur.
   * @param {string} k - Anahtar.
   * @param {*} d - Kayıt yoksa ya da okunamazsa döndürülecek değer.
   * @returns {*} Kayıtlı metin ya da `d`.
   */
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  /**
   * Bir değeri yazar.
   * @param {string} k - Anahtar.
   * @param {string} v - Değer (metin).
   * @returns {void}
   */
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  /**
   * Bir kaydı siler.
   * @param {string} k - Anahtar.
   * @returns {void}
   */
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

/** Ayarların tarayıcı hafızasındaki anahtarı. @type {string} */
const LS_KEY = "eem305.settings";

/**
 * Varsayılan ayarlar: programın ilk açılıştaki hâli.
 * @type {Settings}
 */
const SETTING_DEFAULTS = { lang: "en", theme: "system", animation: true, resume: true, watchRegs: [], watchFormat: "hex", core: "aduc841", xtal: 11.0592 };

/**
 * Tarayıcı hafızasındaki ayarları okur.
 * @returns {Partial<Settings>} Kayıtlı ayarlar; kayıt yoksa ya da bozuksa boş nesne.
 */
const readStored = () => { try { return JSON.parse(ls.get(LS_KEY, "{}")) || {}; } catch (e) { return {}; } };

/**
 * Geçerli ayarlar (varsayılanlar + tarayıcıda kayıtlı olanlar). Yerinde değiştirilir.
 * Değiştirmek için doğrudan atama yerine {@link setSetting} ya da {@link updateSetting} kullanılır.
 * @type {Settings}
 */
const settings = { ...SETTING_DEFAULTS, ...readStored() };

// === Değişiklik bildirimi ===

/**
 * Ayar değişince çağrılacak fonksiyonlar. `core/router.js` buraya ekranı yeniden çizen
 * fonksiyonu kaydeder.
 * @type {Array<function(?string): void>}
 */
const listeners = [];

/**
 * Ayar değişikliklerini dinleyen bir fonksiyon kaydeder.
 * @param {function(?string): void} fn - Değişen ayarın adıyla (sıfırlamada `null`) çağrılır.
 * @returns {number} Kayıtlı dinleyici sayısı.
 */
const onSettingsChange = fn => listeners.push(fn);

/**
 * Geçerli ayarları tarayıcı hafızasına yazar.
 * @returns {void}
 */
const persist = () => ls.set(LS_KEY, JSON.stringify(settings));

/**
 * Bir ayarı değiştirir, kaydeder ve ekranı yeniden çizdirir.
 * Dil ve tema gibi bütün sayfayı etkileyen ayarlar için kullanılır.
 * @param {keyof Settings} k - Ayarın adı.
 * @param {*} v - Yeni değer.
 * @returns {void}
 * @example setSetting("lang", "tr");
 */
function setSetting(k, v) { settings[k] = v; persist(); listeners.forEach(fn => fn(k)); }

/**
 * Bir ayarı değiştirir ve kaydeder ama ekranı yeniden çizdirmez.
 * Sayfanın kaydırma konumu korunmalıysa kullanılır (ör. Register'lar sekmesindeki onay kutuları).
 * @param {keyof Settings} k - Ayarın adı.
 * @param {*} v - Yeni değer.
 * @returns {void}
 */
function updateSetting(k, v) { settings[k] = v; persist(); }

/**
 * Tarayıcıda kayıtlı ayarları siler ve {@link SETTING_DEFAULTS} değerlerine döner.
 * Ardından bütün dinleyicileri `null` ile çağırır (ekran yeniden çizilir).
 * @returns {void}
 */
function resetSettings() {
  ls.del(LS_KEY);
  Object.keys(settings).forEach(k => delete settings[k]);
  Object.assign(settings, SETTING_DEFAULTS);
  listeners.forEach(fn => fn(null));
}

// === Dil yardımcıları ===

/**
 * Seçili arayüz dili.
 * @returns {"en"|"tr"}
 */
const lang = () => settings.lang;

/**
 * Kısa arayüz metnini seçili dilde döndürür (bkz. i18n/uiText.js).
 * @param {string} k - Metin anahtarı (ör. `"labRun"`).
 * @returns {*} Seçili dildeki metin (bazı anahtarlar dizi döndürür, ör. `secItems`).
 * @example t("next")  // "Next" ya da "İleri"
 */
const t = k => UI[lang()][k];

/**
 * İki dilli bir nesneden seçili dildeki metni seçer.
 * @param {Bilingual|string} o - `{ en, tr }` nesnesi ya da düz metin.
 * @returns {string} Seçili dildeki metin; düz metin verilirse olduğu gibi döner.
 * @example L(T2("Reset", "Baştan"))
 */
const L = o => (typeof o === "object" && o !== null && "en" in o) ? o[lang()] : o;

/**
 * Uygulanacak temayı bulur. `"system"` seçiliyse işletim sisteminin açık/koyu tercihine bakar.
 * @returns {"light"|"dark"}
 */
function effectiveTheme() {
  if (settings.theme === "system") return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  return settings.theme;
}
