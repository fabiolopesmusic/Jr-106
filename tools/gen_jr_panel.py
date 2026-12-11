#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
# Copyright (C) 2026 Fabio Lopes Music (FLM Firmware Lab)
"""Jr-106: the panel guide of the README. A schematic of the M-VAVE SMK-37 Pro (drawn here, not a photo) with what
every control does on the Jr-106 (firmware/src/jr106.c), in the colours of the pad LEDs and of the knob pages.

  gen_jr_panel.py OUT.svg [--png OUT.png]

Text is Inter (SIL OFL 1.1). Every label is measured with the font and checked to fit its box; the script stops
if one does not.
"""
import argparse
import subprocess
import sys
from html import escape

from PIL import ImageFont

FONTS = {
    400: "/usr/share/fonts/opentype/inter/Inter-Regular.otf",
    500: "/usr/share/fonts/opentype/inter/Inter-Medium.otf",
    600: "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf",
    700: "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
}
FAMILY = "Inter, 'Helvetica Neue', Arial, sans-serif"

W, H = 1800, 1180
BG = "#0b0d12"
BODY = "#15181f"
EDGE = "#2a2f3a"
CTRL = "#20242d"
INK = "#f2f2f2"
DIM = "#8b909c"
FAINT = "#5a5f6b"

# the pad LED sections (jr106.c jr_pad_leds C[] and SEC[])
DCO = "#2878ff"
VCF = "#ff500a"
VCA = "#3cdc3c"
CHO = "#00c8aa"
LFO = "#ffa000"
SYS = "#9646ff"
# the knob pages (jr106.c JR_C_VCF / JR_C_DCO / JR_C_FX) and the LFO knobs on the VCF page (JR_AMBER)
P_VCF = "#ff7a45"
P_DCO = "#ff4848"
P_FX = "#5696ff"
P_AMB = "#f2b441"
RED = "#c8102e"

out = []
problems = []
_fonts = {}


def width(s, size, weight):
    key = (size, weight)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(FONTS[weight], size)
    return _fonts[key].getlength(s)


def text(x, y, s, size=16, weight=400, fill=INK, anchor="start", maxw=None, what=None):
    if maxw is not None and width(s, size, weight) > maxw:
        problems.append(f"too wide: {s!r} ({width(s, size, weight):.0f} > {maxw}) {what or ''}")
    out.append(f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FAMILY}" font-size="{size}" font-weight="{weight}" '
               f'fill="{fill}" text-anchor="{anchor}">{escape(s)}</text>')


def rect(x, y, w, h, fill="none", stroke="none", sw=0, rx=0, op=1.0):
    out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}" '
               f'stroke="{stroke}" stroke-width="{sw}"' + (f' opacity="{op}"' if op != 1.0 else "") + "/>")


def line(x1, y1, x2, y2, stroke=EDGE, sw=1.5):
    out.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{stroke}" stroke-width="{sw}"/>')


def circle(cx, cy, r, fill, stroke="none", sw=0):
    out.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')


