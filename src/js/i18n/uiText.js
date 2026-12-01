/**
 * @file        src/js/i18n/uiText.js
 * @summary     Arayüzdeki kısa metinler (düğme adları, başlıklar, ipuçları), iki dilde.
 * @description `UI.en` ve `UI.tr` aynı anahtarları taşır; kodda `t("anahtar")` ile okunur
 *              (bkz. core/settings.js). Yeni bir metin eklerken anahtar İKİ bölüme de eklenmelidir;
 *              eksik kalırsa o dilde ekranda `undefined` görünür.
 *              Bazı metinler HTML içerir (`<b>`, `<code>`, `<br>`) ve `innerHTML` ile basılır.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.3.0 (2026-11-25)
 */

/**
 * Arayüz metinleri: dil kodu > (anahtar > metin).
 * @type {{en: Object<string, (string|string[])>, tr: Object<string, (string|string[])>}}
 */
const UI = {
  en: {
    home: "Home", developer: "About", settings: "Settings", instructions: "Instructions",
    isaTitle: "8051 Instruction Set", isaLead: "All {n} instructions of the MCS-51 family, grouped by function. The operation column uses register-transfer notation; opcodes are in hex.",
    isaLegend: "<b>Rn</b> R0–R7 · <b>@Ri</b> @R0 / @R1 (indirect) · <b>direct</b> 8-bit internal RAM or SFR address · <b>#data</b> 8-bit constant · <b>#data16</b> 16-bit constant · <b>bit</b> bit address · <b>rel</b> signed 8-bit offset (−128…+127) · <b>addr11 / addr16</b> 11- / 16-bit address · <b>(x)</b> contents of x · <b>Cycles</b> machine cycles (12 oscillator periods each)",
    isaSearch: "Search instruction, operation or opcode…", isaAll: "All", isaColIns: "Instruction", isaColOp: "Operation", isaColCyc: "Cycles", isaColFlags: "Flags", isaColSim: "Code Lab",
    isaSim: "SIMULATED", isaRef: "REFERENCE", isaNone: "No instruction matches the search.",
    heroTitle: "8051 Microcontroller Simulation Lab",
    heroSub: "An interactive learning environment for the MCS-51 (8051) architecture. Run each instruction step by step and watch how the program counter, stack pointer, registers, internal RAM and flash memory change — or write your own assembly program and simulate it.",
    sims: "Simulations", ready: "Ready", soon: "Coming Soon", instructor: "Instructor",
    back: "All Simulations", reset: "Reset", prev: "Back", next: "Next", step: "Step", editCode: "Edit Code", timeline: "Timeline · SP and A", timelineHint: "click to jump",
    noneYet: "nothing yet (reset state)", loading: "restoring (PCL not loaded yet)", pointsTo: "points to", noInstrAt: "no instruction",
    flash: "Flash Program Memory", flashNote: "read-only at runtime",
    ram: "Internal RAM", ramNote: "00h–0Fh · 1 byte per cell", ramNoteGrid: "00h–7Fh · 128 bytes",
    flowTitle: "Data Flow", flowNote: "Flash ↔ CPU (PC, SP) ↔ RAM",
    opcode: "Opcode Breakdown", inside: "What Happens Inside the CPU", why: "Explanation",
    addr: "Address", bytes: "Bytes", label: "Label", instr: "Instruction", value: "Value", region: "Region", state: "State",
    lgExec: "executing in this step", lgPc: "PC points here (next fetch)",
    lgSp: "top of stack", lgStack: "valid stack data", lgStale: "left over after RET", lgChg: "changed in this step", lgBank: "active register bank",
    lgFlow: "data moving in this step", lgPcPtr: "PC > flash address", lgSpPtr: "SP > stack top", bus: "internal bus",
    noInstr: "No instruction executed yet. PC = 0000h, so the first byte fetched will be flash[0000h].",
    pch: "PC high", pcl: "PC low", pc16: "PC · 16 bit", sp8: "SP · 8 bit", acc: "A · 8 bit", p1: "P1 · 8 bit", bReg: "B · 8 bit", dptr: "DPTR · 16 bit", psw: "PSW · CY",
    bank: "Bank", cpu: "CPU", ramShort: "RAM", flashShort: "FLASH", stopped: "Stopped",
    cycCol: "cycle", cycColHint: "Machine cycles: how long the instruction takes. 12 MHz crystal: 1 machine cycle = 12 clock periods = 1 µs", cycCard: "Cycles",
    portsTitle: "Ports", portsNote: "bit level · click a blue switch to drive a pin", portLatch: "Latch", portLatchHint: "The port SFR: the value the program wrote",
    portExt: "Input", portExtHint: "Level applied to the pin from outside (switch, button …). Click to change.", portPin: "Pin", portPinHint: "Pin = latch AND input. MOV A,P1 and JB P1.0 read this.",
    portDir: "Dir", portLocked: "Output pin: no user input", portMasked: "Latch is 0: the pin is driven low, the input cannot be read",
    portClick: "Click: toggle the input of", portFixed: "This simulation is precomputed; inputs cannot be changed here. Use Code Lab to drive pins.",
    roleOut: "O", roleIn: "I", roleIo: "I/O", roleFree: "—", roleOutTip: "output: the program writes this pin", roleInTip: "input: the program reads this pin",
    roleIoTip: "the program writes and reads this pin", roleFreeTip: "the program does not use this pin",
    portLegend: "To drive a pin, click its blue switch in the Input row (filled = 1, empty = 0); output pins (O) have no switch. Pin = latch AND input. Reading instructions (MOV A,P1, JB P1.0) read the pins; read-modify-write instructions (ANL P1,#…, SETB P1.0, INC P1) read the latch. An input can only be read while its latch bit is 1 (FFh after reset). An input change takes effect from the next step; later steps are recomputed. Highlighted: changed in this step.",
    aboutProject: "About This Project", contact: "Contact", security: "Security",
    secItems: ["Runs entirely inside your browser's sandbox; nothing is installed on your computer.", "Network access is disabled by a Content Security Policy at the top of index.html: the page cannot send data to or load anything from the internet.", "It reads a file from your computer only when you open an .asm file in Code Lab yourself."], resources: "Resources", resLibs: "Libraries", resRefs: "References", resWeb: "Web Technologies",
    setTitle: "Settings", setLang: "Language", setLangHint: "Interface language",
    setTheme: "Theme", setThemeHint: "Color scheme", themeSystem: "System", themeLight: "Light", themeDark: "Dark",
    setAnim: "Flow Animation", setAnimHint: "Animated arrows in the data-flow diagram", on: "On", off: "Off",
    setResume: "Resume Position", setResumeHint: "Reopen a simulation at the last viewed step", yes: "Yes", no: "No",
    resetDefaults: "Restore Default Settings", restored: "Default settings restored.",
    persistInfo: "Changes apply instantly and are remembered by this browser. The default values are in src/js/core/settings.js (SETTING_DEFAULTS).",
    keysHint: "Keys: ← > step · Home reset",
    labTitle: "Code Lab", labRun: "Assemble & Simulate", labOpen: "Open .asm File", labSave: "Download .asm", labExamples: "Load example…",
    labErrors: "Assembler", labOk: "Ready. Press “Assemble & Simulate”.", labLine: "Line", labRef: "Quick Reference",
    labRefBody: "Labels end with <code>:</code> · comments start with <code>;</code><br>Directives: <code>ORG</code> <code>EQU</code> <code>DB</code> <code>END</code><br>Numbers: <code>0FFh</code> <code>0x1F</code> <code>1010b</code> <code>25</code> <code>'A'</code> · current address: <code>$</code><br>Bits: <code>P1.0</code> <code>ACC.7</code> <code>20h.3</code> <code>CY</code><br><code>CALL</code>/<code>JMP</code> are assembled as <code>LCALL</code>/<code>LJMP</code>.<br>The simulation stops at a jump to itself (<code>SJMP $</code>) or after 1500 steps. Interrupts, timers and external memory are not simulated.",
    labSupported: "Supported Instructions", labTitleSim: "Code Lab: Your Program",
    discardConfirm: "Replace the current code with the example?",
    // Register izleme (Ayarlar › Register'lar sekmesi ve simülasyon ekranı)
    setTabGeneral: "General", setTabRegs: "Registers", backToSim: "Back to Simulation",
    regsLead: "Choose the registers you want to follow. The selected registers appear in a strip under the simulation header and update live at every step; a changed value is highlighted together with its previous value. Hover over a register in the strip to see its description and bit names.",
    watchFormat: "Value Format", fmtBin: "Hex + Binary", fmtDec: "Hex + Decimal",
    regsAll: "Select All", regsNone: "Clear", regsCount: "{n} / {total} selected", regReset: "reset",
    regsNote: "Both simulations are supported. In Code Lab every value comes from the emulator. The Subroutine Calls simulation is hand-written, so the registers it does not use stay at their reset values. R0–R7 always show the active register bank.",
    watchTitle: "Watched", watchEdit: "Registers", watchEditHint: "Choose the registers to watch live"
  },
  tr: {
    home: "Ana Sayfa", developer: "Hakkında", settings: "Ayarlar", instructions: "Komut Seti",
    isaTitle: "8051 Komut Seti", isaLead: "MCS-51 ailesinin {n} komutunun tamamı, işlevlerine göre gruplanmış hâlde. İşlem sütunu register transfer gösterimini kullanır; opcode'lar onaltılıktır.",
    isaLegend: "<b>Rn</b> R0–R7 · <b>@Ri</b> @R0 / @R1 (dolaylı) · <b>direct</b> 8 bit dahili RAM ya da SFR adresi · <b>#data</b> 8 bit sabit · <b>#data16</b> 16 bit sabit · <b>bit</b> bit adresi · <b>rel</b> işaretli 8 bit ofset (−128…+127) · <b>addr11 / addr16</b> 11 / 16 bit adres · <b>(x)</b> x'in içeriği · <b>Çevrim</b> makine çevrimi (her biri 12 osilatör periyodu)",
    isaSearch: "Komut, işlem ya da opcode ara…", isaAll: "Tümü", isaColIns: "Komut", isaColOp: "İşlem", isaColCyc: "Çevrim", isaColFlags: "Bayraklar", isaColSim: "Code Lab",
    isaSim: "SİMÜLE", isaRef: "BAŞVURU", isaNone: "Aramayla eşleşen komut yok.",
    heroTitle: "8051 Mikrodenetleyici Simülasyon Laboratuvarı",
    heroSub: "MCS-51 (8051) mimarisi için etkileşimli bir öğrenme ortamı. Komutları adım adım çalıştırarak program sayacı, stack pointer, register'lar, dahili RAM ve flash bellekteki değişimleri izleyebilir, kendi assembly programını yazıp simüle edebilirsin.",
    sims: "Simülasyonlar", ready: "Hazır", soon: "Yakında", instructor: "Ders Sorumlusu",
    back: "Tüm Simülasyonlar", reset: "Baştan", prev: "Geri", next: "İleri", step: "Adım", editCode: "Kodu Düzenle", timeline: "Zaman Çizelgesi · SP ve A", timelineHint: "adıma gitmek için tıkla",
    noneYet: "henüz yok (reset durumu)", loading: "geri yükleniyor (PCL henüz yüklenmedi)", pointsTo: "gösteriyor", noInstrAt: "komut yok",
    flash: "Flash Program Belleği", flashNote: "çalışırken sadece okunur",
    ram: "Dahili RAM", ramNote: "00h–0Fh · hücre başına 1 byte", ramNoteGrid: "00h–7Fh · 128 byte",
    flowTitle: "Veri Akışı", flowNote: "Flash ↔ CPU (PC, SP) ↔ RAM",
    opcode: "Opcode Açılımı", inside: "İşlemcinin İçinde Olanlar", why: "Açıklama",
    addr: "Adres", bytes: "Byte'lar", label: "Etiket", instr: "Komut", value: "Değer", region: "Bölge", state: "Durum",
    lgExec: "bu adımda işletilen", lgPc: "PC'nin gösterdiği adres (sıradaki okuma)",
    lgSp: "stack tepesi", lgStack: "geçerli stack verisi", lgStale: "RET sonrası kalan", lgChg: "bu adımda değişen", lgBank: "aktif register bankı",
    lgFlow: "bu adımda taşınan veri", lgPcPtr: "PC > flash adresi", lgSpPtr: "SP > stack tepesi", bus: "iç veri yolu",
    noInstr: "Henüz komut işletilmedi. PC = 0000h, yani ilk okunacak byte flash[0000h].",
    pch: "PC yüksek", pcl: "PC düşük", pc16: "PC · 16 bit", sp8: "SP · 8 bit", acc: "A · 8 bit", p1: "P1 · 8 bit", bReg: "B · 8 bit", dptr: "DPTR · 16 bit", psw: "PSW · CY",
    bank: "Bank", cpu: "CPU", ramShort: "RAM", flashShort: "FLASH", stopped: "Durdu",
    cycCol: "cycle", cycColHint: "Machine cycle (makine çevrimi): komutun süresi. 12 MHz kristalde 1 cycle = 12 saat periyodu = 1 µs", cycCard: "Cycles",
    portsTitle: "Portlar", portsNote: "bit düzeyinde · pine 0/1 vermek için mavi anahtara tıklayın", portLatch: "Latch", portLatchHint: "Portun SFR'si: programın yazdığı değer",
    portExt: "Dış giriş", portExtHint: "Dış dünyanın pine uyguladığı seviye (anahtar, buton …). Tıklayarak değiştirin.", portPin: "Pin", portPinHint: "Pin = latch AND dış giriş. MOV A,P1 ve JB P1.0 bunu okur.",
    portDir: "Yön", portLocked: "Çıkış pini: kullanıcı girişi kapalı", portMasked: "Latch 0: pin 0'a sürülüyor, dış giriş okunamaz",
    portClick: "Tıklayın: dış girişini değiştir:", portFixed: "Bu simülasyon önceden hazırlanmıştır; girişler burada değiştirilemez. Pinlere giriş vermek için Code Lab'ı kullanın.",
    roleOut: "Ç", roleIn: "G", roleIo: "G/Ç", roleFree: "—", roleOutTip: "çıkış: program bu pine yazıyor", roleInTip: "giriş: program bu pini okuyor",
    roleIoTip: "program bu pine hem yazıyor hem okuyor", roleFreeTip: "program bu pini kullanmıyor",
    portLegend: "Pine giriş vermek için Dış giriş satırındaki mavi anahtara tıklayın (dolu = 1, boş = 0); çıkış pinlerinde (Ç) anahtar yoktur. Pin = latch AND dış giriş. Okuma komutları (MOV A,P1, JB P1.0) pinleri; oku-değiştir-yaz komutları (ANL P1,#…, SETB P1.0, INC P1) latch'i okur. Giriş yalnızca latch biti 1 iken okunabilir (reset sonrası FFh). Giriş değişikliği bir sonraki adımdan itibaren geçerlidir; sonraki adımlar yeniden hesaplanır. Vurgulu: bu adımda değişen.",
    aboutProject: "Proje Hakkında", contact: "İletişim", security: "Güvenlik",
    secItems: ["Tamamen tarayıcının korumalı ortamında çalışır; bilgisayara hiçbir şey kurmaz.", "Ağ erişimi, index.html dosyasının başındaki İçerik Güvenliği Politikası (CSP) ile kapatılmıştır: sayfa internete veri gönderemez ve internetten hiçbir şey yükleyemez.", "Bilgisayardaki bir dosyayı yalnızca Code Lab'da .asm dosyasını kendin açtığında okur."], resources: "Kaynaklar", resLibs: "Kütüphaneler", resRefs: "Başvuru Kaynakları", resWeb: "Web Teknolojileri",
    setTitle: "Ayarlar", setLang: "Dil", setLangHint: "Arayüz dili",
    setTheme: "Tema", setThemeHint: "Renk düzeni", themeSystem: "Sistem", themeLight: "Açık", themeDark: "Koyu",
    setAnim: "Akış Animasyonu", setAnimHint: "Veri akışı diyagramındaki hareketli oklar", on: "Açık", off: "Kapalı",
    setResume: "Kaldığın Yerden Devam", setResumeHint: "Simülasyonu son bakılan adımdan aç", yes: "Evet", no: "Hayır",
    resetDefaults: "Varsayılan Ayarlara Dön", restored: "Varsayılan ayarlara dönüldü.",
    persistInfo: "Değişiklikler anında uygulanır ve bu tarayıcıda hatırlanır. Varsayılan değerler src/js/core/settings.js dosyasındadır (SETTING_DEFAULTS).",
    keysHint: "Klavye: ← > adım · Home baştan",
    labTitle: "Code Lab", labRun: "Derle ve Simüle Et", labOpen: ".asm Dosyası Aç", labSave: ".asm İndir", labExamples: "Örnek yükle…",
    labErrors: "Assembler", labOk: "Hazır. “Derle ve Simüle Et” butonuna bas.", labLine: "Satır", labRef: "Hızlı Başvuru",
    labRefBody: "Etiketler <code>:</code> ile biter · yorumlar <code>;</code> ile başlar<br>Direktifler: <code>ORG</code> <code>EQU</code> <code>DB</code> <code>END</code><br>Sayılar: <code>0FFh</code> <code>0x1F</code> <code>1010b</code> <code>25</code> <code>'A'</code> · bulunulan adres: <code>$</code><br>Bitler: <code>P1.0</code> <code>ACC.7</code> <code>20h.3</code> <code>CY</code><br><code>CALL</code>/<code>JMP</code>, <code>LCALL</code>/<code>LJMP</code> olarak derlenir.<br>Simülasyon kendine atlayan bir komutta (<code>SJMP $</code>) ya da 1500 adımdan sonra durur. Kesmeler, timer'lar ve harici bellek simüle edilmez.",
    labSupported: "Desteklenen Komutlar", labTitleSim: "Code Lab: Senin Programın",
    discardConfirm: "Mevcut kod örnekle değiştirilsin mi?",
    // Register izleme (Ayarlar › Register'lar sekmesi ve simülasyon ekranı)
    setTabGeneral: "Genel", setTabRegs: "Register'lar", backToSim: "Simülasyona Dön",
    regsLead: "Takip etmek istediğin register'ları seç. Seçilenler simülasyon ekranında başlığın altındaki şeritte görünür ve her adımda canlı güncellenir; değişen değer, önceki değeriyle birlikte vurgulanır. Şeritteki bir register'ın üzerine gelince açıklaması ve bit adları görünür.",
    watchFormat: "Değer Biçimi", fmtBin: "Hex + İkilik", fmtDec: "Hex + Onluk",
    regsAll: "Tümünü Seç", regsNone: "Temizle", regsCount: "{n} / {total} seçili", regReset: "reset",
    regsNote: "Her iki simülasyonda da çalışır. Code Lab'da tüm değerler emülatörden gelir. Alt Program Çağrıları simülasyonu elle yazıldığı için kullanmadığı register'lar reset değerinde kalır. R0–R7 her zaman aktif register bankını gösterir.",
    watchTitle: "İzlenen", watchEdit: "Register'lar", watchEditHint: "Canlı izlenecek register'ları seç"
  }
};
