# Jr-106: notice of origin and modifications

Jr-106 — Copyright (C) 2026 Fabio Lopes Music (FLM Firmware Lab). Licensed under GPL-3.0-only (see [LICENSE](LICENSE)).

This program is a modified version of other GPL software. As section 5(a) of the GNU GPL v3 asks, this file
states what was changed, and when.

## Where it comes from

| Work | Authors | Licence | Used for |
| --- | --- | --- | --- |
| [Felucca](https://github.com/hugelton/Felucca) 1.6.1 | Leo Kuroshita, Hügelton Instruments, and contributors | GPL-3.0-only | the whole firmware Jr-106 is built on |
| [Felucca, SMK-37 port](https://github.com/genkigenki/Felucca) (branch `smk37`, commit `b67312c`) | M. Geisler (genkigenki / makkuro) | GPL-3.0-only | the SMK-37 Pro hardware layer and build target |
| [Ultramaster KR-106](https://github.com/kayrockscreenprinting/ultramaster_kr106) | Karl LaRocca, David Mansfield | GPL-3.0 | the Juno voice's constants and curves, the chorus constants, the factory patches (`KR106_Presets_JUCE.h`) |
| [Rajdhani](https://github.com/google/fonts/tree/main/ofl/rajdhani) | Indian Type Foundry | SIL OFL 1.1 | screen text (patch names, banks) |
| [Unbounded](https://github.com/google/fonts/tree/main/ofl/unbounded) | The Unbounded Project Authors | SIL OFL 1.1 | the Jr-106 logo |

Jr-106 uses no JUCE code: the KR-106's DSP was re-written in fixed-point C for the SMK-37's chip.
The KR-106's version (GPL-3.0, no version number given) is used under version 3, so the combined work is
GPL-3.0-only, as Felucca is.

## New files (Jr-106), November–December 2026

- `firmware/src/eng_juno.c` — the JUNO engine (DCO, VCF, HPF, VCA)
- `firmware/src/juno_chorus.c` — the Juno-106 chorus I / II / I+II
- `firmware/src/juno_tables.h` — the engine's curves (resonance, VCF FREQ, VCA...)
- `firmware/src/juno_patches.h` — the 256 factory patches, generated from the KR-106's presets
- `firmware/src/jr106.c` — the panel map and the screens
- `tools/gen_jr_logo.py` — the logo
- `tools/jr106/` — the factory patches' generator: `gen_patches.cpp` (built against the KR-106's DSP headers and
  presets), `j6map.txt` (the Juno-60's SUB / NOISE sliders), `level_fix.txt` (each patch's level against the KR-106)
- `tools/gen_jr_panel.py` — the panel guide (`docs/panel.svg`, `docs/panel.png`)
- `docs/screens.png` — the screens, rendered from the firmware's own drawing code
- `assets/fonts/` — Rajdhani Bold and Unbounded, with their OFL texts

## Felucca files changed by Jr-106, November–December 2026

All the changes are behind `FELUCCA_JUNO` (build with `FELUCCA_JUNO=1`); without it, the build is Felucca's.

- `firmware/engines/src/felucca_engine.h` (Felucca-Engines submodule, MIT)
- `firmware/hal/smk_input.h`
- `firmware/src/category.c`, `console.c`, `core.h`, `engines.c`, `fx.c`, `gfx.c`, `main.c`, `midi_control.c`,
  `params.c`, `ui.c`, `ui_draw.c`, `ui_input.c`, `ui_menu.c`, `upreset.c`, `usb.c`, `voice.c`
- `tools/build.py`, `tools/gen_aa_font.py`

What changed, in short: the JUNO engine takes SLICE's place; tracks 2-4 and Felucca's presets are removed in
the Jr-106 build; the panel and screens follow the Juno-106; the USB name and the splash say "Jr-106";
the ABOUT / CREDITS screen keeps Felucca's and the KR-106's credits and licence notices.
Since v0.7 the Jr-106 build also has its own delay (fx.c `jr_delay`: MONO, PING-PONG, STEREO, ANALOG) in place of
Felucca's tempo delay, keeps the reverb in 32 bits, plays the JUNO engine without velocity (voice.c), and uses two
unused global ids for the delay's type and time (core.h, params.c).

The exact changes are in the repository's history (`git log`, `git diff b67312c`).