def pad(x, y, w, h, colour, lines, num=None):
    """a pad: its LED colour as the border and a tint, the number small, the function centred"""
    rect(x, y, w, h, fill=colour, rx=9, op=0.16)
    rect(x, y, w, h, stroke=colour, sw=2.5, rx=9)
    if num is not None:
        text(x + 7, y + 16, str(num), 12, 600, DIM)
    n = len(lines)
    y0 = y + h / 2 - (n - 1) * 9 + 5 + (4 if num is not None else 0)
    for i, (s, size, weight, fill) in enumerate(lines):
        text(x + w / 2, y0 + i * 18, s, size, weight, fill, "middle", maxw=w - 10, what="pad")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("svg")
    ap.add_argument("--png")
    a = ap.parse_args()

    rect(0, 0, W, H, fill=BG)
    # ---- title
    text(40, 58, "Jr-106", 40, 700, INK)
    text(40 + width("Jr-106", 40, 700) + 16, 58, "panel guide  ·  M-VAVE SMK-37 Pro", 22, 500, DIM)
    text(W - 40, 58, "FLM Firmware Lab", 18, 600, DIM, "end")

    # ---- the panel
    PX, PY, PW, PH = 30, 90, W - 60, 620
    rect(PX, PY, PW, PH, fill=BODY, stroke=EDGE, sw=2, rx=26)

    # wheels
    for i, (hw, fn) in enumerate([("PITCH", ["pitch", "bend"]), ("MOD", ["vibrato", "(LFO)"])]):
        x = 58 + i * 82
        rect(x, 130, 56, 170, fill=CTRL, stroke=EDGE, sw=1.5, rx=12)
        for k in range(5):
            line(x + 9, 155 + k * 30, x + 47, 155 + k * 30, FAINT, 1)
        text(x + 28, 322, hw, 14, 600, DIM, "middle")
        text(x + 28, 344, fn[0], 15, 600, P_AMB if i else INK, "middle", maxw=80)
        text(x + 28, 362, fn[1], 13, 400, DIM, "middle", maxw=80)

    # screen
    SX, SY = 238, 122
    rect(SX, SY, 170, 170, fill="#050506", stroke=EDGE, sw=2, rx=8)
    rect(SX + 8, SY + 8, 154, 16, fill="#050506")
    text(SX + 14, SY + 21, "JR-106", 11, 700, INK)
    rect(SX + 8, SY + 28, 154, 30, fill=RED)
    text(SX + 14, SY + 49, "Moving Strings", 15, 600, INK, maxw=146)
    for k in range(6):                                   # a little scope
        line(SX + 14 + k * 24, SY + 104, SX + 34 + k * 24, SY + 70, INK, 1.6)
        line(SX + 34 + k * 24, SY + 70, SX + 34 + k * 24, SY + 104, INK, 1.6) if k < 5 else None
    rect(SX + 8, SY + 118, 154, 44, fill="#1f4fb4")
    text(SX + 14, SY + 133, "GROUP A   JUNO-106", 9, 500, INK)
    text(SX + 14, SY + 155, "BANK 1", 18, 700, INK)
    text(SX + 156, SY + 155, "15", 22, 700, "#ff3b2f", "end")
    text(SX + 85, 316, "SCREEN", 14, 600, DIM, "middle")

    # the small buttons: KNOB BANK, FADER BANK, < >, OCT- OCT+
    small = [("KNOB BANK", "knob page", P_VCF), ("FADER BANK", "fader bank", INK),
             ("<", "patch −", INK), (">", "patch +", INK),
             ("OCT−", "octave −", INK), ("OCT+", "octave +", INK)]
    for i, (hw, fn, col) in enumerate(small):
        x = 52 + (i % 2) * 182
        y = 392 + (i // 2) * 56
        rect(x, y, 56, 26, fill=CTRL, stroke=EDGE, sw=1.5, rx=5)
        text(x + 66, y + 12, hw, 12, 600, DIM, maxw=110)
        text(x + 66, y + 28, fn, 14, 600, col, maxw=110)
    text(52, 576, "In the PATCH layer, OCT−/OCT+", 12, 400, DIM, maxw=360)
    text(52, 592, "choose the group (A B C D U).", 12, 400, DIM, maxw=360)

    # ---- the 8 knobs and their three pages
    KX0, KP = 520, 100                                   # centre of K1, pitch
    pages = [
        ("VCF", P_VCF, ["FREQ", "RES", "ENV", "KYBD", "VCF LFO", "HPF", "LFO RATE", "LFO DELAY"]),
        ("DCO", P_DCO, ["DCO LFO", "PWM", "SUB", "NOISE", "VCA LEVEL", "PORTA", "TUNE", "—"]),
        ("FX", P_FX, ["VOLUME", "REV TYPE", "REV LEVEL", "DLY TYPE", "DLY TIME", "DLY LEVEL", "DRIVE", "INSERT"]),
    ]
    for k in range(8):
        cx = KX0 + k * KP
        text(cx, 124, f"K{k + 1}", 14, 600, DIM, "middle")
        circle(cx, 164, 28, CTRL, EDGE, 2)
        line(cx, 164, cx + 14, 142, INK, 3)
        for p, (pname, col, names) in enumerate(pages):
            c = P_AMB if (p == 0 and k >= 6) else col
            if names[k] == "—":
                c = FAINT
            text(cx, 218 + p * 21, names[k], 14, 700 if p == 0 else 600, c, "middle", maxw=KP - 6, what="knob")
    # the page names on the left of the knob labels
    for p, (pname, col, _) in enumerate(pages):
        text(KX0 - 52, 218 + p * 21, pname, 13, 700, col, "end")

    # ---- the 16 pads (SWITCHES layer)
    PADW, PADH = 90, 76
    pads = [
        (P_VCF, [("KNOBS", 15, 700, INK), ("VCF·DCO·FX", 11, 500, DIM)]),
        (DCO, [("RANGE", 15, 700, INK), ("16' 8' 4'", 12, 500, DIM)]),
        (SYS, [("GROUP", 15, 700, INK), ("A B C D U", 12, 500, DIM)]),
        (DCO, [("PULSE", 15, 700, INK), ("on / off", 12, 500, DIM)]),
        (DCO, [("SAW", 15, 700, INK), ("on / off", 12, 500, DIM)]),
        (DCO, [("PWM", 15, 700, INK), ("LFO / MAN", 12, 500, DIM)]),
        (VCF, [("ENV", 15, 700, INK), ("+ / −", 12, 500, DIM)]),
        (VCA, [("VCA", 15, 700, INK), ("ENV / GATE", 12, 500, DIM)]),
        (CHO, [("CHORUS", 13, 700, INK), ("OFF", 12, 600, DIM)]),
        (CHO, [("CHORUS", 13, 700, INK), ("I", 13, 700, DIM)]),
        (CHO, [("CHORUS", 13, 700, INK), ("II", 13, 700, DIM)]),
        (CHO, [("CHORUS", 13, 700, INK), ("I+II", 13, 700, DIM)]),
        (LFO, [("LFO", 15, 700, INK), ("TRIG", 12, 600, DIM)]),
        (SYS, [("HOLD", 15, 700, INK), ("on / off", 12, 500, DIM)]),
        (SYS, [("ARP", 15, 700, INK), ("on / off", 12, 500, DIM)]),
        (SYS, [("MANUAL", 14, 700, INK), ("ADSR = faders", 11, 500, DIM)]),
    ]
    for i, (col, lines) in enumerate(pads):
        cx = KX0 + (i % 8) * KP
        y = 300 + (i // 8) * (PADH + 14)
        pad(cx - PADW / 2, y, PADW, PADH, col, lines, i + 1)
    text(KX0 - PADW / 2, 300 + 2 * (PADH + 14) + 14, "PADS: the SWITCHES layer (tap PATCH for the PATCH layer).  "
         "Lit = on, dim = off.", 13, 400, DIM, maxw=8 * KP)

    # ---- faders
    FX0, FP = 1330, 110
    fnames = ["ATTACK", "DECAY", "SUSTAIN", "RELEASE"]
    for i in range(4):
        cx = FX0 + i * FP
        text(cx, 124, f"F{i + 1}", 14, 600, DIM, "middle")
        rect(cx - 3, 136, 6, 150, fill="#08090c", stroke=EDGE, sw=1)
        rect(cx - 26, 136 + 150 - 50 - i * 22, 52, 20, fill=CTRL, stroke=INK, sw=1.5, rx=3)
        text(cx, 310, fnames[i], 14, 700, INK, "middle", maxw=FP - 6)
    text(FX0 - 40, 336, "A fader takes over once it reaches the patch's value (▲ ▼ on screen).", 12, 500, DIM, maxw=4 * FP)
    text(FX0 - 40, 354, "FADER BANK: ENV (A D S R)  →  LEVEL  →  PAN  →  REV  →  DLY", 12, 500, DIM, maxw=4 * FP)

    # ---- the 12 buttons on the right
    BX0, BP, BW, BH = 1290, 78, 70, 54
    buttons = [
        ("ARP", "ARP", INK), ("NOTE REP.", "—", FAINT), ("SCALE", "SCALE", INK),
        ("CHORD", "—", FAINT), ("GLOBE", "GLOBAL", INK), ("BT", "WRITE", "#ff3b2f"),
        ("PATCH", "PATCH", "#b49cf5"), ("PARA", "—", FAINT), ("FX", "FX", INK),
        ("SEQ", "SEQ", INK), ("SEQ PLAY", "PLAY", INK), ("SEQ REC", "REC", INK),
    ]
    for i, (hw, fn, col) in enumerate(buttons):
        x = BX0 + (i % 6) * BP
        y = 380 + (i // 6) * (BH + 14)
        rect(x, y, BW, BH, fill=CTRL, stroke=EDGE, sw=1.5, rx=6)
        text(x + BW / 2, y + 20, hw, 11, 600, DIM, "middle", maxw=BW - 6, what="button")
        text(x + BW / 2, y + 41, fn, 12 if len(fn) > 6 else 14, 700, col, "middle", maxw=BW - 6, what="button")
    notes = ["ARP, SCALE, GLOBAL, FX, SEQ: open those pages",
             "PATCH: tap = PATCH layer · hold = MENU",
             "BT: tap = WRITE to the U group",
             "—  = ENV, LFO, EDIT pages: on the Jr-106 panel"]
    for i, s in enumerate(notes):
        text(BX0, 524 + i * 19, s, 12, 500, DIM, maxw=6 * BP)

    # ---- the keyboard
    KY, KH = 620, 76
    text(60, KY - 6, "37 KEYS  C3–C6: play the Jr-106 (6 voices, no velocity, as the Juno-106)", 13, 600, DIM)
    kx0, kw = 60, (W - 120) / 22
    for i in range(22):
        rect(kx0 + i * kw, KY + 6, kw - 3, KH, fill="#e9e9ea", rx=4)
    black = [0, 1, 3, 4, 5]                               # C# D# F# G# A# in an octave of 7 whites
    for o in range(3):
        for b in black:
            i = o * 7 + b
            rect(kx0 + (i + 1) * kw - kw * 0.3 - 1.5, KY + 6, kw * 0.6, KH * 0.6, fill="#1a1b1f", rx=3)

    # ---- below the panel: the PATCH and WRITE layers, and the colour key
    def grid(x0, y0, title, col, top, bottom, note):
        text(x0, y0, title, 18, 700, col)
        mw, mh, mp = 62, 40, 68
        for r, labels in enumerate([top, bottom]):
            for k, s in enumerate(labels):
                x = x0 + k * mp
                y = y0 + 16 + r * (mh + 8)
                c = col if s else FAINT
                rect(x, y, mw, mh, fill=c, rx=7, op=0.16)
                rect(x, y, mw, mh, stroke=c, sw=2, rx=7)
                if s:
                    text(x + mw / 2, y + 26, s, 15, 700, INK, "middle", maxw=mw - 6)
        for i, s in enumerate(note):
            text(x0, y0 + 16 + 2 * (mh + 8) + 18 + i * 18, s, 13, 400, DIM, maxw=8 * mp)

    LY = 750
    grid(40, LY, "PATCH layer  (tap PATCH)", "#b49cf5",
         [f"B{i}" for i in range(1, 9)], [f"N{i}" for i in range(1, 9)],
         ["Top row: the BANK (1–8).  Bottom row: the NUMBER (1–8): the patch loads.",
          "OCT− / OCT+: the GROUP.  A, B: Juno-106 · C, D: Juno-60 · U: yours.",
          "Tap PATCH again for the switches."])
    grid(620, LY, "WRITE  (tap BT)", "#ff3b2f",
         ["U1", "U2", "U3", "U4", "", "", "", ""], [f"N{i}" for i in range(1, 9)],
         ["Top row: the U bank (1–4).  Bottom row: the NUMBER: the sound is saved",
          "there, named after the patch it came from.  Tap PATCH (or BT) to cancel."])

    # colour key
    CX0 = 1200
    text(CX0, LY, "Colour key", 18, 700, INK)
    keys = [(DCO, "DCO  (pads)"), (VCF, "VCF  (pads)"), (VCA, "VCA  (pads)"), (CHO, "CHORUS  (pads)"),
            (LFO, "LFO  (pads)"), (SYS, "system  (pads)"), (P_VCF, "VCF knob page"), (P_DCO, "DCO knob page"),
            (P_FX, "FX knob page"), (P_AMB, "LFO knobs, VCF page")]
    for i, (c, s) in enumerate(keys):
        x = CX0 + (i // 5) * 280
        y = LY + 24 + (i % 5) * 28
        rect(x, y, 20, 20, fill=c, rx=4)
        text(x + 30, y + 15, s, 14, 500, INK, maxw=240)

    # ---- the footer: the screen in brief
    FY = 1010
    line(40, FY - 30, W - 40, FY - 30, EDGE, 1)
    text(40, FY, "The screen", 18, 700, INK)
    scr = ["Top: the logo, then the knob page (VCF / DCO / FX), PATCH, WRITE or ENV, the chorus mode and ARP.",
           "Red band: the patch name. An asterisk (*) means the sound was changed since it was loaded, like the Juno's MANUAL.",
           "Centre: the oscilloscope; a knob you move shows large (name, value 0.0–10.0, the page's bars); a fader, the envelope.",
           "Blue band: GROUP, the model (JUNO-106 / JUNO-60 / USER), BANK and the 7-segment bank-number display."]
    for i, s in enumerate(scr):
        text(40, FY + 28 + i * 24, s, 15, 400, INK, maxw=W - 80)
    text(40, H - 30, "Jr-106 · GPL-3.0-only · built on Felucca (Hügelton Instruments), its SMK-37 port (genkigenki) "
         "and Ultramaster KR-106.  Roland and Juno are trademarks of Roland Corporation; no affiliation.",
         12, 400, FAINT, maxw=W - 80)

    if problems:
        print("\n".join(problems), file=sys.stderr)
        sys.exit(1)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">\n'
           + "\n".join(out) + "\n</svg>\n")
    open(a.svg, "w").write(svg)
    if a.png:
        subprocess.run(["rsvg-convert", "-o", a.png, a.svg], check=True)


if __name__ == "__main__":
    main()
