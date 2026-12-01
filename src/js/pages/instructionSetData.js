/**
 * @file        src/js/pages/instructionSetData.js
 * @summary     Komut Seti sayfasının verisi: 8051'in 111 komutu.
 * @description Bu tablo yalnızca BAŞVURU içindir; emülatörün hangi komutları desteklediği
 *              `emulator/instructionTable.js`'ten gelir ("SİMÜLE" / "BAŞVURU" etiketi).
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Komut seti: gruplar > komut aileleri > satırlar.
 * Her satır: `[sözdizimi, opcode, byte, makine çevrimi, bayraklar, işlem]`.
 * @type {Array<{g: string, title: Bilingual, fam: Array<Array>}>}
 * @example ["MOV A,#data", "74", 2, 1, "", "A ← #data"]
 */
const ISA = [
  { g: "transfer", title: { en: "Data Transfer", tr: "Veri Transferi" }, fam: [
    ["MOV", [["MOV A,Rn", "E8–EF", 1, 1, "", "A ← Rn"], ["MOV A,direct", "E5", 2, 1, "", "A ← (direct)"], ["MOV A,@Ri", "E6–E7", 1, 1, "", "A ← ((Ri))"], ["MOV A,#data", "74", 2, 1, "", "A ← #data"],
      ["MOV Rn,A", "F8–FF", 1, 1, "", "Rn ← A"], ["MOV Rn,direct", "A8–AF", 2, 2, "", "Rn ← (direct)"], ["MOV Rn,#data", "78–7F", 2, 1, "", "Rn ← #data"],
      ["MOV direct,A", "F5", 2, 1, "", "(direct) ← A"], ["MOV direct,Rn", "88–8F", 2, 2, "", "(direct) ← Rn"], ["MOV direct,direct", "85", 3, 2, "", "(dest) ← (src)"],
      ["MOV direct,@Ri", "86–87", 2, 2, "", "(direct) ← ((Ri))"], ["MOV direct,#data", "75", 3, 2, "", "(direct) ← #data"],
      ["MOV @Ri,A", "F6–F7", 1, 1, "", "((Ri)) ← A"], ["MOV @Ri,direct", "A6–A7", 2, 2, "", "((Ri)) ← (direct)"], ["MOV @Ri,#data", "76–77", 2, 1, "", "((Ri)) ← #data"],
      ["MOV DPTR,#data16", "90", 3, 2, "", "DPTR ← #data16"]]],
    ["MOVC", [["MOVC A,@A+DPTR", "93", 1, 2, "", "A ← code(A + DPTR)"], ["MOVC A,@A+PC", "83", 1, 2, "", "A ← code(A + PC)"]]],
    ["MOVX", [["MOVX A,@Ri", "E2–E3", 1, 2, "", "A ← ext((Ri))"], ["MOVX A,@DPTR", "E0", 1, 2, "", "A ← ext(DPTR)"], ["MOVX @Ri,A", "F2–F3", 1, 2, "", "ext((Ri)) ← A"], ["MOVX @DPTR,A", "F0", 1, 2, "", "ext(DPTR) ← A"]]],
    ["PUSH", [["PUSH direct", "C0", 2, 2, "", "SP ← SP + 1; (SP) ← (direct)"]]],
    ["POP", [["POP direct", "D0", 2, 2, "", "(direct) ← (SP); SP ← SP − 1"]]],
    ["XCH", [["XCH A,Rn", "C8–CF", 1, 1, "", "A ↔ Rn"], ["XCH A,direct", "C5", 2, 1, "", "A ↔ (direct)"], ["XCH A,@Ri", "C6–C7", 1, 1, "", "A ↔ ((Ri))"]]],
    ["XCHD", [["XCHD A,@Ri", "D6–D7", 1, 1, "", "A₃₋₀ ↔ ((Ri))₃₋₀"]]]
  ] },
  { g: "arith", title: { en: "Arithmetic", tr: "Aritmetik" }, fam: [
    ["ADD", [["ADD A,Rn", "28–2F", 1, 1, "CY OV AC", "A ← A + Rn"], ["ADD A,direct", "25", 2, 1, "CY OV AC", "A ← A + (direct)"], ["ADD A,@Ri", "26–27", 1, 1, "CY OV AC", "A ← A + ((Ri))"], ["ADD A,#data", "24", 2, 1, "CY OV AC", "A ← A + #data"]]],
    ["ADDC", [["ADDC A,Rn", "38–3F", 1, 1, "CY OV AC", "A ← A + Rn + CY"], ["ADDC A,direct", "35", 2, 1, "CY OV AC", "A ← A + (direct) + CY"], ["ADDC A,@Ri", "36–37", 1, 1, "CY OV AC", "A ← A + ((Ri)) + CY"], ["ADDC A,#data", "34", 2, 1, "CY OV AC", "A ← A + #data + CY"]]],
    ["SUBB", [["SUBB A,Rn", "98–9F", 1, 1, "CY OV AC", "A ← A − Rn − CY"], ["SUBB A,direct", "95", 2, 1, "CY OV AC", "A ← A − (direct) − CY"], ["SUBB A,@Ri", "96–97", 1, 1, "CY OV AC", "A ← A − ((Ri)) − CY"], ["SUBB A,#data", "94", 2, 1, "CY OV AC", "A ← A − #data − CY"]]],
    ["INC", [["INC A", "04", 1, 1, "", "A ← A + 1"], ["INC Rn", "08–0F", 1, 1, "", "Rn ← Rn + 1"], ["INC direct", "05", 2, 1, "", "(direct) ← (direct) + 1"], ["INC @Ri", "06–07", 1, 1, "", "((Ri)) ← ((Ri)) + 1"], ["INC DPTR", "A3", 1, 2, "", "DPTR ← DPTR + 1"]]],
    ["DEC", [["DEC A", "14", 1, 1, "", "A ← A − 1"], ["DEC Rn", "18–1F", 1, 1, "", "Rn ← Rn − 1"], ["DEC direct", "15", 2, 1, "", "(direct) ← (direct) − 1"], ["DEC @Ri", "16–17", 1, 1, "", "((Ri)) ← ((Ri)) − 1"]]],
    ["MUL", [["MUL AB", "A4", 1, 4, "CY=0 OV", "B:A ← A × B"]]],
    ["DIV", [["DIV AB", "84", 1, 4, "CY=0 OV", "A ← A ÷ B; B ← A mod B"]]],
    ["DA", [["DA A", "D4", 1, 1, "CY", "A ← BCD adjust(A)"]]]
  ] },
  { g: "logic", title: { en: "Logical", tr: "Mantıksal" }, fam: [
    ["ANL", [["ANL A,Rn", "58–5F", 1, 1, "", "A ← A ∧ Rn"], ["ANL A,direct", "55", 2, 1, "", "A ← A ∧ (direct)"], ["ANL A,@Ri", "56–57", 1, 1, "", "A ← A ∧ ((Ri))"], ["ANL A,#data", "54", 2, 1, "", "A ← A ∧ #data"], ["ANL direct,A", "52", 2, 1, "", "(direct) ← (direct) ∧ A"], ["ANL direct,#data", "53", 3, 2, "", "(direct) ← (direct) ∧ #data"]]],
    ["ORL", [["ORL A,Rn", "48–4F", 1, 1, "", "A ← A ∨ Rn"], ["ORL A,direct", "45", 2, 1, "", "A ← A ∨ (direct)"], ["ORL A,@Ri", "46–47", 1, 1, "", "A ← A ∨ ((Ri))"], ["ORL A,#data", "44", 2, 1, "", "A ← A ∨ #data"], ["ORL direct,A", "42", 2, 1, "", "(direct) ← (direct) ∨ A"], ["ORL direct,#data", "43", 3, 2, "", "(direct) ← (direct) ∨ #data"]]],
    ["XRL", [["XRL A,Rn", "68–6F", 1, 1, "", "A ← A ⊕ Rn"], ["XRL A,direct", "65", 2, 1, "", "A ← A ⊕ (direct)"], ["XRL A,@Ri", "66–67", 1, 1, "", "A ← A ⊕ ((Ri))"], ["XRL A,#data", "64", 2, 1, "", "A ← A ⊕ #data"], ["XRL direct,A", "62", 2, 1, "", "(direct) ← (direct) ⊕ A"], ["XRL direct,#data", "63", 3, 2, "", "(direct) ← (direct) ⊕ #data"]]],
    ["CLR", [["CLR A", "E4", 1, 1, "", "A ← 0"]]],
    ["CPL", [["CPL A", "F4", 1, 1, "", "A ← ¬A"]]],
    ["RL", [["RL A", "23", 1, 1, "", "A₇₋₁ ← A₆₋₀; A₀ ← A₇"]]],
    ["RLC", [["RLC A", "33", 1, 1, "CY", "A₇₋₁ ← A₆₋₀; A₀ ← CY; CY ← A₇"]]],
    ["RR", [["RR A", "03", 1, 1, "", "A₆₋₀ ← A₇₋₁; A₇ ← A₀"]]],
    ["RRC", [["RRC A", "13", 1, 1, "CY", "A₆₋₀ ← A₇₋₁; A₇ ← CY; CY ← A₀"]]],
    ["SWAP", [["SWAP A", "C4", 1, 1, "", "A₃₋₀ ↔ A₇₋₄"]]]
  ] },
  { g: "bool", title: { en: "Boolean (Bit)", tr: "Boolean (Bit)" }, fam: [
    ["CLR", [["CLR C", "C3", 1, 1, "CY=0", "CY ← 0"], ["CLR bit", "C2", 2, 1, "", "bit ← 0"]]],
    ["SETB", [["SETB C", "D3", 1, 1, "CY=1", "CY ← 1"], ["SETB bit", "D2", 2, 1, "", "bit ← 1"]]],
    ["CPL", [["CPL C", "B3", 1, 1, "CY", "CY ← ¬CY"], ["CPL bit", "B2", 2, 1, "", "bit ← ¬bit"]]],
    ["ANL", [["ANL C,bit", "82", 2, 2, "CY", "CY ← CY ∧ bit"], ["ANL C,/bit", "B0", 2, 2, "CY", "CY ← CY ∧ ¬bit"]]],
    ["ORL", [["ORL C,bit", "72", 2, 2, "CY", "CY ← CY ∨ bit"], ["ORL C,/bit", "A0", 2, 2, "CY", "CY ← CY ∨ ¬bit"]]],
    ["MOV", [["MOV C,bit", "A2", 2, 1, "CY", "CY ← bit"], ["MOV bit,C", "92", 2, 2, "", "bit ← CY"]]],
    ["JC", [["JC rel", "40", 2, 2, "", "if CY = 1: PC ← PC + rel"]]],
    ["JNC", [["JNC rel", "50", 2, 2, "", "if CY = 0: PC ← PC + rel"]]],
    ["JB", [["JB bit,rel", "20", 3, 2, "", "if bit = 1: PC ← PC + rel"]]],
    ["JNB", [["JNB bit,rel", "30", 3, 2, "", "if bit = 0: PC ← PC + rel"]]],
    ["JBC", [["JBC bit,rel", "10", 3, 2, "", "if bit = 1: bit ← 0; PC ← PC + rel"]]]
  ] },
  { g: "branch", title: { en: "Program Branching", tr: "Program Dallanma" }, fam: [
    ["ACALL", [["ACALL addr11", "x1 (11, 31 … F1)", 2, 2, "", "push PC; PC₁₀₋₀ ← addr11"]]],
    ["LCALL", [["LCALL addr16", "12", 3, 2, "", "push PC; PC ← addr16"]]],
    ["RET", [["RET", "22", 1, 2, "", "PCH ← pop; PCL ← pop"]]],
    ["RETI", [["RETI", "32", 1, 2, "", "PCH ← pop; PCL ← pop; enable lower-priority interrupts"]]],
    ["AJMP", [["AJMP addr11", "x1 (01, 21 … E1)", 2, 2, "", "PC₁₀₋₀ ← addr11"]]],
    ["LJMP", [["LJMP addr16", "02", 3, 2, "", "PC ← addr16"]]],
    ["SJMP", [["SJMP rel", "80", 2, 2, "", "PC ← PC + rel"]]],
    ["JMP", [["JMP @A+DPTR", "73", 1, 2, "", "PC ← A + DPTR"]]],
    ["JZ", [["JZ rel", "60", 2, 2, "", "if A = 0: PC ← PC + rel"]]],
    ["JNZ", [["JNZ rel", "70", 2, 2, "", "if A ≠ 0: PC ← PC + rel"]]],
    ["CJNE", [["CJNE A,direct,rel", "B5", 3, 2, "CY", "if A ≠ (direct): jump; CY ← A < (direct)"], ["CJNE A,#data,rel", "B4", 3, 2, "CY", "if A ≠ #data: jump; CY ← A < #data"],
      ["CJNE Rn,#data,rel", "B8–BF", 3, 2, "CY", "if Rn ≠ #data: jump; CY ← Rn < #data"], ["CJNE @Ri,#data,rel", "B6–B7", 3, 2, "CY", "if ((Ri)) ≠ #data: jump; CY ← ((Ri)) < #data"]]],
    ["DJNZ", [["DJNZ Rn,rel", "D8–DF", 2, 2, "", "Rn ← Rn − 1; if Rn ≠ 0: jump"], ["DJNZ direct,rel", "D5", 3, 2, "", "(direct) ← (direct) − 1; if ≠ 0: jump"]]],
    ["NOP", [["NOP", "00", 1, 1, "", "—"]]]
  ] }
];
/**
 * Emülatörün açıklama sözlüğünde (emulator/descriptions.js) olmayan komut ailelerinin açıklamaları.
 * @type {Object<string, Bilingual>}
 */
