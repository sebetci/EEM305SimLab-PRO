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
