#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
# Copyright (C) 2026 Fabio Lopes Music (FLM Firmware Lab)
"""Make the Jr-106 page: one self-contained file, with the firmware inside.

    python3 web/make_jr_site.py jr106-smk37-pro-v0.7.fwsc 0.7 docs/index.html
    python3 web/make_jr_site.py --demo jr106-smk37-pro-v0.7.fwsc 0.7 demo.html

Run it again with each new release. The release vX.Y on GitHub must hold the package as
jr106-smk37-pro-vX.Y.fwsc: the page links to it. --demo: a pretend keyboard, nothing can be written.
The texts are in web/jr106/page.html, as [[português||english]]."""
import base64, hashlib, json, re, sys
from pathlib import Path

WEB = Path(__file__).resolve().parent
SRC = WEB / "jr106"
NAMES = r"(M-VAVE|M-Flasher|M-UPGRADE|SMK-37(?: Pro)?|Juno-\d+|System-8|Jupiter-X|KR-106|GPL-3\.0|Jr-106)"
DEMO = """<p class="demo">[[Demonstração com um teclado simulado: nada é gravado.||Demonstration with a pretend keyboard: nothing is written.]]
<label>[[Situação:||Situation:]]<select id="kind">%s</select></label></p>"""
KINDS = [("ok", "Tudo certo / All good"), ("cut", "Cabo cai na gravação / Cable drops"), ("none", "Sem teclado / No keyboard"),
         ("elite", "Outro modelo / Other model"), ("half", "Gravação interrompida / Left halfway"),
         ("stockhalf", "Atualização de outro firmware / Other firmware's update"), ("custom", "Já tem firmware personalizado / Already custom"),
         ("refuse", "Teclado não aceita / Keyboard refuses")]


def b64(p):
    return base64.b64encode(Path(p).read_bytes()).decode()


def module(p):
    return re.sub(r"^export\s+", "", p.read_text(encoding="utf-8"), flags=re.M)


def unbroken(html):
    """names with a hyphen stay on one line (texts only: not tags, styles or scripts)"""
    parts = re.split(r"(<style>.*?</style>|<script.*?</script>|<[^>]*>)", html, flags=re.S)
    return "".join(p if p.startswith("<") else re.sub(NAMES, r'<span class="nb">\1</span>', p) for p in parts)


def main(args):
    demo = "--demo" in args
    args = [a for a in args if a != "--demo"]
    if len(args) != 3:
        raise SystemExit(__doc__)
    pkg, version, out = args
    raw = Path(pkg).read_bytes()
    product = "".join(chr((m - i - 1) & 255) for i in range(20) if (m := raw[i * 0x30 + 0x2F]) != 0x7D)
    if not re.fullmatch(r"SMK-37 Pro_9\d\d", product) or b"FELUCCA-LOADER-1" not in raw:
        raise SystemExit(f"{pkg}: not a Jr-106 package for the SMK-37 Pro (identity {product!r})")
    if not re.fullmatch(r"\d+(\.\d+)+", version):
        raise SystemExit(f"{version!r}: the version as 0.7")
    meta = {"version": version, "product": product, "sha256": hashlib.sha256(raw).hexdigest(), "data": b64(pkg)}
    html = (SRC / "page.html").read_text(encoding="utf-8")
    html = html.replace("{{demo}}", DEMO % "".join(f'<option value="{k}">{t}</option>' for k, t in KINDS) if demo else "")
    html = html.replace("{{version}}", version).replace("{{package}}", f"jr106-smk37-pro-v{version}.fwsc")
    body = html.index("<body>")
    html = html[:body] + unbroken(html[body:])
    html = re.sub(r"\[\[(.*?)\|\|(.*?)\]\]", r'<t-pt lang="pt-BR">\1</t-pt><t-en lang="en">\2</t-en>', html, flags=re.S)
    html = re.sub(r"\{\{file:([\w.-]+)\|([\w/]+)\}\}", lambda m: f"data:{m[2]};base64,{b64(SRC / m[1])}", html)
    midi = ('let demo = null;\nconst MIDI = async () => demo.midi;\n'
            'const choose = () => { const m = demoMidi(document.getElementById("kind").value); demo = { midi: m }; m.sim.length = image ? image.length : 0; updater = null; show("idle"); window.jrSim = m.sim; };\n'
            if demo else 'const MIDI = navigator.requestMIDIAccess ? () => navigator.requestMIDIAccess({ sysex: true }) : null;\n')
    code = "\n".join([module(WEB / "fm1pkg.js"), module(SRC / "jr_install.js"), module(SRC / "demo.js") if demo else "",
                      f"const META = {json.dumps(meta)};\nconst DEMO = {'true' if demo else 'false'};", midi, module(SRC / "page.js"),
                      'document.getElementById("kind").addEventListener("change", () => { if (!busy) choose(); });\nchoose();' if demo else ""])
    html = html.replace("{{script}}", f'<script type="module">\n{code}</script>')
    if left := re.search(r"\{\{[^}\n]{1,40}\}\}|\[\[[^\]\n]*\|\|", html):
        raise SystemExit(f"left in the page: {left[0]}")
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(html, encoding="utf-8")
    print(f"{out}: Jr-106 v{version}, {product}, {len(html) // 1024} KB{', demonstration' if demo else ''}")


if __name__ == "__main__":
    main(sys.argv[1:])
