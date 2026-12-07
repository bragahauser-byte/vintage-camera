// Vintage Camera — prévia. Collection, gallery and comparison; the live
// engine demo (demo.js) loads only if its section is on the page.
const $ = (s) => document.querySelector(s)
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "on") for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f)
    else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? "" : v)
  }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined))
  return e
}

const SCENE_LABEL = {
  "01-dia-cidade": "Sol forte",
  "02-sombra-jardim": "Sombra",
  "03-ceu-agua": "Céu e água",
  "04-interior": "Interior",
  "05-pouca-luz": "Pouca luz",
  "06-flash": "Pouca luz + flash",
  "07-carta": "Carta de teste",
}
const FLASH = { "bulb-external": "lâmpada externa", flashcube: "flashcube", "built-in": "embutido", "hotshoe-external": "sapata externa", none: "sem flash" }
const img = (scene, cam, thumb) => `samples/${scene}/${cam}${thumb ? "-t" : ""}.jpg`
const shutter = (s) => (s >= 1 ? `${s} s` : `1/${Math.round(1 / s)} s`)
const signed = (v) => (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toFixed(1)

const [cameras, log] = await Promise.all([
  fetch("cameras.json").then((r) => r.json()),
  fetch("samples/render-log.json").then((r) => r.json()),
])
const byId = Object.fromEntries(cameras.map((c) => [c.id, c]))
const state = { scene: "01-dia-cidade", cam: cameras[6].id, sheet: null }

// ── hero strip ──────────────────────────────────────────────────────────────
$("#heroStrip").append(...cameras.map((c) => el("img", { src: img("02-sombra-jardim", c.id, true), alt: "", loading: "lazy" })))

// ── collection ──────────────────────────────────────────────────────────────
function format(c) {
  if (c.video) return "vídeo 4:3"
  if (c.frame === "sx70") return "instantânea quadrada"
  return c.aspect === 1 ? "quadrado" : c.aspect === 1.5 ? "3:2" : "4:3"
}
function chipsOf(c) {
  const iso = c.filmIso ? `ISO ${c.filmIso}` : c.isoRange ? `ISO ${c.isoRange[0]}–${c.isoRange[1]}` : null
  const expo = c.exposure === "fixed" ? "exposição fixa" : c.digital ? "programa com ISO automático" : "exposição automática"
  return [c.decade, format(c), iso, expo, FLASH[c.flash] ?? c.flash].filter(Boolean)
}
function showSheet(id) {
  state.sheet = id
  const c = byId[id]
  for (const b of document.querySelectorAll(".cam")) b.setAttribute("aria-selected", b.dataset.id === id)
  const sheet = $("#sheet")
  sheet.replaceChildren(
    el("header", {},
      el("div", {}, el("h3", {}, c.name), el("div", { class: "sub" }, c.technology)),
      el("div", {}, el("a", { href: "#galeria", on: { click: () => selectCam(id) } }, "Ver na galeria →"), " · ", el("a", { href: c.sheet }, "Ficha com fontes"))),
    el("div", { class: "chips" }, chipsOf(c).map((t) => el("span", { class: "chip" }, t))),
    el("table", { class: "spec" }, el("tbody", {}, c.spec.map((s) =>
      el("tr", {}, el("td", {}, s.item), el("td", {}, s.value), el("td", { class: `conf ${s.confidence}` }, s.confidence))))),
  )
}
$("#cams").append(...cameras.map((c) =>
  el("button", { class: "cam", role: "listitem", "data-id": c.id, "aria-selected": "false", on: { click: () => showSheet(c.id) } },
    el("img", { src: img("01-dia-cidade", c.id, true), alt: `Cena de teste processada como ${c.name}`, loading: "lazy" }),
    el("div", { class: "meta" }, el("div", { class: "n" }, c.name), el("div", { class: "d" }, `${c.decade} · ${c.technology}`)))))

// ── gallery ─────────────────────────────────────────────────────────────────
const sceneOf = (id) => log.scenes.find((s) => s.id === id)
function renderPills() {
  $("#scenes").replaceChildren(...log.scenes.map((s) =>
    el("button", { class: "pill", role: "tab", "aria-selected": String(s.id === state.scene), title: s.label, on: { click: () => { state.scene = s.id; renderGallery() } } }, SCENE_LABEL[s.id] ?? s.id)))
  $("#camPills").replaceChildren(...cameras.map((c) =>
    el("button", { class: "pill", role: "tab", "aria-selected": String(c.id === state.cam), on: { click: () => selectCam(c.id) } }, c.name.replace(/ \/.*$/, ""))))
}
function selectCam(id) {
  state.cam = id
  renderGallery()
}
function renderGallery() {
  renderPills()
  const s = sceneOf(state.scene)
  const r = s.renders.find((x) => x.camera === state.cam)
  const c = byId[state.cam]
  $("#imgAfter").src = img(s.id, c.id)
  $("#imgAfter").alt = `${s.label}, processada como ${c.name}`
  $("#imgBefore").src = img(s.id, "00-original")
  $("#imgBefore").alt = `${s.label}, original`
  $("#tagCam").textContent = c.name.replace(/ \/.*$/, "")
  $("#expo").textContent =
    `${s.label} · ISO ${r.iso} · ${shutter(r.shutterS)} · f/${r.fNumber} · erro de exposição ${signed(r.errorStops)} EV · visível na cópia ${signed(r.visibleStops)} EV${r.shakePx >= 1 ? ` · tremido de mão ${Math.round(r.shakePx)} px` : ""} · ${r.note}`
  $("#grid").replaceChildren(...[{ id: "00-original", name: "Original" }, ...cameras].map((k) =>
    el("button", { "aria-selected": String(k.id === state.cam), on: { click: () => k.id !== "00-original" && selectCam(k.id) } },
      el("img", { src: img(s.id, k.id, true), alt: "", loading: "lazy" }), el("span", {}, k.name))))
}
// Before/after: the original is cropped from the centre to the camera's
// format, like the engine does, and placed over the picture area (inside the
// white border on the SX-70). The slider uncovers it from the left.
const split = $("#split")
const SX70 = { l: 4.5 / 88, r: 4.5 / 88, t: 5.8 / 107, b: 22.2 / 107 }
function layout() {
  const a = $("#imgAfter")
  if (!a.naturalWidth) return
  const inset = byId[state.cam].frame === "sx70" ? SX70 : { l: 0, r: 0, t: 0, b: 0 }
  const box = { x: a.offsetLeft + a.clientWidth * inset.l, y: a.offsetTop + a.clientHeight * inset.t, w: a.clientWidth * (1 - inset.l - inset.r), h: a.clientHeight * (1 - inset.t - inset.b) }
  const w = $("#beforeWrap")
  const shown = box.w * (split.value / 100)
  Object.assign(w.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px`, clipPath: `inset(0 ${box.w - shown}px 0 0)` })
  $("#compare").style.setProperty("--split-px", `${box.x + shown}px`)
}
split.addEventListener("input", layout)
$("#imgAfter").addEventListener("load", layout)
addEventListener("resize", layout)
renderGallery()

if ($("#demo")) import("./demo.js").then((m) => m.start(cameras))
