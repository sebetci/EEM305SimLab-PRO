/**
 * @file        src/js/config/simulations.js
 * @summary     Ana sayfadaki simülasyon kartlarının listesi.
 * @description Yeni bir hazır simülasyon eklemek için:
 *                1. Bu listeye bir kayıt ekle (ya da `"soon"` olan kartı `"ready"` yapıp `route` ver).
 *                2. `sim/models/` altına bir model üreticisi yaz (bkz. sim/simView.js > {@link Model}).
 *                3. `index.html`'e bu yeni dosya için bir `<script>` satırı ekle.
 *                4. `core/router.js` → `route()` içine adresi ekle.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Ana sayfadaki tek bir simülasyon kartı.
 * @typedef  {Object} SimulationCard
 * @property {string} id                 Benzersiz kimlik.
 * @property {string} icon               Lucide ikon adı (vendor/lucide/icons.js içinde bulunmalı).
 * @property {"ready"|"soon"} status     `"ready"`: tıklanabilir · `"soon"`: "Yakında" etiketiyle gösterilir.
 * @property {string} [route]            Kart tıklanınca gidilecek adres (`#/...`); yalnızca `"ready"` kartlarda.
 * @property {Bilingual} title           Kart başlığı.
 * @property {Bilingual} desc            Kısa açıklama.
 * @property {string[]} tags             Kartın altındaki etiketler.
 */

/**
 * Ana sayfada gösterilen simülasyonlar (sırasıyla).
 * @type {SimulationCard[]}
 */
const SIMULATIONS = [
  { id: "call-stack", icon: "layers", status: "ready", route: "#/sim/call-stack",
    title: { en: "Subroutine Calls: ACALL / LCALL / RET", tr: "Alt Program Çağrıları: ACALL / LCALL / RET" },
    desc: { en: "Follow PC, SP, the stack in internal RAM and the flash bytes through nested subroutine calls, split into micro-steps.",
            tr: "İç içe alt program çağrılarında PC, SP, dahili RAM'deki stack ve flash byte'larını mikro adımlarla takip et." },
    tags: ["PC", "SP", "Stack", "Flash", "RAM"] },
  { id: "code-lab", icon: "code-xml", status: "ready", route: "#/lab",
    title: { en: "Code Lab: Write and Simulate Your Own Code", tr: "Code Lab: Kendi Kodunu Yaz ve Simüle Et" },
    desc: { en: "Write or open 8051 assembly, assemble it in the browser and step through it with the same flash, RAM and data-flow views.",
            tr: "8051 assembly kodu yaz ya da dosyadan aç, tarayıcıda derle ve aynı flash, RAM ve veri akışı görünümleriyle adım adım izle." },
    tags: ["ASM", "Assembler", "Emulator"] },
  { id: "interrupts", icon: "zap", status: "soon", title: { en: "Interrupts and the Vector Table", tr: "Kesmeler ve Vektör Tablosu" },
    desc: { en: "How an interrupt pushes PC and jumps to 0003h, 000Bh … and how RETI returns.", tr: "Kesmenin PC'yi stack'e atıp 0003h, 000Bh … adreslerine atlaması ve RETI ile dönüş." }, tags: ["IE", "RETI", "Vectors"] },
  { id: "addressing", icon: "route", status: "soon", title: { en: "Addressing Modes", tr: "Adresleme Modları" },
    desc: { en: "Immediate, direct, register, indirect and indexed addressing side by side.", tr: "Anlık, doğrudan, register, dolaylı ve indisli adreslemenin karşılaştırması." }, tags: ["MOV", "@Ri", "DPTR"] },
  { id: "timers", icon: "timer", status: "soon", title: { en: "Timer / Counter Modes", tr: "Timer / Counter Modları" },
    desc: { en: "TMOD, TCON and the four timer modes with overflow behaviour.", tr: "TMOD, TCON ve dört timer modunun taşma davranışı." }, tags: ["TMOD", "TCON", "TF0"] }
];
