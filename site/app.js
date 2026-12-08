// Vintage Camera — site. A column of the ten cameras; choosing one fills the
// panels: the scene under a split with the original, the other scenes, the
// technical sheet. The index shows every camera in every scene. The camera
// itself (live preview, capture, Video8, import, gallery) is in camera/.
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

const SCENE = {
  "01-dia-cidade": "Sol forte",
  "02-sombra-jardim": "Sombra",
  "03-ceu-agua": "Céu e água",
  "04-interior": "Interior",
  "05-pouca-luz": "Pouca luz",
  "06-flash": "Com flash",
  "07-carta": "Carta",
}
const SHORT = {
  "brownie-hawkeye-flash": "Brownie",
  "instamatic-104": "Instamatic",
  "polaroid-sx70": "SX-70",
  "lomo-lc-a": "LC-A",
  "sony-ccd-tr55": "Handycam",
  "kodak-funsaver": "FunSaver",
  "contax-t2": "T2",
  "olympus-mju-ii": "μ-II",
  "canon-sd1000": "SD1000",
  "fujifilm-f30": "F30",
}
const FLASH = { "bulb-external": "flash de lâmpada externo", flashcube: "flashcube", "built-in": "flash embutido", "hotshoe-external": "flash na sapata", none: "sem flash" }
const DECADE = { "1950s": "anos 1950", "1960s": "anos 1960", "1970s": "anos 1970", "1980s": "anos 1980", "late 1980s": "fim dos anos 1980", "1990s": "anos 1990", "2000s": "anos 2000" }
const img = (scene, cam, thumb) => `samples/${scene}/${cam}${thumb ? "-t" : ""}.jpg`
const shutter = (s) => (s >= 1 ? `${s} s` : `1/${Math.round(1 / s)} s`)
// (a hyphen that never breaks: "SX-70" stays on one line)
const nameOf = (c) => c.name.replace(/ \/.*$/, "").replace(/ \(original\)$/, "").replace(/-/g, "‑")

const [cameras, log] = await Promise.all([
  fetch("cameras.json").then((r) => r.json()),
  fetch("samples/render-log.json").then((r) => r.json()),
])
const byId = Object.fromEntries(cameras.map((c) => [c.id, c]))
const fromHash = () => {
  const [cam, scene] = location.hash.slice(1).split("/")
  return byId[cam] ? { cam, scene: SCENE[scene] ? scene : null } : null
}
const state = { cam: "kodak-funsaver", scene: "02-sombra-jardim", ...(fromHash() ?? {}) }
state.scene ??= "02-sombra-jardim"

// ── clock: the light changes with the hour ──────────────────────────────────
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
const CITY = { Sao_Paulo: "São Paulo", Bogota: "Bogotá", Mexico_City: "Cidade do México", New_York: "Nova York", Lisbon: "Lisboa", London: "Londres" }
const place = tz.split("/").pop()
const city = CITY[place] ?? place.replace(/_/g, " ")
const day = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" })
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
const tick = () => {
  const now = new Date()
  const d = day.format(now)
  $("#clock").replaceChildren(d[0].toUpperCase() + d.slice(1), el("br"), `${city}, ${time.format(now)}`)
}
tick()
setInterval(tick, 1000)

// ── the column of cameras ───────────────────────────────────────────────────
const format = (c) => (c.video ? "vídeo 4:3" : c.frame === "sx70" ? "instantânea" : c.aspect === 1 ? "quadrado" : c.aspect === 1.5 ? "3:2" : "4:3")
$("#cards").append(...cameras.map((c, i) =>
  el("button", { class: "card", "data-id": c.id, on: { click: () => choose(c.id, null, true) } },
    el("img", { src: img("02-sombra-jardim", c.id, true), alt: "", loading: i < 5 ? "eager" : "lazy" }),
    el("span", { class: "t" }, nameOf(c)),
    el("span", { class: "d" }, `${DECADE[c.decade] ?? c.decade} · ${c.technology}`))))

// ── panels ─────────────────────────────────────────────────────────────────
const sceneLog = (scene) => log.scenes.find((s) => s.id === scene)
const renderOf = (scene, cam) => sceneLog(scene).renders.find((r) => r.camera === cam)
const settings = (r) => `ISO ${r.iso} · ${shutter(r.shutterS)} · f/${r.fNumber}`

