// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Fabio Lopes Music (FLM Firmware Lab)
// A pretend SMK-37 Pro for the demonstration page and the tests (make_jr_site.py --demo): it speaks the update
// protocol over a pretend MIDI, so every situation of the installer can be seen with no keyboard. Nothing is written.
function demoMidi(kind, speed = 1) {
  const C = { cut: { cut: 1 }, none: { none: 1 }, elite: { model: "SMK-37 Elite" }, custom: { version: 900 }, half: { mode: "ours" },
    stockhalf: { mode: "theirs" }, windows: { names: ["MIDIIN2 (USB MIDI Device)", "MIDIOUT2 (USB MIDI Device)"], gear: 1 }, odd: { names: ["USB Audio", "USB Audio"], gear: 1 },
    renamed: { gear: 1, loader: ["MIDIIN3 (USB MIDI Device)", "MIDIOUT3 (USB MIDI Device)"] },
    jump: { jump: 1 }, jumptheirs: { jump: 1, theirs: 1 }, refuse: { refuse: 1 }, early: { early: 1 }, wrong: { after: 931 } }[kind] || {};
  const sim = { mode: C.mode || "app", got: new Map(), cut: false, gearHeard: 0 };
  const pack = pack7, inputs = new Map(), outputs = new Map(), key = { inp: null, out: null };
  const port = (id, name, o) => ({ id, name, state: "connected", open: async () => {}, onmidimessage: null, ...o });
  const emit = (b) => { const i = key.inp; setTimeout(() => i.state === "connected" && i.onmidimessage && i.onmidimessage({ data: b }), 0); };
  const plug = (id, names) => { key.inp = port("i" + id, names[0]); key.out = port("o" + id, names[1], { send }); inputs.set(key.inp.id, key.inp); outputs.set(key.out.id, key.out); };
  const unplug = () => { key.inp.state = key.out.state = "disconnected"; };
  const identity = () => {
    const m = C.model || "SMK-37 Pro";
    const t = sim.mode === "ours" ? `ota-${m}_900` : sim.mode === "theirs" ? `ota-${m}_016` : `${m}_${sim.mode === "new" ? C.after || 900 : String(C.version || 16).padStart(3, "0")}`;
    const d = new Array(34).fill(0); d[1] = 0x59; d[2] = 0x11;
    [...t].forEach((c, i) => { d[6 + i] = c.charCodeAt(0); });
    emit([0xF0, ...pack(d), 0xF7]);
  };
  const ask = (a, l) => {
    const b = [0, 0x59, 0x30, 8, 0, 0, 0, a & 255, (a >>> 8) & 255, (a >>> 16) & 255, (a >>> 24) & 255, l & 255, (l >> 8) & 255, 0];
    b.push(~b.slice(6).reduce((x, y) => x + y, 0) & 255);
    emit([0xF0, ...pack(b), 0xF7]);
  };
  let at = 0, end = 0, finish = 0, turn = 0;
  const next = () => { if (at < end) { ask(at, Math.min(512, end - at)); at += 512; } else ask(finish, 0); };
  const restart = (mode, names) => { unplug(); setTimeout(() => { sim.mode = mode; plug(++turn, names); }, 900 * speed); };
  const usual = C.names || ["SMK-37 Pro", "SMK-37 Pro"], loader = C.loader || C.names || ["Felucca Update", "Felucca Update"];
  function send(bytes, when) {
    const b = [...bytes];
    if (key.out.state !== "connected") throw new Error("InvalidStateError");
    if (when && when > performance.now()) sim.timed = (sim.timed || 0) + 1;
    if (b.length === 10 && b[7] === 0x40) return identity();
    if (b.length === 6) {
      if (sim.mode === "app" || sim.mode === "new") {
        if (C.refuse) return;
        if (C.jump) return restart(C.theirs ? "theirs" : "ours", loader);
        end = 74 * 512; finish = 0xE0000000;
      } else { end = sim.length; finish = 0xF0000000; sim.got = new Map(); }
      at = 0;
      return next();
    }
    const u = unpack7(b.slice(1, -1)), a = (u[7] | (u[8] << 8) | (u[9] << 16) | (u[10] << 24)) >>> 0;
    if (a === 0xE0000000) return restart("ours", loader);
    if (a === 0xF0000000) return restart("new", usual);
    if (C.early && a > 5000 && sim.mode === "app") return unplug();
    sim.got.set(a, u.slice(14, 14 + (u[11] | (u[12] << 8))));
    if (C.cut && !sim.cut && sim.mode === "ours" && a > 300000) { sim.cut = true; return restart("ours", loader); }
    next();
  }
  if (C.gear) {                                    // another instrument beside it: it must not be asked by name
    inputs.set("ig", port("ig", "System-8")); outputs.set("og", port("og", "System-8", { send: () => { sim.gearHeard++; } }));
  }
  if (!C.none) plug(0, usual);
  return { inputs, outputs, sim };
}
