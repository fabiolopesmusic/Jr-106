// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Leo Kuroshita (@kurogedelic), Hügelton Instruments
//
// Modified 2026 by Fabio Lopes Music (FLM Firmware Lab) for the Jr-106 installer: this file is Felucca's
// web/fm1ota.js (the wire format, the link, serving the device's requests, the two steps) with a new search for
// the keyboard (scan), its state before anything is written (connect), the rules for going on with an interrupted
// update, and replies that keep their pace in a background tab.
//
// The FM-1 / SMK-37 USB-MIDI update protocol over WebMIDI (after tools/fm1_install.py).
// Step 1: the running firmware (official
// or Felucca) reads parts of the package and stages the update loader. Step 2:
// the loader reads the whole image and writes it. Both steps are "the device
// asks, we answer": cmd 0x30 read requests on the logical image.

const HS_QUERY = [0xF0, 0x00, 0x32, 0x45, 0x00, 0x00, 0x00, 0x40, 0x7F, 0xF7];
const UPGRADE = [0xF0, 0x22, 0x24, 0x35, 0x7F, 0xF7];
const MAXDATA = 512;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IS_OTA = (id) => /^ota-/i.test(id.model);
// two models ("ota-" aside) are exactly the same: a package installs only on its own model (the SMK-37 Pro,
// SMK-37 Elite and MKE-P37 builds each on their own model, never an FM-1 and an SMK)
export const sameModel = (a, b) => a.replace(/^ota-/i, "") === b.replace(/^ota-/i, "");

// our own update loader ("ota-SMK-37 Pro_900"): the stock one (_016) and others lay the image out their own way, so
// an update they began is never finished with our package
const OUR_LOADER = (id) => IS_OTA(id) && id.version >= 900 && id.version <= 999;

// errors carry a code the page translates. Nothing written yet: notfound, early, notbegun, foreign (detail: the
// identity). While or after writing: noloader, lost, stopped, noreturn,
// mismatch (detail: the identity the device reports), badreq
function fail(code, msg, detail = "") { const e = new Error(msg); e.code = code; e.detail = detail; return e; }

export function pack7(data) {
  const out = []; let acc = 0, nb = 0;
  for (const b of data) {
    acc |= b << nb; nb += 8;
    while (nb >= 7) { out.push(acc & 0x7F); acc >>>= 7; nb -= 7; }
  }
  if (nb) out.push(acc & 0x7F);
  return out;
}

export function unpack7(s) {
  const out = []; let acc = 0, nb = 0;
  for (const b of s) {
    acc |= (b & 0x7F) << nb; nb += 7;
    while (nb >= 8) { out.push(acc & 0xFF); acc >>>= 8; nb -= 8; }
  }
  return out;
}

function response(addr, data, fl = 0) {
  const len = data.length;
  const body = [0x00, 0x59, 0x30, (len + 8) & 0xFF, ((len + 8) >> 8) & 0xFF, 0, fl,
    addr & 0xFF, (addr >>> 8) & 0xFF, (addr >>> 16) & 0xFF, (addr >>> 24) & 0xFF,
    len & 0xFF, (len >> 8) & 0xFF, 0, ...data];
  let s = 0;
  for (let i = 6; i < body.length; i++) s += body[i];
  body.push(~s & 0xFF);
  return [0xF0, ...pack7(body), 0xF7];
}

function parseRequest(pkt) {
  if (pkt[0] !== 0xF0 || pkt[pkt.length - 1] !== 0xF7) return null;
  const u = unpack7(pkt.slice(1, -1));
  if (u.length !== 15 || u[0] !== 0 || u[1] !== 0x59 || u[2] !== 0x30) return null;
  let s = 0;
  for (let i = 6; i < 14; i++) s += u[i];
  if ((~s & 0xFF) !== u[14]) return null;
  return { fl: u[6], addr: (u[7] | (u[8] << 8) | (u[9] << 16) | (u[10] << 24)) >>> 0, len: u[11] | (u[12] << 8) | (u[13] << 16) };
}