function choose(cam, scene, scroll) {
  state.cam = cam
  if (scene) state.scene = scene
  history.replaceState(null, "", `#${cam}/${state.scene}`)
  render()
  if (scroll) scrollTo({ top: innerWidth < 1000 ? $(".hero").offsetTop - 8 : 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
}

function render() {
  const c = byId[state.cam]
  for (const b of document.querySelectorAll(".card[data-id]")) b.setAttribute("aria-current", String(b.dataset.id === c.id))
  // hero
  const s = sceneLog(state.scene)
  const r = renderOf(s.id, c.id)
  $("#imgAfter").src = img(s.id, c.id)
  $("#imgAfter").alt = `${s.label}, como ${c.name}`
  $("#imgBefore").src = img(s.id, "00-original")
  $("#imgBefore").alt = `${s.label}, original`
  $("#heroName").textContent = `${nameOf(c)} — ${SCENE[s.id]}`
  $("#heroSub").textContent = `${settings(r)} · ${r.note}`
  $("#scenes").replaceChildren(...log.scenes.map((x) =>
    el("button", { "aria-current": String(x.id === s.id), title: x.label, on: { click: () => choose(c.id, x.id) } }, SCENE[x.id])))
  // the other scenes, two by two
  $("#scenesOf").replaceChildren(...log.scenes.filter((x) => x.id !== s.id).map((x) => {
    const rx = renderOf(x.id, c.id)
    return el("figure", { class: "panel shot", on: { click: () => choose(c.id, x.id, true) } },
      el("div", { class: "frame" }, el("img", { src: img(x.id, c.id), alt: `${x.label}, como ${c.name}`, loading: "lazy" })),
      el("figcaption", {}, el("span", {}, SCENE[x.id]), el("span", { class: "dim" }, settings(rx))))
  }))
  // technical sheet
  const iso = c.filmIso ? `ISO ${c.filmIso}` : c.isoRange ? `ISO ${c.isoRange[0]}–${c.isoRange[1]}` : null
  const expo = c.exposure === "fixed" ? "exposição fixa" : c.digital ? "programa com ISO automático" : "exposição automática"
  $("#sheet").replaceChildren(
    el("div", {},
      el("h2", {}, nameOf(c)),
      el("p", { class: "sub dim" }, `${DECADE[c.decade] ?? c.decade} · ${c.technology}`),
      el("div", { class: "facts" }, [format(c), iso, expo, FLASH[c.flash] ?? c.flash].filter(Boolean).map((t) => el("p", {}, t))),
      el("a", { class: "link pill", href: c.sheet }, "Ficha com fontes ↗")),
    el("table", { class: "spec" }, el("tbody", {}, c.spec.map((x) =>
      el("tr", {}, el("td", {}, x.item), el("td", {}, x.value), el("td", { class: "conf", title: "confiança da fonte" }, x.confidence))))))
  requestAnimationFrame(layout)
}

// index: every camera in every scene, small, in a strict grid
$("#indexGrid").append(
  el("span"),
  ...cameras.map((c) => el("span", { class: "col", title: c.name }, SHORT[c.id])),
  ...log.scenes.flatMap((s) => [
    el("span", { class: "row" }, SCENE[s.id]),
    ...cameras.map((c) => el("button", { title: `${nameOf(c)} — ${SCENE[s.id]}`, on: { click: () => choose(c.id, s.id, true) } },
      el("img", { src: img(s.id, c.id, true), alt: `${s.label}, como ${c.name}`, loading: "lazy" }))),
  ]))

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
  const cmp = $("#compare").style
  cmp.setProperty("--split-px", `${box.x + shown}px`)
  cmp.setProperty("--split-top", `${box.y}px`)
  cmp.setProperty("--split-h", `${box.h}px`)
}
split.addEventListener("input", layout)
$("#imgAfter").addEventListener("load", layout)
addEventListener("resize", layout)
addEventListener("hashchange", () => {
  const h = fromHash()
  if (h && (h.cam !== state.cam || (h.scene && h.scene !== state.scene))) choose(h.cam, h.scene)
})
render()
