// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Fabio Lopes Music (FLM Firmware Lab)
// The Jr-106 page: the language, the video, and the installer's screen (the work itself: jr_install.js).
const $ = (id) => document.getElementById(id), all = (q, e = document) => [...e.querySelectorAll(q)];
const root = document.documentElement, two = (t) => t.split("||")[root.dataset.lang === "en" ? 1 : 0];

// ---- language
function language(l) {
  root.dataset.lang = l;
  root.lang = l === "pt" ? "pt-BR" : "en";
  document.title = two("Jr-106 para SMK-37 Pro||Jr-106 for SMK-37 Pro");
  for (const a of ["alt", "aria-label"]) for (const e of all(`[data-${a}]`)) e.setAttribute(a, two(e.getAttribute(`data-${a}`)));
  for (const b of all("[data-set]")) b.setAttribute("aria-pressed", String(b.dataset.set === l));
  lcd(); details();
}
for (const b of all("[data-set]")) b.addEventListener("click", () => {
  try { localStorage.setItem("jr106-lang", b.dataset.set); } catch (_) {}
  language(b.dataset.set);
});

// ---- the video plays in the page when the site is on the web; from a file YouTube refuses, and the link opens it
$("video").addEventListener("click", (ev) => {
  if (DEMO || !/^https?:$/.test(location.protocol) || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  ev.preventDefault();
  const f = document.createElement("iframe");
  f.src = "https://www.youtube-nocookie.com/embed/TEp3RgEdXy4?autoplay=1";
  f.title = "Jr-106 v0.7";
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.allowFullscreen = true;
  f.referrerPolicy = "strict-origin-when-cross-origin";
  const box = document.createElement("div");
  box.className = "video";
  box.append(f);
  $("video").replaceWith(box);
  f.focus();
});

// ---- the installer
const SCREEN = {                                   // the little screen: red or blue band, the line below, the display
  idle: ["Conecte||Connect", "Aguardando||Waiting", "--"], search: ["Procurando||Searching", "Aguarde||Please wait", "--"],
  ready: ["Encontrado||Found", "Conectado||Connected", "OK", 1], write: ["Gravando||Writing", "Porcentagem||Percent", null],
  done: ["Instalado||Installed", "Pronto||Ready", "100", 1], resume: ["Parou||Stopped", "Reconecte o USB||Replug USB", null],
  none: ["Sem teclado||No keyboard", "Verifique o cabo||Check the cable", "--"], model: ["Incompatível||Not supported", "Só para o||Only for", "--"],
  foreign: ["Outro firmware||Other firmware", "Só para o||Only for", "--"], error: ["Parou||Stopped", "Conecte de novo||Connect again", "--"],
};
const PHASES = ["verify", "loader", "write", "reboot", "done"];
const PHASE_LCD = { verify: "Verificando||Checking", loader: "Preparando||Preparing", write: "Gravando||Writing", reboot: "Reiniciando||Restarting" };
let state = "idle", phase = "", pct = 0, found = null, image = null, updater = null, busy = false, lines = [], t0 = Date.now();
const log = (s) => lines.push(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}  ${s}`);

function lcd() {
  const [a, b, n, good] = SCREEN[state];
  $("l1").textContent = two(state === "write" && PHASE_LCD[phase] || a);
  $("l1").style.background = good ? "var(--blue)" : "var(--red)";
  $("l2").textContent = two(b);
  $("l3").textContent = n || String(Math.floor(pct)).padStart(2, "0");
  $("cut").setAttribute("width", state === "done" ? 300 : n ? 0 : pct * 3);
}
function details() {
  if (!found) return;
  const id = found.id, v = id && id.version;
  if (id) {
    $("fw").textContent = v < 100 ? two("Original||Stock") + ` V${String(v).padStart(3, "0")}` : two("Personalizado||Custom") + ` (${v})`;
    for (const e of all(".id")) e.textContent = id.text;
  }
  const p = [...new Set([...found.ports.inputs, ...found.ports.outputs])];
  $("plist").textContent = two("Portas MIDI vistas: ||MIDI ports seen: ") + (p.join(", ") || two("nenhuma||none"));
}
function show(s, code = "") {
  const moved = s !== state;
  state = s;
  for (const e of all(".st")) {
    e.hidden = e.dataset.s !== s;
    if (!e.hidden && code) for (const p of all("[data-e]", e)) p.hidden = p.dataset.e !== code;
  }
  $("rep").hidden = true;
  for (const e of all(".copied")) e.textContent = "";
  lcd(); details();
  if (moved && s !== "idle") {
    const h = document.querySelector(`.st[data-s="${s}"] h3`);
    $("say").textContent = [...h.children].find((e) => getComputedStyle(e).display !== "none").textContent;
    h.focus({ preventScroll: true });
  }
}
function step(k, n) {
  const at = PHASES.indexOf(k);
  if (at >= 0 && k !== phase) { phase = k; log(`step ${k}`); all(".ph5 li").forEach((li, i) => { li.className = i < at ? "on" : i === at ? "on now" : ""; }); }
  const blocks = Math.ceil(image.length / 512);
  if (k === "verify") pct = Math.min(5, n / 20);
  if (k === "loader") pct = 5;
  if (k === "write") pct = 5 + 93 * Math.min(1, n / blocks);
  if (k === "reboot") pct = 99;
  if (at >= 0) lcd();
}
const ready = () => { const ok = $("c1").checked && $("c2").checked; all('[data-do="install"]')[0].disabled = !ok; $("need").hidden = ok; };

async function connect() {
  const wide = state === "none" && $("all").checked;
  lines = []; t0 = Date.now();
  log(`Jr-106 v${META.version}${DEMO ? " DEMO" : ""}, ${navigator.userAgent}`);
  if (!image) return show("error", "badpkg");
  if (!MIDI) return show("error", "nomidi");
  show("search");
  let access;
  try { access = await MIDI(); } catch (e) { log(String(e)); return show("error", "denied"); }
  if (!updater || updater.access !== access) {
    const begun = updater && updater.begun;        // (an update this page began stays ours to finish)
    updater = new Updater(access, (s) => log(s));
    updater.begun = !!begun;
  }
  found = await updater.connect(META.product, wide);
  log(`${found.state} ${found.id ? found.id.text : ""}; in: ${found.ports.inputs.join(", ")}; out: ${found.ports.outputs.join(", ")}`);
  if (found.state === "resume") pct = 0;
  show(found.state, found.state === "resume" ? "wait" : "");
}

async function write(resume) {
  let awake = null;
  phase = ""; pct = 0;
  show("write");
  step("verify", 0);
  try { awake = await navigator.wakeLock.request("screen"); } catch (_) {}
  try {
    if (resume) await updater.resume(image, META.product, step);
    else await updater.install(image, META.product, step);
    pct = 100;
    show("done");
  } catch (e) {
    log(`${e.code || "error"}: ${e.message}`);
    if (["lost", "stopped", "noloader"].includes(e.code)) show("resume", e.code);
    else if (e.code === "foreign") { found = { ...found, id: { text: e.detail, version: 0 } }; show("foreign"); }
    else show("error", document.querySelector(`.st[data-s="error"] [data-e="${e.code}"]`) ? e.code : "error");
  } finally { if (awake) awake.release().catch(() => {}); }
}

async function report(button) {
  const text = lines.join("\n"), said = button.parentNode.querySelector(".copied");
  $("rep").value = text;
  $("rep").hidden = false;
  try { await navigator.clipboard.writeText(text); said.textContent = two("Copiado.||Copied."); }
  catch (_) { $("rep").select(); said.textContent = two("Copie o texto abaixo.||Copy the text below."); }
}

document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-do]");
  if (!b || busy) return;
  if (b.dataset.do === "report") return report(b);
  busy = true;
  try { await (b.dataset.do === "connect" ? connect() : write(b.dataset.do === "resume")); }
  catch (e) { log(String(e && e.stack || e)); show("error", "error"); }
  finally { busy = false; }
});
for (const c of ["c1", "c2"]) $(c).addEventListener("change", ready);
addEventListener("beforeunload", (e) => { if (state === "write") { e.preventDefault(); e.returnValue = ""; } });

language(root.dataset.lang);
show("idle");
ready();
try {
  const raw = Uint8Array.from(atob(META.data), (c) => c.charCodeAt(0));
  if (await sha256hex(raw) === META.sha256 && productOf(raw) === META.product) image = logicalImage(raw);
} catch (e) { log(String(e)); }
if (!image) show("error", "badpkg");
else if (!MIDI) show("error", "nomidi");
