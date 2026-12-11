# Changelog

## v0.7 (beta) — December 2026

### Sound

- **New VCF**: the KR-106's model of the Juno-106's filter. The resonance loop goes through the BA662's
  differential pair, as on the hardware: the resonance lifts the input instead of thinning it, and the
  self-oscillation is bounded and clean. The filter's own noise lets a patch with only resonance start to sing.
- **The filter runs between notes**, as the real one: a self-oscillating patch sounds at once, at its level,
  instead of growing out of the noise.
- **Juno-60 curves for groups C and D**: the Juno-60's resonance curve, and its envelope's attack and release
  shapes (a release ends sooner from a lower sustain, as on the 60). A sound saved in the U group remembers
  whether it came from a Juno-106 or a Juno-60 patch.
- **No velocity**, as the Juno-106: every note plays at full level.
- **Patch levels matched to the KR-106's**, patch by patch: moving between patches no longer jumps in volume.
- **More headroom**: six loud voices through the chorus no longer clip (the chorus line is now 32-bit); this
  removes the saturation some patches had.
- **Quieter reverb tails**: the reverb now runs in 32 bits; its tails were grainy before.
- The **HPF** no longer leaves grit on quiet notes or an offset after them.
- **D34 Drawbar Organ** fixed: it was nearly silent.

### Panel

- **Values read 0.0 to 10.0**, like the Juno's sliders (128 steps underneath).
- **New knob feel**: a click at a time is the finest step; a fast turn covers the whole range in about 2
  seconds. The sound follows smoothly: a fast turn of FREQ is a sweep, not a staircase.
- **Faders pick up the patch's values**: a fader changes the ADSR only once it reaches the patch's value, so
  loading a patch and touching a fader never makes the sound jump. The envelope view shows the patch's ADSR in
  grey, the faders' in amber, and an arrow (▲ / ▼) under each fader still to move. Pad 16 (MANUAL) takes all four.
- **FX page, System-8 style** (TYPE / TIME / LEVEL):
  - K2 **REV TYPE**: ROOM, HALL or SPRING, each with its own size and damping
  - K3 **REV LEVEL**
  - K4 **DLY TYPE**: MONO, PING-PONG, STEREO or ANALOG (a bucket-brigade echo), each with its own feedback
  - K5 **DLY TIME**: 20 ms to 1.4 s, gliding like a tape echo
  - K6 **DLY LEVEL**
- Fixed: on the FX page, turning K4 could load another patch.

### Documentation

- README: the new FX page, the faders' pick-up, the values, no velocity, the new sound notes.
- New panel guide and screens.
- `tools/jr106/`: the generator of the factory patches (`gen_patches.cpp`, `j6map.txt`, `level_fix.txt`).

## v0.5 (beta) — 29 November 2026

The first public release: a 6-voice Juno-106 voice and its chorus, 256 factory patches (Juno-106 and Juno-60),
a U group of 32 slots, three knob pages, the ADSR on the faders and the Juno's switches on the pads.