function parseIdentity(pkt) {
  const d = unpack7(pkt.slice(1, -1));
  if (d.length !== 34 || d[0] !== 0 || d[1] !== 0x59 || d[2] !== 0x11) return null;
  const txt = String.fromCharCode(...d.slice(6, 33)).replace(/\0+$/, "");
  const m = /^([^_]+)_(\d+)$/.exec(txt);
  return m ? { text: txt, model: m[1], version: parseInt(m[2], 10) } : null;
}

// one MIDI in/out pair with a SysEx queue
class Link {
  constructor(input, output) {
    this.input = input; this.output = output; this.q = []; this.waiter = null;
    input.onmidimessage = (ev) => {
      if (ev.data[0] !== 0xF0) return;
      this.q.push(Array.from(ev.data));
      if (this.waiter) { const w = this.waiter; this.waiter = null; w(); }
    };
  }
  get lost() { return this.input.state === "disconnected" || this.output.state === "disconnected"; }
  // false when the port is gone (unplugged): WebMIDI throws on a disconnected output
  send(bytes, at) {
    try { if (at) this.output.send(bytes, at); else this.output.send(bytes); return true; } catch (_) { return false; }
  }
  // an answer, a moment after the request. In a background tab the browser slows the page's timers (10 ms become a
  // second): there the MIDI system itself is given the time to send at
  async reply(bytes, ms) {
    if (typeof document !== "undefined" && document.hidden) return this.send(bytes, performance.now() + ms);
    await sleep(ms);
    return this.send(bytes);
  }
  drain() { this.q.length = 0; }
  async read(ms) {
    if (!this.q.length) {
      let tm;
      await Promise.race([new Promise((r) => { this.waiter = r; }), new Promise((r) => { tm = setTimeout(r, ms); })]);
      clearTimeout(tm);
      this.waiter = null;
    }
    return this.q.shift() || null;
  }
  close() { this.input.onmidimessage = null; }
}

async function handshake(link, tries = 3) {
  link.drain();
  for (let t = 0; t < tries; t++) {
    if (!link.send(HS_QUERY)) return null;
    const end = Date.now() + 1000;
    while (Date.now() < end) {
      const p = await link.read(end - Date.now());
      if (!p) break;
      const id = parseIdentity(p);
      if (id) return id;
    }
  }
  return null;
}

// the names the keyboard and its firmwares use; only these are asked at first, so other gear is sent nothing
const KNOWN = /smk|m-?vave|mke-p37|starry|fm-?1\b|felucca|jr-?106|sloop|vector|melodee|organ|rush|\bota\b|update|composite|sinco/i;
const live = (p) => p.state !== "disconnected";

export class Updater {
  constructor(access, log) {
    this.access = access;
    this.log = log || (() => {});
    this.begun = false;                            // an update this page began: its loader is ours to go on with
    this.others = new Set();                       // the outputs that were there beside the keyboard (remember)
  }

  ports() {
    const n = (m) => [...m.values()].filter(live).map((p) => p.name || "?");
    return { inputs: n(this.access.inputs), outputs: n(this.access.outputs) };
  }

