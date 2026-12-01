/**
 * @file        src/js/lab/examples.js
 * @summary     Code Lab'daki "Örnek yükle…" listesinde bulunan hazır programlar.
 * @description İlk örnek, Code Lab ilk kez açıldığında editöre yüklenen varsayılan koddur.
 *              Yeni bir örnek eklemek için listeye `{ name: { en, tr }, code: "…" }` kaydı eklenir.
 *
 * @author      Sercan Sebetçi <sercan.sebetci@ogr.sakarya.edu.tr>
 * @copyright   2026 Sercan Sebetçi
 * @license     MIT
 * @version     1.5.0 (2026-12-01)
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
` },
  { name: { en: "Port input and output (switches and LEDs)", tr: "Port giriş ve çıkışı (anahtar ve LED)" }, code:
`; P1: input (switches) · P2: output (LEDs)
; In the Ports panel click the P1 input cells to change the switches.
; Each loop reads P1 and writes the inverted value to P2.
; Make P1.7 = 0 to end the program.
        ORG   0000h
        MOV   P2,#00h    ; P2 output: all LEDs off
Loop:   MOV   A,P1       ; read the P1 PINS (latch AND input)
        CPL   A          ; switch 0 (pressed) -> LED 1 (on)
        MOV   P2,A       ; write the P2 LATCH
        CPL   P2.7       ; read-modify-write: reads the P2 latch
        JB    P1.7,Loop  ; P1.7 = 1: keep looping
        SJMP  $          ; P1.7 = 0: end of program
        END
` },
  { name: { en: "Timer 0 interrupt and INT0", tr: "Timer 0 kesmesi ve INT0" }, code:
`; Timer 0 (mode 2, 8-bit auto-reload) overflows every 32 counts;
; its interrupt toggles the LED on P2.0 (square wave).
; INT0 (P3.2) is edge triggered: use the "pulse" button in the
; Interrupts tab (or the P3.2 switch); R7 counts the pulses.
; Press Run and change the time scale to follow it.
        ORG   0000h
        LJMP  Main
        ORG   0003h      ; INT0 vector
        INC   R7
        RETI
        ORG   000Bh      ; Timer 0 vector
        CPL   P2.0
        RETI
        ORG   0030h
Main:   MOV   TMOD,#02h  ; Timer 0: mode 2
        MOV   TH0,#0E0h  ; reload value: 100h - E0h = 32 counts
        MOV   TL0,#0E0h
        SETB  IT0        ; INT0 edge triggered
        SETB  EX0
        SETB  ET0
        SETB  EA
        SETB  TR0        ; start Timer 0
Wait:   SJMP  Wait       ; the CPU waits here for interrupts
        END
` },
  { name: { en: "ADuC841: ADC to DAC (interrupt)", tr: "ADuC841: ADC'den DAC'a (kesme)" }, code:
`; Continuous conversion on ADC0 (P1.0). Every finished conversion
; raises the ADC interrupt; the ISR copies the 12-bit result to DAC0.
; Change the input signal in the ADC tab; watch the DAC tab.
        ORG   0000h
        LJMP  Main
        ORG   0033h        ; ADC interrupt vector (ADCI)
        MOV   A,ADCDATAH
        ANL   A,#0Fh       ; upper 4 bits hold the channel number
        MOV   DAC0H,A      ; DACxH first ...
        MOV   DAC0L,ADCDATAL ; ... then DACxL updates the output
        RETI
        ORG   0040h
Main:   MOV   ADCCON1,#8Ch ; MD1 = 1 (ADC on), clock f/32, 4 acquisition clocks
        MOV   DACCON,#1Fh  ; 12-bit, 0..VREF, normal, SYNC, both DACs on
        SETB  EADC         ; ADC interrupt enable
        SETB  EA
        MOV   ADCCON2,#20h ; CCONV = 1 (continuous), channel 0
Wait:   SJMP  Wait
        END
` },
  { name: { en: "ADuC841: PWM", tr: "ADuC841: PWM" }, code:
`; PWM mode 3 (twin 16-bit): P2.6 at 25 %, P2.7 at 75 % duty.
; Clock f/1: period 65536 counts. See the PWM tab, or the
; Oscillator tab in Auto mode (scale x1,000) for the live waveforms.
        ORG   0000h
        MOV   PWM0H,#40h   ; PWM0 = 4000h -> 25 %
        MOV   PWM0L,#00h
        MOV   PWM1H,#0C0h  ; PWM1 = C000h -> 75 %
        MOV   PWM1L,#00h
        MOV   PWMCON,#33h  ; mode 3, CDIV /1, CSEL = f (writing resets the counter)
Wait:   NOP                ; keep the core running (a bare SJMP $ ends the simulation);
        SJMP  Wait         ; in Auto mode the Oscillator tab draws both PWM outputs live
        END
` }
];
