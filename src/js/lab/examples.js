/**
 * @file        src/js/lab/examples.js
 * @summary     Code Lab'daki "Örnek yükle…" listesinde bulunan hazır programlar.
 * @description İlk örnek, Code Lab ilk kez açıldığında editöre yüklenen varsayılan koddur.
 *              Yeni bir örnek eklemek için listeye `{ name: { en, tr }, code: "…" }` kaydı eklenir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.2.0 (2026-11-15)
 */

/**
 * Örnek programlar (listede görünme sırasıyla).
 * @type {Array<{name: Bilingual, code: string}>}
 */
const LAB_EXAMPLES = [
  { name: { en: "Subroutine calls (course example)", tr: "Alt program çağrıları (ders örneği)" }, code:
`; Nested subroutine calls with ACALL and LCALL
        ORG   0000h
        LJMP  Main              ; skip the interrupt vector area

        ORG   0030h
Main:   MOV   A,#05h
        ACALL AddSub            ; 2-byte call inside the same 2 KB block
        NOP
        MOV   R0,#10h
        LCALL FarSub            ; 3-byte call, reaches any address
        SJMP  $                 ; end of program

        ORG   0040h
AddSub: ADD   A,#03h
        NOP
        LCALL FarSub            ; nested call
        RET

        ORG   0900h             ; outside the first 2 KB block
FarSub: MOV   P1,A
        NOP
        RET
        END
` },
  { name: { en: "Stack corruption (notebook example)", tr: "Stack bozulması (defterdeki örnek)" }, code:
`; LED routine plus a RAM-clear routine.
; Watch the stack: ClearRam wipes 01h-7Fh, including the return addresses!
        ORG   0000h
        LJMP  Start

        ORG   0030h
Start:  MOV   A,#04h
        ACALL LedOn
        MOV   A,#0FFh
        ACALL LedOn
        SJMP  $

LedOn:  NOP
        MOV   P0,A
        ACALL ClearRam
        NOP
        RET

ClearRam:
        MOV   R0,#7Fh
Clear:  MOV   @R0,#00h
        DJNZ  R0,Clear
        RET                     ; pops 00h:00h -> jumps to 0000h!
        END
` },
  { name: { en: "Loop with DJNZ and port output", tr: "DJNZ döngüsü ve port çıkışı" }, code:
`; Count R7 down from 5 and show it on P1 (LEDs active-low)
        ORG   0000h
        MOV   R7,#05h
Loop:   MOV   A,R7
        CPL   A
        MOV   P1,A
        DJNZ  R7,Loop
        SJMP  $
        END
` },
  { name: { en: "PUSH / POP and a safe stack", tr: "PUSH / POP ve güvenli stack" }, code:
`; Move the stack above the register banks, then swap A and B via the stack
        ORG   0000h
        MOV   SP,#2Fh
        MOV   A,#11h
        MOV   B,#22h
        LCALL SwapAB
        SJMP  $

SwapAB: PUSH  ACC
        PUSH  B
        POP   ACC
        POP   B
        RET
        END
` }
];
