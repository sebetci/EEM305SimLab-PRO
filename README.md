# EEM305SimLab - 8051 Simulation Laboratory

This is a simulation tool developed by **Sercan Sebetçi** for the **EEM305 Microprocessors** course (instructed by Prof. Dr. Şuayb Çağrı Yener) in the Department of Electrical and Electronics Engineering, Faculty of Engineering at Sakarya University.

It serves as an interactive learning environment for the MCS-51 (8051) architecture. By executing instructions step-by-step, you can monitor changes in the PC (Program Counter), SP (Stack Pointer), registers, internal RAM, and flash memory, as well as write and simulate your own assembly programs.

## Quick Start

- **Open in your browser:** [https://sebetci.github.io/EEM305SimLab-PRO/](https://sebetci.github.io/EEM305SimLab-PRO/)

## How to Run

1. Copy the entire folder to your computer: `index.html`, `src/`, and `vendor/`
2. Double-click the `index.html` file to run the program.

No installation, compilation, or internet connection is required.

Chrome or Edge is recommended as the browser.

## Features

- **Subroutine Calls:** ACALL / LCALL / RET; PC, SP, stack, flash, and RAM (Micro-step Support)
- **Code Lab:** Syntax-highlighted editor, browser-based 8051 assembler, and emulator
- **Data Flow Diagram:** Data packets moving between Flash - CPU (PC, SP) - RAM
- **Timeline:** Step-by-step execution graph of the SP and A registers
- **Register Watch:** Live monitoring of selected registers out of 38 at each step (Settings › Registers)
- **Instruction Set:** Supports all 111 instructions offered by the 8051 Architecture, including opcodes, bytes, cycles, and affected flags
- **Two Cores:** ADuC841 (the single-cycle 8052 used in the course: 1 machine cycle = 1 clock, up to 20 MHz) and the classic Intel 8051 (1 machine cycle = 12 clocks). Instruction cycle counts come from the ADuC841/842/843 data sheet (Table 5) and the Intel MCS-51 manual
- **Live Engine:** Code Lab programs run instruction by instruction with no step limit; every step keeps a full copy of the CPU, so you can step back, change an input in the past and let the program run again from there
- **Oscillator Tab:** choose the core and the crystal frequency; see the clock period, the duration of one cycle, the current instruction and the elapsed time, with a timing diagram of XTAL1 (input) and ALE (output)
- **Manual and Automatic Run:** choose Manual (step with the buttons/arrow keys) or Auto in the toolbar; in Auto, Run keeps each step on screen for its simulated duration × the time scale (×1 … ×10 000 000; ×1 000 000: 1 µs → 1 s). The real time elapsed since Run (pauses excluded) is shown next to the simulated time; Reset (or Home) returns everything to the start, including the pin inputs you set
- **Oscillator and Signals:** below the data flow diagram, in both modes: a logic-analyzer style view of the XTAL1 clock (input), ALE (output), the ADuC841 PWM outputs and the port pins the program uses (ports with many pins are drawn as a bus with hex values). In Manual mode it shows the last 3 instructions; in Auto mode it scrolls live. The frequency and duty cycle of PWM outputs and of pins toggled by software are shown
- **Machine Cycles:** the flash table shows the cycles of every instruction next to it; a card shows the total cycles and the simulated time
- **Ports at Bit Level:** latch, external input, pin level and direction of each bit for all four ports; changed bits are highlighted and every bit change is listed. Pins the program does not only write to have switches that drive them. Reading instructions read the pins (latch AND input); read-modify-write instructions read the latch. On the ADuC841, Port 1 is input only
- **Timers:** Timer 0/1 (modes 0–3, GATE, counter inputs T0/T1) and, on the ADuC841, Timer 2 (16-bit auto-reload / capture, T2/T2EX)
- **Interrupts:** IE0, TF0, IE1, TF1 and, on the ADuC841, ADCI and TF2/EXF2, with IE/IP priorities, nesting, RETI and the data sheet's polling order; every source can be triggered by hand
- **ADuC841 ADC:** 12-bit, 8 channels; ADCCON1/2/3 bit by bit, conversion time from the ADC clock divider and acquisition time; each channel's input is a signal model you type (e.g. `1.25 + 1*sin(2*pi*1000*t)`), plotted with the converted samples
- **ADuC841 DAC:** DAC0/DAC1, 8/12-bit, 0…VREF or 0…AVDD, SYNC; output voltages plotted over time
- **ADuC841 PWM:** PWMCON modes 1–6, clock source and divider; period, frequency, duty cycle and the output waveforms on P2.6/P2.7 (or P3.4/P3.3)

## Folder Structure

```text
index.html          Program Entry File
src/css/            Style Files
src/js/             Source Code (Assembler, Emulator, Screens)
vendor/             Third-party Libraries
docs/               Documentation
```

## Contact

sercan.sebetci@ogr.sakarya.edu.tr
