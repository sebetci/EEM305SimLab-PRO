/**
 * @file        src/js/emulator/descriptions.js
 * @summary     Komut ailelerinin kısa açıklamaları (iki dilde).
 * @description Simülasyon ekranındaki "Açıklama" panelinde ve Komut Seti sayfasında kullanılır.
 *              Yeni bir komut ailesi eklendiğinde açıklaması da buraya eklenir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Komut adı > açıklama.
 * @type {Object<string, Bilingual>}
 */
const DESC = {
  MOV: T2("Copies the source value to the destination. Flags are not affected.", "Kaynaktaki değeri hedefe kopyalar. Bayraklar etkilenmez."),
  MOVC: T2("Reads a constant byte from program memory (flash) into A.", "Program belleğinden (flash) A'ya sabit bir byte okur."),
  PUSH: T2("SP is incremented first, then the byte is written to the new stack top.", "Önce SP artırılır, sonra byte yeni stack tepesine yazılır."),
  POP: T2("The byte at the stack top is read, then SP is decremented.", "Stack tepesindeki byte okunur, sonra SP azaltılır."),
  XCH: T2("Swaps A with the operand.", "A ile operandın değerlerini takas eder."),
  ADD: T2("Adds the operand to A. CY, AC and OV are updated.", "Operandı A'ya ekler. CY, AC ve OV güncellenir."),
  ADDC: T2("Adds the operand and the carry flag to A.", "Operandı ve elde bayrağını (CY) A'ya ekler."),
  SUBB: T2("Subtracts the operand and the carry flag from A.", "Operandı ve CY'yi A'dan çıkarır."),
  INC: T2("Increments the operand by 1. Flags are not affected.", "Operandı 1 artırır. Bayraklar etkilenmez."),
  DEC: T2("Decrements the operand by 1. Flags are not affected.", "Operandı 1 azaltır. Bayraklar etkilenmez."),
  MUL: T2("A × B: the low byte goes to A, the high byte to B.", "A × B: sonucun düşük byte'ı A'ya, yüksek byte'ı B'ye yazılır."),
  DIV: T2("A ÷ B: the quotient goes to A, the remainder to B.", "A ÷ B: bölüm A'ya, kalan B'ye yazılır."),
  ANL: T2("Bitwise AND. Often used to clear selected bits.", "Bit bit VE işlemi. Seçili bitleri sıfırlamak için kullanılır."),
  ORL: T2("Bitwise OR. Often used to set selected bits.", "Bit bit VEYA işlemi. Seçili bitleri 1 yapmak için kullanılır."),
  XRL: T2("Bitwise XOR. Often used to toggle selected bits.", "Bit bit ÖZEL VEYA. Seçili bitleri tersine çevirmek için kullanılır."),
  CLR: T2("Clears the operand to 0.", "Operandı 0 yapar."), SETB: T2("Sets the bit to 1.", "Biti 1 yapar."), CPL: T2("Complements (inverts) the operand.", "Operandı tersler."),
  SWAP: T2("Swaps the upper and lower nibbles of A.", "A'nın üst ve alt 4 bitini yer değiştirir."),
  RL: T2("Rotates A one bit to the left.", "A'yı bir bit sola döndürür."), RR: T2("Rotates A one bit to the right.", "A'yı bir bit sağa döndürür."),
  RLC: T2("Rotates A left through the carry flag.", "A'yı CY üzerinden sola döndürür."), RRC: T2("Rotates A right through the carry flag.", "A'yı CY üzerinden sağa döndürür."),
  NOP: T2("No operation: only PC advances by 1.", "İşlem yapılmaz: sadece PC 1 artar."),
  SJMP: T2("Short jump: target = next PC + signed 8-bit offset.", "Kısa atlama: hedef = sonraki PC + işaretli 8 bit ofset."),
  AJMP: T2("Absolute jump within the same 2 KB block.", "Aynı 2 KB blok içinde mutlak atlama."),
  LJMP: T2("Long jump anywhere in 64 KB. No return address is saved.", "64 KB içinde herhangi bir yere atlama. Dönüş adresi saklanmaz."),
  JMP: T2("Indirect jump to A + DPTR.", "A + DPTR adresine dolaylı atlama."),
  JZ: T2("Jumps if A = 0.", "A = 0 ise atlar."), JNZ: T2("Jumps if A ≠ 0.", "A ≠ 0 ise atlar."),
  JC: T2("Jumps if CY = 1.", "CY = 1 ise atlar."), JNC: T2("Jumps if CY = 0.", "CY = 0 ise atlar."),
  JB: T2("Jumps if the bit is 1.", "Bit 1 ise atlar."), JNB: T2("Jumps if the bit is 0.", "Bit 0 ise atlar."),
  CJNE: T2("Compares and jumps if not equal. CY = 1 if the first operand is smaller.", "Karşılaştırır, eşit değilse atlar. İlk operand küçükse CY = 1 olur."),
  DJNZ: T2("Decrements the operand and jumps if the result is not zero. Typical loop counter.", "Operandı 1 azaltır, sonuç sıfır değilse atlar. Tipik döngü sayacı."),
  ACALL: T2("Absolute call within the same 2 KB block: return address is pushed, then PC jumps.", "Aynı 2 KB blok içinde çağrı: dönüş adresi stack'e yazılır, sonra PC atlar."),
  LCALL: T2("Long call anywhere in 64 KB: return address is pushed, then PC jumps.", "64 KB içinde çağrı: dönüş adresi stack'e yazılır, sonra PC atlar."),
  RET: T2("Pops the return address (PCH first, then PCL) into PC.", "Dönüş adresini stack'ten PC'ye alır (önce PCH, sonra PCL)."),
  RETI: T2("Returns from an interrupt routine, like RET.", "Kesme rutininden döner, RET gibi çalışır.")
};