  // Who is there: every input is listened to, and the question goes to one output at a time. The input the answer
  // comes in on is that output's other half, whatever the system calls the two (Windows may name them differently,
  // or just "USB MIDI Device"). want(output): the outputs to ask. All that answered: [{ input, output, id }]
  async scan(want, stop) {
    const inputs = [], heard = [], found = [];
    let wake = null;
    for (const input of [...this.access.inputs.values()].filter(live)) {
      try { await input.open(); } catch (_) { this.log(`in  "${input.name}": busy`); continue; }
      input.onmidimessage = (ev) => {
        const id = ev.data[0] === 0xF0 ? parseIdentity(Array.from(ev.data)) : null;
        if (id) { heard.push({ input, id }); if (wake) wake(); }
      };
      inputs.push(input);
    }
    try {
      const outputs = inputs.length ? [...this.access.outputs.values()].filter((o) => live(o) && want(o)) : [];
      const ready = [];
      for (const o of outputs) try { await o.open(); ready.push(o); } catch (_) { this.log(`out "${o.name}": busy`); }
      if (ready.length) await sleep(300);          // (CoreMIDI may drop a message sent just after opening)
      for (const output of ready) {
        for (let t = 0; t < 2 && !heard.length; t++) {
          try { output.send(HS_QUERY); } catch (_) { break; }
          await new Promise((r) => { wake = r; if (heard.length) r(); else setTimeout(r, 800); });
          wake = null;
        }
        const h = heard.shift();
        heard.length = 0;
        this.log(`out "${output.name}": ${h ? `${h.id.text} on "${h.input.name}"` : "no answer"}`);
        if (h) { found.push({ ...h, output }); if (stop && stop(h.id)) break; }
      }
    } finally { for (const i of inputs) i.onmidimessage = null; }
    return found;
  }

  // a device found, asked once more on its own pair (a late answer to an earlier question is not taken for it)
  async open(f) {
    const link = new Link(f.input, f.output), id = await handshake(link);
    if (id && id.text === f.id.text) return { link, id, name: f.output.name };
    link.close();
    return null;
  }

  async find(filter, want = (o) => KNOWN.test(o.name || "") || o.name === this.name) {
    for (const f of await this.scan(want, filter)) if (filter(f.id)) { const dev = await this.open(f); if (dev) return dev; }
    return null;
  }

  // What is connected, with nothing written: { state, id, ports }. ready: the package's model; resume: it waits in our
  // loader; foreign: it waits in another firmware's loader; model: another model; none. all: ask every MIDI port
  async connect(product, all = false) {
    const model = product.split("_")[0], right = (id) => sameModel(id.model, model);
    let seen = await this.scan((o) => KNOWN.test(o.name || ""), right);
    if (all && !seen.some((f) => right(f.id))) seen = seen.concat(await this.scan((o) => !KNOWN.test(o.name || ""), right));
    const f = seen.find((x) => right(x.id)) || seen[0];
    if (!f) return { state: "none", ports: this.ports() };
    this.name = f.output.name;
    const state = !right(f.id) ? "model" : !IS_OTA(f.id) ? "ready" : OUR_LOADER(f.id) || this.begun ? "resume" : "foreign";
    return { state, id: f.id, ports: this.ports() };
  }

  // the keyboard is about to restart under another name: what else is connected now is not it
  remember(dev) {
    this.others = new Set([...this.access.outputs.values()].filter((o) => live(o) && o !== dev.link.output).map((o) => o.id));
  }

  // the keyboard back from a restart: a known name or any port that is new since remember(); after a while every port.
  // (At least 4 looks, however long they take: a hidden tab's timers can be a minute apart)
  async waitFor(filter, ms) {
    const t0 = Date.now();
    for (let n = 0; n < 4 || Date.now() - t0 < ms; n++) {
      const late = Date.now() - t0 > ms / 2;
      const dev = await this.find(filter, (o) => late || KNOWN.test(o.name || "") || !this.others.has(o.id));
      if (dev) return dev;
      await sleep(1000);
    }
    return null;
  }