const ISA_DESC_EXTRA = {
  MOVX: { en: "Reads or writes external data memory (XRAM) through @Ri or DPTR.", tr: "Harici veri belleğini (XRAM) @Ri ya da DPTR üzerinden okur veya yazar." },
  XCHD: { en: "Exchanges only the low nibble of A with the low nibble of the indirectly addressed RAM byte.", tr: "A'nın alt 4 bitini, dolaylı adreslenen RAM byte'ının alt 4 bitiyle değiştirir." },
  DA: { en: "Decimal-adjusts A after a BCD addition so it holds two valid BCD digits.", tr: "BCD toplamadan sonra A'yı düzeltir; A iki geçerli BCD basamak tutar." },
  JBC: { en: "Jumps if the bit is 1 and clears the bit in the same instruction.", tr: "Bit 1 ise atlar ve aynı komutta biti sıfırlar." },
  ANL_bool: { en: "Logical AND of the carry flag with a bit (or its complement).", tr: "Elde bayrağı (CY) ile bir bitin (ya da tersinin) VE işlemi." },
  ORL_bool: { en: "Logical OR of the carry flag with a bit (or its complement).", tr: "Elde bayrağı (CY) ile bir bitin (ya da tersinin) VEYA işlemi." },
  MOV_bool: { en: "Copies a bit to the carry flag or the carry flag to a bit.", tr: "Bir biti CY'ye ya da CY'yi bir bite kopyalar." }
};
