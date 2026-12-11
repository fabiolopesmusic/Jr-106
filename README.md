# Jr-106

**A Roland Juno-106 for the M-VAVE SMK-37 Pro**, by **FLM Firmware Lab** (Fabio Lopes Music) — free, open-source
custom firmware (GPL-3.0-only).

Jr-106 turns the SMK-37 Pro into a dedicated Juno-style instrument: a 6-voice polysynth modelled on the Juno-106,
its famous chorus, the Juno-106 and Juno-60 factory sounds, and the keyboard's knobs, faders and pads laid out
like the Juno's panel.

![Jr-106 panel guide](docs/panel.png)

> **Status:** beta (v0.7, [what's new](CHANGELOG.md)). Tested on an SMK-37 Pro. The Elite and MKE-P37 builds are untested.
> Installing custom firmware is **at your own risk**. Keep a backup of your flash, and keep M-VAVE's stock
> package (V016) at hand to go back.

## Contents

- [Features](#features)
- [Install](#install)
- [Quick start](#quick-start)
- [The panel](#the-panel): [knobs](#knobs-three-pages) · [pads](#pads) · [faders](#faders) · [buttons](#buttons) · [keys and wheels](#keys-and-wheels)
- [Patches](#patches)
- [Saving your sounds (WRITE)](#saving-your-sounds-write)
- [The screen](#the-screen)
- [Effects, arpeggiator and sequencer](#effects-arpeggiator-and-sequencer)
- [The sound](#the-sound)
- [Build from source](#build-from-source) · [Changelog](CHANGELOG.md)
- [Credits](#credits) · [Licence](#licence) · [Trademarks](#trademarks)

## Features

- **Juno-106 voice**, 6 voices: DCO with saw, pulse/PWM, a square sub-oscillator and noise; 4-pole low-pass VCF
  with resonance up to self-oscillation; the 106's 4-position HPF (with its bass boost); VCA by ENV or GATE;
  one ADSR; LFO with delay
- **The Juno chorus**: I, II and I+II, modelled on the 106's two BBD lines
- **256 factory patches** with their full names: groups **A/B**, the Juno-106's 128 factory patches; groups
  **C/D**, the Juno-60's 112 factory patches (from the factory tape) and 16 INIT slots
- **U group**: 32 slots for your own sounds (WRITE with the BT button)
- **A Juno panel on the SMK-37**: three knob pages (VCF, DCO, FX), the ADSR on the faders, the Juno's switches
  on the pads, each lit in its section's colour
- **Values as the Juno's panel reads them**: 0.0 to 10.0, with smooth knob sweeps
- **Reverb and delay with TYPE / TIME / LEVEL**, as on a Roland System-8: reverb ROOM, HALL or SPRING; delay MONO,
  PING-PONG, STEREO or ANALOG
- **More than a Juno**: drive, an INSERT effect, arpeggiator and sequencer (from Felucca)

## Install

You need an M-VAVE **SMK-37 Pro**, a USB cable and a Mac or PC.

1. **Update the keyboard to M-VAVE's stock firmware V016** with M-VAVE's updater, **M-UPGRADE**, and keep the
   V016 package (`SMK-37 Pro_016.fwsc`): it is your way back.
2. **Download** the firmware: [**jr106-smk37-pro-v0.7.fwsc**](https://github.com/fabiolopesmusic/Jr-106/releases/download/v0.7/jr106-smk37-pro-v0.7.fwsc) (v0.7 beta; all versions in [Releases](../../releases)).
3. **Install it with M-Flasher:** connect the keyboard by USB, open M-Flasher, back up the keyboard's flash first,
   then choose the Jr-106 `.fwsc` file and write it.
4. **Keep the USB cable connected** until the keyboard restarts. It starts on the Jr-106 screen, ready to play.

**Going back to the stock firmware:** open M-UPGRADE, choose the V016 package (*Change firmware*) and press
*Start upgrade*. It works directly, because the Jr-106 package keeps the keyboard's model name.

**Safety:** the first start clears the stock firmware's settings in the shared data area. The firmware never
writes the keyboard's calibration, Bluetooth pairing or key areas (see [SMK37.md](SMK37.md#safety)).

**Developers:** Felucca's command-line installer also works, from a clone of this repository:
`python3 tools/fm1_install.py jr106-smk37-pro-vX.Y.fwsc` (it needs `pip3 install mido python-rtmidi`).

## Quick start

1. **Play.** The keys play the Jr-106. The screen shows the patch name and an oscilloscope.
2. **Choose a sound.** Press **<** or **>** to step through the patches, or tap **PATCH**: the pads become
   8 banks (top row) and 8 numbers (bottom row), like the Juno's patch buttons. Tap PATCH again to go back.
3. **Shape it.** Turn **K1–K8**: the VCF page is first (FREQ, RES, ENV...). Press **pad 1** (or KNOB BANK) for
   the DCO page, and again for the FX page. Move **F1–F4** for the ADSR.
4. **Switch things on and off** with the pads: waveforms, chorus, RANGE, VCA mode, arpeggiator...
5. **Keep it.** Tap **BT** (WRITE), choose a U bank on the top row and a number on the bottom row.

## The panel

The guide at the top of this page shows every control. In detail:

### Knobs: three pages

**Pad 1 (KNOBS)** or the **KNOB BANK** button changes the page: VCF → DCO → FX. Pad 1 is lit in the page's colour,
and the page's name is on the top right of the screen. Turning a knob shows its name, its value and the eight
bars of the page on the screen for about 1.5 seconds.

Values read **0.0 to 10.0**, like the Juno's sliders (with 128 steps underneath); the switches show their names
(ROOM, PING-PONG...). Turn slowly, a click at a time, for the finest step; turn faster and the steps grow, so one
quick turn (about 2 seconds) covers the whole range. The sound follows the knob smoothly: a fast turn of FREQ is a
sweep, not a staircase.

| Knob | VCF page (orange) | DCO page (red) | FX page (blue) |
| --- | --- | --- | --- |
| **K1** | **FREQ**: the cutoff | **DCO LFO**: vibrato depth (LFO → pitch) | **VOLUME**: the overall level |
| **K2** | **RES**: resonance, up to self-oscillation | **PWM**: pulse width (MAN) or its LFO depth (LFO) | **REV TYPE**: ROOM, HALL or SPRING |
| **K3** | **ENV**: how much the envelope moves the cutoff (its sign: pad 7) | **SUB**: the sub-oscillator level | **REV LEVEL**: how much reverb |
| **K4** | **KYBD**: keyboard tracking of the cutoff | **NOISE**: the noise level | **DLY TYPE**: MONO, PING-PONG, STEREO or ANALOG |
| **K5** | **VCF LFO**: LFO → cutoff | **VCA LEVEL**: the voice's level | **DLY TIME**: 20 ms to 1.4 s |
| **K6** | **HPF**: high-pass, 4 positions (0 bass boost, 1 flat, 2, 3) | **PORTA**: portamento (glide) | **DLY LEVEL**: how much delay |
| **K7** | **LFO RATE** | **TUNE**: fine tune, ±50 cents | **DRIVE**: distortion |
| **K8** | **LFO DELAY**: the LFO fades in after each note | — | **INSERT**: the insert effect (OFF, SOFT, HARD, FOLD, FUZZ, CRUSH, PHASR, FLANG, CHOR) |

### Pads

The pads have two layers. The **SWITCHES** layer is the normal one; tap **PATCH** for the
[PATCH layer](#choosing-a-patch). Each switch is lit in its section's colour: **bright = on, dim = off**.

| Pad | Name | What it does | Colour |
| --- | --- | --- | --- |
| 1 | **KNOBS** | the knob page: VCF → DCO → FX | the page's colour |
| 2 | **RANGE** | the DCO's octave: 16' → 8' → 4' (dim, half, full) | DCO blue |
| 3 | **GROUP** | the next group, same bank and number: A → B → C → D → U | the group's colour |
| 4 | **PULSE** | the pulse wave on / off | DCO blue |
| 5 | **SAW** | the sawtooth on / off | DCO blue |
| 6 | **PWM** | LFO (the LFO moves the width) / MAN (K2 sets it) | DCO blue |
| 7 | **ENV** | the VCF envelope's polarity: + (lit) / − (dim) | VCF orange |
| 8 | **VCA** | ENV (lit: the ADSR shapes the level) / GATE (dim: on/off, like an organ) | VCA green |
| 9 | **CHORUS OFF** | no chorus | CHORUS teal |
| 10 | **CHORUS I** | chorus I | CHORUS teal |
| 11 | **CHORUS II** | chorus II | CHORUS teal |
| 12 | **CHORUS I+II** | both buttons, as on the Juno-106: a fast, shallow vibrato | CHORUS teal |
| 13 | **LFO TRIG** | NOTE (dim: the LFO restarts with each note) / FREE (lit: it runs freely) | LFO amber |
| 14 | **HOLD** | the arpeggiator's hold | system purple |
| 15 | **ARP** | the arpeggiator on / off | system purple |
| 16 | **MANUAL** | sets the ADSR to where the four faders stand | system purple |

With both PULSE and SAW on you hear both waves; with both off, only SUB and NOISE.

### Faders

| Fader | ENV bank (the default) |
| --- | --- |
| **F1** | ATTACK |
| **F2** | DECAY |
| **F3** | SUSTAIN |
| **F4** | RELEASE |

Moving a fader shows the envelope on the screen, the stage you move highlighted.

**The faders pick up the patch's values.** When you load a patch, the faders are probably not where its ADSR is.
A fader changes the sound only once it reaches the patch's value (moves past it, or comes very close to it),
so the sound never jumps. Until then the screen shows the patch's envelope in grey, the faders' in amber, and an
arrow under each fader still to move: **▲** move it up, **▼** move it down. Each fader picks up on its own.
**Pad 16 (MANUAL)** takes all four at once, from where they stand.

**FADER BANK** steps through the banks: **ENV** → LEVEL → PAN → REV → DLY (in the mixer banks, fader 1 is the
Jr-106's track).

### Buttons

| Button | Jr-106 |
| --- | --- |
| **PATCH** | tap: the PATCH layer on the pads (tap again: back to the switches). Hold: the menu (settings, ABOUT / CREDITS, INFO) |
| **BT** | tap: **WRITE** your sound to the U group |
| **<** / **>** | the previous / next patch (the factory ones, then your U slots) |
| **KNOB BANK** | the knob page (as pad 1). Lit on the DCO and FX pages |
| **FADER BANK** | the faders' bank: ENV, LEVEL, PAN, REV, DLY |
| **OCT−** / **OCT+** | the keyboard's octave. In the PATCH layer: the group before / after |
| **ARP**, **SCALE**, **GLOBE**, **FX**, **SEQ** | open those settings pages (Felucca's); tap **PATCH** to come back to the Jr-106 screen |
| **SEQ PLAY** / **SEQ REC** | the sequencer's play and record |
| **CHORD**, **NOTE REPEAT**, **PARA** | not used: their pages (envelope, LFO, sound edit) are on the Jr-106 panel itself |

### Keys and wheels

- **37 keys, C3–C6**, play the Jr-106 (6 voices). Like the Juno-106, the sound does not follow velocity: every
  note plays at full level.
- **Pitch wheel**: pitch bend (2 semitones unless set otherwise).
- **Mod wheel**: vibrato from the LFO, like pushing the Juno's bender lever forward; it follows LFO RATE and
  LFO DELAY. Full: about ±¾ semitone.
- Keys and wheels are also sent as **USB MIDI**, and the Jr-106 plays from USB MIDI.

## Patches

| Group | Model | Banks | Patches |
| --- | --- | --- | --- |
| **A** | JUNO-106 | 1–8 | the Juno-106's factory patches A11–A88 |
| **B** | JUNO-106 | 1–8 | the Juno-106's factory patches B11–B88 |
| **C** | JUNO-60 | 1–8 | the Juno-60's factory patches |
| **D** | JUNO-60 | 1–8 | the rest of the Juno-60's patches, then INIT sounds |
| **U** | USER | 1–4 | your 32 sounds, U11–U48 |

A patch is named by its group, bank and number, like the Juno: **A15** is group A, bank 1, number 5.

### Choosing a patch

- **< / >**: one patch at a time, through all the groups (empty U slots are skipped).
- **PATCH layer**: tap PATCH. Top row = **BANK 1–8**, bottom row = **NUMBER 1–8**: press a bank, then a number,
  and the patch loads. **OCT− / OCT+** choose the group. The screen lists the 8 patches of the bank.
- **Pad 3 (GROUP)**: the same bank and number in the next group (A15 → B15 → C15...).

When you change a sound, an **asterisk** appears after its name (*Moving Strings\**), like the Juno-106's MANUAL
light: the sound is no longer the stored patch. Loading a patch clears it.

**At power-on** the Jr-106 loads its last patch again, as the Juno does: changes you did not WRITE are gone.

## Saving your sounds (WRITE)

1. Tap **BT**. The screen turns to **WRITE** and shows the U slots; the pads turn red.
2. Press a **top-row pad (1–4)** for the U bank.
3. Press a **bottom-row pad (1–8)** for the number. The sound is saved there, named after the patch it came from,
   and the screen says **WRITTEN U23** (for example).

Tap **PATCH** (or BT again) to cancel. Writing to a slot replaces what was in it.

## The screen

![The Jr-106 screens](docs/screens.png)

- **Top line**: the Jr-106 logo; on the right the knob page (VCF / DCO / FX), or PATCH, WRITE or ENV; the chorus
  mode (CH I, CH II, CH I+II) and ARP when it is on; the battery. Messages (a pad, a button) appear here for a moment.
- **Red band**: the patch name, with the asterisk when it was changed.
- **Centre**: the oscilloscope. A knob you move shows large: its name, its value (0.0–10.0) and the page's bars.
  A fader shows the envelope: the patch's in grey, the faders' in amber, the arrows of the faders still to pick up.
  In the PATCH and WRITE layers, the 8 patches of the bank.
- **Blue band**: GROUP, the model (JUNO-106, JUNO-60 or USER), BANK and the bank-and-number display in red
  7-segment digits, like the Juno's.

## Effects, arpeggiator and sequencer

The Juno sound is dry, as the original; the chorus is the Juno's own effect. On top, from Felucca:

- **Reverb**: K2 chooses the type, each with its own size and damping: **ROOM** (a small room), **HALL**
  (a large hall) or **SPRING** (a spring tank). K3 sets how much.
- **Delay**: K4 chooses the type, each with its own feedback: **MONO** (one echo line), **PING-PONG** (the echoes
  bounce left and right), **STEREO** (two lines, the right one at ¾ of the time: a wide double echo) or **ANALOG**
  (a bucket-brigade: darker on each repeat, a slow wobble, soft saturation). K5 sets the time (20 ms to 1.4 s; it
  glides to a new time like a tape echo), K6 how much.
- **Drive** (K7) and the **INSERT** effect (K8). The **FX** button opens Felucca's effect settings.
- **Arpeggiator**: pad 15 turns it on, pad 14 holds it. The **ARP** button opens its settings (mode, rate,
  octaves, gate...).
- **Sequencer**: the **SEQ** button opens it; **SEQ PLAY** and **SEQ REC** start and record.

## The sound

The voice follows the [Ultramaster KR-106](https://github.com/kayrockscreenprinting/ultramaster_kr106), which was
measured on Juno hardware:

- **VCF**: the KR-106's model of the 106's filter: a 4-pole cascade (the IR3109) whose resonance loop goes through
  the BA662's differential pair, as on the hardware, so the resonance lifts the input instead of thinning it, and
  the self-oscillation is bounded and clean. The filter runs between notes, as the real one: a self-oscillating
  patch sounds at once.
- **Juno-106 and Juno-60 curves**: groups A/B use the 106's resonance curve and VCA; groups C/D the Juno-60's
  resonance curve, VCA, and its envelope's attack and release shapes.
- **The DCO's mix, the cutoff's DAC curve, the HPF positions and the chorus's times and rates** as the KR-106.
- **Patch levels** matched to the KR-106's, patch by patch, so moving between patches does not jump in volume.

It runs in fixed point on the SMK-37's chip. It is a model, not a sample of the Juno: some patches are very close
to the hardware, others still differ. Reports and recordings are welcome in [Issues](../../issues).

## Build from source

Jr-106 builds like Felucca for the SMK-37 (see [BUILDING.md](BUILDING.md) and [SMK37.md](SMK37.md)):

```sh
git clone --recurse-submodules https://github.com/fabiolopesmusic/Jr-106.git
cd Jr-106
FELUCCA_SLICE=0 FELUCCA_JUNO=1 BOARD=smk37 ./build.sh
```

The Jr-106 sources are `firmware/src/eng_juno.c` (the voice), `firmware/src/juno_chorus.c` (the chorus),
`firmware/src/juno_tables.h`, `firmware/src/juno_patches.h` (the patches) and `firmware/src/jr106.c`
(the panel and the screen). `tools/jr106/gen_patches.cpp` generates `juno_patches.h` from the KR-106's presets
(with `j6map.txt` and `level_fix.txt`); `tools/gen_jr_panel.py` draws the panel guide above. Everything else is Felucca, with
the changes listed in [NOTICE-JR106.md](NOTICE-JR106.md).

## Credits

Jr-106 stands on the work of others — thank you:

- **[Felucca](https://github.com/hugelton/Felucca)** by Leo Kuroshita ([Hügelton Instruments](https://hugelton.com)) —
  the firmware Jr-106 is built on (GPL-3.0-only)
- **Felucca's SMK-37 port** by M. Geisler ([genkigenki](https://github.com/genkigenki/Felucca)) —
  the SMK-37 hardware layer (GPL-3.0-only)
- **[Ultramaster KR-106](https://github.com/kayrockscreenprinting/ultramaster_kr106)** by Karl LaRocca and
  David Mansfield — the voice model's constants, the chorus and the factory patch data (GPL-3.0)

The full list, including every library, font and sample set Felucca uses, is in [CREDITS.md](CREDITS.md), and on
the keyboard in **PATCH (hold) → ABOUT / CREDITS**. Licences: [LICENSING.md](LICENSING.md), [LICENSE](LICENSE)
and [LICENSES/](LICENSES/).

## Licence

Jr-106 is free software: GPL-3.0-only. You can use, study, change and share it under the terms of the
[GNU General Public License, version 3](LICENSE). It comes with **no warranty**.

## Trademarks

Roland, Juno, Juno-60 and Juno-106 are trademarks of Roland Corporation. M-VAVE and SMK-37 are trademarks of
their owner. Jr-106 is an independent project, not affiliated with, endorsed by or supported by Roland, M-VAVE,
Hügelton Instruments or the KR-106's authors.