  // serve read requests until the device asks for one of the finish addresses; stops early
  // when the port disappears (lost: true) instead of waiting out idleMs
  async serve(link, image, finishAddr, idleMs, onProgress) {
    let served = 0, last = Date.now();
    for (;;) {
      const pkt = await link.read(1000);
      if (!pkt) {
        if (link.lost) return { served, finished: false, lost: true };
        if (Date.now() - last > idleMs) return { served, finished: false };
        continue;
      }
      const r = parseRequest(pkt);
      if (!r) continue;
      last = Date.now();
      if (r.addr === 0xE0000000 || r.addr === 0xF0000000) {
        link.send(response(r.addr, [...new TextEncoder().encode("success"), 0]));
        if (r.addr === finishAddr) return { served, finished: true };
        continue;
      }
      if (r.len > MAXDATA || r.addr + r.len > image.length) throw fail("badreq", `bad request ${r.addr.toString(16)}+${r.len}`);
      if (!await link.reply(response(r.addr, Array.from(image.subarray(r.addr, r.addr + r.len)), r.fl), 10)) {
        return { served, finished: false, lost: true };
      }
      served++;
      if (onProgress) onProgress(served, r.addr);
    }
  }

  // full install: running firmware -> loader -> new firmware
  async install(image, product, onStep) {
    const step = onStep || (() => {}), [model] = product.split("_");
    const dev = await this.find((id) => !IS_OTA(id) && sameModel(id.model, model));
    if (!dev) throw fail("notfound", "the keyboard is no longer there: nothing was written");
    step("start", dev.id.text);
    this.remember(dev);
    dev.link.send(UPGRADE);
    await sleep(2000);
    const s1 = await this.serve(dev.link, image, 0xE0000000, 8000, (n) => step("verify", n));
    dev.link.close();
    // (some firmwares restart into their loader at once, with no request: then only a loader of ours goes on)
    const jumped = !s1.finished && s1.lost && s1.served === 0;
    if (!s1.finished && !jumped) throw fail(s1.lost ? "early" : "notbegun", `the device ${s1.lost ? "was disconnected" : "stopped"} after ${s1.served} requests: nothing was written`);
    step("loader");
    await sleep(3000);
    const ota = await this.waitFor((id) => IS_OTA(id) && sameModel(id.model, model), 60000);
    if (!ota) throw jumped ? fail("early", "the device was disconnected: nothing was written") : fail("noloader", "the update loader did not appear");
    if (jumped && !OUR_LOADER(ota.id)) { ota.link.close(); throw fail("foreign", `in the update mode of another firmware (${ota.id.text})`, ota.id.text); }
    this.begun = true;
    return this.finish(ota, image, product, step);
  }

  // the keyboard already waits in our loader (connect: resume): the whole image is written again
  async resume(image, product, onStep) {
    const [model] = product.split("_");
    const ota = await this.find((id) => IS_OTA(id) && sameModel(id.model, model));
    if (!ota) throw fail("lost", "the keyboard in update mode is not there");
    if (!OUR_LOADER(ota.id) && !this.begun) { ota.link.close(); throw fail("foreign", `in the update mode of another firmware (${ota.id.text})`, ota.id.text); }
    if (!this.others.size) this.remember(ota);
    return this.finish(ota, image, product, onStep || (() => {}));
  }

  async finish(ota, image, product, step) {
    const [model] = product.split("_");
    step("write", 0);
    const s2 = await this.write(ota, image, step);
    if (!s2.finished) throw fail(s2.lost ? "lost" : "stopped", `the loader ${s2.lost ? "was disconnected" : "stopped"} after ${s2.served} requests`);
    step("reboot");
    await sleep(3000);
    const back = await this.waitFor((id) => !IS_OTA(id) && sameModel(id.model, model), 60000);
    if (!back) throw fail("noreturn", "written, but the device did not come back");
    back.link.close();
    if (back.id.text !== product) throw fail("mismatch", `written, but the device reports ${back.id.text}`, back.id.text);
    this.begun = false;
    step("done", back.id.text);
    return back.id.text;
  }

  // step 2 with the loader found by find()/waitFor()
  async write(ota, image, step) {
    ota.link.send(UPGRADE);
    await sleep(2000);
    const s2 = await this.serve(ota.link, image, 0xF0000000, 180000, (n) => step("write", n));
    ota.link.close();
    return s2;
  }
}
