// Vintage Camera — the camera in the browser.
//
// The physical camera comes from getUserMedia. Every frame is drawn through
// the chosen camera's look (look.js, WebGL2) at screen size; the photo you
// keep is developed by the engine itself (engine.js in a worker, the same
// Dart code as the app), from the full frame. The Handycam records Video8
// from the processed viewfinder with MediaRecorder. Photos, videos and frames
// stay in this browser (store.js) until you download or share them.
import { Look } from "./look.js"
import * as store from "./store.js"
import { startHome } from "./home.js"
import { startGlass } from "./glass.js"
import { compose, choices, LEGACY_FILM_BODIES } from "./compose.js"

const $ = (s, r = document) => r.querySelector(s)
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "on") for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f)
    else if (k === "html") e.innerHTML = v
    else if (v === true) e.setAttribute(k, "")
    else if (v !== false && v != null) e.setAttribute(k, v)
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false))
  return e
}
const MAX_PIXELS = 3_000_000
const PREFS = "vintage-camera/prefs/v1"
const isTouch = matchMedia("(pointer: coarse)").matches

// ── icons (stroke, 24 px) ────────────────────────────────────────────────────
const I = {
  flash: '<svg viewBox="0 0 24 24"><path d="M13 2 5 13.5h6L10 22l8-11.5h-6z"/></svg>',
  flashOff: '<svg viewBox="0 0 24 24"><path d="M13 2 5 13.5h6L10 22l8-11.5h-6z"/><path d="M3 3l18 18"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 15.5 12 7.5l3.5 8M9.8 12.8h4.4"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 13 8.5 9.5M10 2.5h4"/></svg>',
  dots: '<svg viewBox="0 0 24 24" class="fill"><circle cx="6" cy="9" r="1.7"/><circle cx="12" cy="9" r="1.7"/><circle cx="18" cy="9" r="1.7"/><circle cx="6" cy="15" r="1.7"/><circle cx="12" cy="15" r="1.7"/><circle cx="18" cy="15" r="1.7"/></svg>',
  flip: '<svg viewBox="0 0 24 24"><path d="M4.5 10a7.7 7.7 0 0 1 13.6-3.4L20 9M20 4.5V9h-4.5M19.5 14a7.7 7.7 0 0 1-13.6 3.4L4 15M4 19.5V15h4.5"/></svg>',
  expo: '<svg viewBox="0 0 24 24"><path d="M12 5v8M8 9h8M7 18.5h10"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6.5" width="19" height="13" rx="3"/><circle cx="12" cy="13" r="3.6"/><path d="M8.5 6.5 10 4h4l1.5 2.5"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  torch: '<svg viewBox="0 0 24 24"><path d="M8 3h8v4l-2 3v11h-4V10L8 7z"/><path d="M12 13v2"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 7h16M4 17h16M7.5 3v4M12 3v4M16.5 3v4M7.5 17v4M12 17v4M16.5 17v4"/></svg>',
  lens: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3.5v4M20.5 12h-4"/></svg>',
  frame: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="1.5"/><path d="M8 6v12"/></svg>',
}
const SCENES = [
  { ev: null, label: "Auto", long: "Desconhecida: tratar como bem exposta", icon: "auto" },
  { ev: 15, label: "Sol", long: "Sol forte (EV 15)", icon: "sun" },
  { ev: 13, label: "Sombra", long: "Sombra ou nublado (EV 13)", icon: "sun" },
  { ev: 10, label: "Tarde", long: "Fim de tarde (EV 10)", icon: "sun" },
  { ev: 7, label: "Interior", long: "Interior iluminado (EV 7)", icon: "moon" },
  { ev: 4, label: "Noite", long: "Pouca luz (EV 4)", icon: "moon" },
]

// ── engine worker ────────────────────────────────────────────────────────────
let worker = null
let reqId = 0
const waiting = new Map()
function engine(msg, transfer = []) {
  worker ??= (() => {
    const w = new Worker("worker.js")
    w.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id) }
    w.onerror = (e) => { for (const r of waiting.values()) r({ ok: false, error: e.message || "o motor não carregou" }); waiting.clear(); worker = null }
    return w
  })()
  const id = ++reqId
  return new Promise((resolve) => { waiting.set(id, resolve); worker.postMessage({ ...msg, id }, transfer) })
}

// ── state ────────────────────────────────────────────────────────────────────
const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREFS)) ?? {} } catch { return {} } })()
const S = {
  cameras: [],
  profiles: {},
  cam: prefs.cam ?? "contax-t2",
  lastStill: prefs.lastStill ?? "contax-t2",
  mode: "photo",
  scene: prefs.scene ?? null, // EV or null (unknown)
  flash: false,
  timer: prefs.timer ?? 0,
  grid: prefs.grid ?? true,
  audio: prefs.audio ?? true,
  facing: prefs.facing ?? "environment",
  deviceId: null,
  devices: [],
  stream: null,
  track: null,
  caps: {},
  hwZoom: null, // {min, max, step} when the device zooms itself
  zoom: 1,
  exposure: null,
  busy: 0,
  recorder: null,
  panel: null,
  catalog: null, // modular catalogue: bodies, lenses, frames, films (catalog.json)
  over: prefs.over ?? {}, // per camera: the film, lens, frame or body the user chose
  raw: {},
  current: null, // profile of the camera on screen
}
const savePrefs = () => localStorage.setItem(PREFS, JSON.stringify({ cam: S.cam, lastStill: S.lastStill, scene: S.scene, timer: S.timer, grid: S.grid, audio: S.audio, facing: S.facing, over: S.over }))
const camById = (id) => S.cameras.find((c) => c.id === id)
const isConfig = (id) => Boolean(S.catalog?.configs.some((c) => c.id === id))
async function rawProfile(id) {
  S.raw[id] ??= await fetch(`profiles/${id}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
  return S.raw[id]
}
/** the engine profile of [id] with the film, lens, frame or body the user picked */
async function profile(id) {
  const over = S.over[id] ?? {}
  const legacyFilm = LEGACY_FILM_BODIES.includes(id) && over.emulsion
  if (!S.catalog || (!isConfig(id) && !legacyFilm)) return rawProfile(id)
  const key = `${id}|${JSON.stringify(over)}`
  if (!S.profiles[key]) S.profiles[key] = compose(S.catalog, id, over, legacyFilm ? { [id]: await rawProfile(id) } : {})
  return S.profiles[key]
}
/** what can be swapped on [id] (null when nothing) */
function choicesOf(id) {
  if (!S.catalog || (!isConfig(id) && !LEGACY_FILM_BODIES.includes(id))) return null
  return choices(S.catalog, id)
}
function setOver(id, key, value) {
  const o = { ...(S.over[id] ?? {}) }
  if (value == null) delete o[key]
  else o[key] = value
  // a body without a lens mount cannot keep a lens
  if (key === "body") delete o.lens
  S.over[id] = o
  savePrefs()
}
const evArg = (ev) => (ev == null ? NaN : ev)
const fText = (n) => String(n >= 10 ? Math.round(n) : Math.round(n * 10) / 10).replace(".", ",")
const shutterText = (s) => (s >= 1 ? `${s} s` : `1/${Math.round(1 / s)}`)

// ── toast ────────────────────────────────────────────────────────────────────
let toastTimer = null
function toast(msg, ms = 3200) {
  const t = $("#toast")
  t.textContent = msg
  t.classList.add("on")
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => t.classList.remove("on"), ms)
}

// ── gate: support and permission ─────────────────────────────────────────────
const decadeOf = (c) => (c.sub ? c.sub : c.video ? "vídeo" : c.decade.replace("late ", "fim dos ").replace("early ", "início dos ").replace("s", ""))
function gateStatus(msg) { $("#gateStatus").textContent = msg }
function support() {
  if (!window.isSecureContext) return "Esta página precisa ser aberta por HTTPS para usar a câmera."
  if (!navigator.mediaDevices?.getUserMedia) return "Este navegador não dá acesso à câmera. Você ainda pode revelar fotos existentes."
  return null
}
function cameraError(e) {
  switch (e?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "O acesso à câmera foi negado. Libere a câmera para este site nas configurações do navegador (ícone ao lado do endereço) e tente de novo. Enquanto isso, dá para revelar fotos existentes."
    case "NotFoundError":
    case "OverconstrainedError":
      return "Nenhuma câmera foi encontrada neste aparelho. Dá para revelar fotos existentes."
    case "NotReadableError":
    case "AbortError":
      return "A câmera está em uso por outro aplicativo ou aba. Feche-o e tente de novo."
    default:
      return `Não foi possível abrir a câmera (${e?.message || e}).`
  }
}

// ── stream ───────────────────────────────────────────────────────────────────
const video = $("#video")
async function openStream() {
  stopStream()
  const base = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }
  const tries = S.deviceId
    ? [{ ...base, deviceId: { exact: S.deviceId } }, base]
    : [{ ...base, facingMode: { ideal: S.facing } }, { facingMode: S.facing }, true]
  let err = null
  for (const v of tries) {
    try {
      S.stream = await navigator.mediaDevices.getUserMedia({ video: v, audio: false })
      break
    } catch (e) {
      err = e
      if (e.name === "NotAllowedError" || e.name === "SecurityError") break
    }
  }
  if (!S.stream) throw err
  S.track = S.stream.getVideoTracks()[0]
  video.srcObject = S.stream
  video.muted = true
  video.setAttribute("playsinline", "")
  await video.play().catch(() => {})
  if (!video.videoWidth) await new Promise((r) => video.addEventListener("loadedmetadata", r, { once: true }))
  S.caps = S.track.getCapabilities?.() ?? {}
  const st = S.track.getSettings?.() ?? {}
  S.deviceId = st.deviceId ?? null
  if (st.facingMode) S.facing = st.facingMode
  S.devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput")
  // the front camera is shown as a mirror, as phones do; the photo is not mirrored
  look.mirror = st.facingMode === "user" || (!st.facingMode && !isTouch)
  setupZoom()
  $("#flip").disabled = S.devices.length < 2
  $("#vfMsg").hidden = true
  loop()
}
function stopStream() {
  S.stream?.getTracks().forEach((t) => t.stop())
  S.stream = null
  S.track = null
  S.torchOn = false
  video.srcObject = null
}
/** opens the camera when its screen is entered; on failure, back home with the reason */
async function enterCamera() {
  if (S.stream) return true
  const why = support()
  if (why) return cameraFailed(why)
  showVfMessage("Abrindo a câmera…")
  try {
    await openStream()
    // left the screen while the permission prompt was open: give the camera back
    if (route?.name !== "camera") stopStream()
    return true
  } catch (e) {
    stopStream()
    return route?.name === "camera" ? cameraFailed(cameraError(e)) : false
  }
}
function cameraFailed(msg) {
  gateStatus(msg)
  route = { name: "" }
  for (const id of Object.values(SCREENS)) $(`#${id}`).hidden = id !== "gate"
  history.replaceState({ depth: history.state?.depth ?? 0 }, "", location.pathname + location.search)
  return false
}
/** everything the camera holds is let go: video and audio tracks, recorder, torch, timers, panel */
function leaveCamera() {
  if (S.recorder) stopRecording()
  S.countdownAbort = true
  $("#countdown").hidden = true
  closePanel()
  closeCams()
  stopStream()
  mic?.getTracks().forEach((t) => t.stop())
  mic = null
}
// release the camera when the page is hidden, take it back when it returns
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) {
    if (S.recorder) stopRecording()
    stopStream()
  } else if (route?.name === "camera") {
    try { await openStream() } catch (e) { showVfMessage(cameraError(e)) }
  }
})
function showVfMessage(msg) {
  $("#vfMsg").textContent = msg
  $("#vfMsg").hidden = false
}

// ── live view ────────────────────────────────────────────────────────────────
const view = $("#view")
let look = null
try { look = new Look(view) } catch (e) { look = null }
let looping = false
let frames = 0, fpsT = performance.now()
function viewSize() {
  const r = $("#vf").getBoundingClientRect()
  const dpr = Math.min(2, devicePixelRatio || 1)
  return Math.min(1280, Math.round(Math.max(r.width, r.height) * dpr))
}
function drawFrame(now) {
  if (!S.stream || !video.videoWidth) return
  const [w, h] = look.sizeFor(video.videoWidth, video.videoHeight, viewSize())
  look.draw(video, video.videoWidth, video.videoHeight, w, h, now / 1000)
  frames++
  if (now - fpsT > 1000) {
    view.dataset.fps = Math.round((frames * 1000) / (now - fpsT))
    frames = 0
    fpsT = now
  }
}
function loop() {
  if (looping) return
  looping = true
  const rvfc = "requestVideoFrameCallback" in HTMLVideoElement.prototype
  const step = (now) => {
    if (!S.stream) { looping = false; return }
    if (look && look.profile) drawFrame(performance.now())
    rvfc ? video.requestVideoFrameCallback(step) : requestAnimationFrame(step)
  }
  rvfc ? video.requestVideoFrameCallback(step) : requestAnimationFrame(step)
}

// ── cameras ──────────────────────────────────────────────────────────────────
function formatLabel(p) {
  if (p.film) return [p.format.filmFormat === "120" ? p.format.frameName : "135", S.catalog?.emulsions.find((e) => e.id === p.film.emulsion)?.short ?? p.film.name]
  if (p.format.video) return ["Video8", "NTSC"]
  if (p.sensor) return ["CCD", `${((p.sensor.width * p.sensor.height) / 1e6).toFixed(1).replace(".", ",")} MP`]
  if (p.format.frame === "sx70") return ["SX-70", "integral"]
  const [a, b] = p.format.frameMm ?? []
  return a ? [`${a}×${b}`, "mm"] : [String(p.format.aspect), ""]
}
async function selectCamera(id, { quiet = false } = {}) {
  const p = await profile(id)
  S.cam = id
  S.current = p
  if (!p.format.video) S.lastStill = id
  savePrefs()
  const mode = p.format.video ? "video" : "photo"
  if (mode !== S.mode) setMode(mode, { fromCamera: true })
  if (!(p.flash?.type && p.flash.type !== "none")) S.flash = false
  await refreshExposure()
  // the chosen camera stays named, discreetly, in the menu at the top
  const [a, b] = formatLabel(p)
  $("#camName").textContent = shortOf(id)
  $("#camMenu").title = [nameOf(id), `${a} ${b}`.trim(), p.optics?.lensName].filter(Boolean).join(" · ")
  $("#camMenu").setAttribute("aria-label", `Câmeras: ${nameOf(id)}`)
  if (!$("#camsPanel").hidden) renderCams()
  updateQuick()
  if (S.panel) renderPanel()
}
async function refreshExposure() {
  const p = await profile(S.cam)
  const res = await engine({ type: "expose", profile: JSON.stringify(p), ev: evArg(S.scene), flash: S.flash })
  if (!res.ok) return toast(`Motor: ${res.error}`)
  S.exposure = res.exposure
  look?.setCamera(p, res.exposure)
  if (look) {
    look.flash = S.flash
    look.lowLight = S.scene == null ? 0 : Math.max(0, Math.min(1, (9 - S.scene) / 5))
  }
  const e = res.exposure
  const err = e.errorStops
  $("#expo").textContent = p.format.video
    ? `${nameOf(S.cam)} · Video8 NTSC · 640×480${S.scene == null ? "" : err ? ` · ${err > 0 ? "+" : "−"}${Math.abs(err).toFixed(1).replace(".", ",")} EV` : ""}`
    : `ISO ${e.iso} · ${shutterText(e.shutterS)} · f/${fText(e.fNumber)}${S.scene == null ? " · luz da cena: auto" : ` · ${err >= 0 ? "+" : "−"}${Math.abs(err).toFixed(1).replace(".", ",")} EV`}`
}
// ── the CAMERAS menu: the list lives in a panel, not over the picture ──────
const formatOf = (c) => (c.video ? "Video8" : c.digital ? "digital" : /120/.test(c.technology) ? "120" : /126/.test(c.technology) ? "126" : /620/.test(c.technology) ? "620" : c.id === "polaroid-sx70" ? "SX-70" : /35 ?mm|135/.test(c.technology) ? "35 mm" : "")
const filmOf = (c) => (c.sub ?? (c.video ? "fita Video8" : c.digital ? null : c.filmIso ? `ISO ${c.filmIso}` : null))
function renderCams() {
  $("#camsList").replaceChildren(...S.cameras.map((c, i) => {
    const on = c.id === S.cam
    const year = c.decade && c.decade !== "—" ? decadeOf({ ...c, sub: null }) : null
    return el("button", { class: "cam-row", role: "radio", "aria-checked": String(on), on: { click: async () => { closeCams(); await selectCamera(c.id) } } },
      el("span", { class: "n", "aria-hidden": "true" }, String(i + 1).padStart(2, "0")),
      el("span", { class: "cam-row-main" },
        el("span", { class: "name" }, nameOf(c.id)),
        el("span", { class: "meta" }, [year, formatOf(c), filmOf(c)].filter(Boolean).join(" · "))),
      el("span", { class: "check", "aria-hidden": "true", html: on ? '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>' : "" }))
  }))
}
function openCams() {
  closePanel()
  renderCams()
  $("#camsPanel").hidden = false
  $("#camMenu").setAttribute("aria-expanded", "true")
  ;($("#camsList [aria-checked=true]") ?? $("#camsList button"))?.focus({ preventScroll: false })
}
function closeCams() {
  if ($("#camsPanel").hidden) return false
  $("#camsPanel").hidden = true
  $("#camMenu").setAttribute("aria-expanded", "false")
  return true
}
$("#camMenu").onclick = () => (closeCams() ? null : openCams())
$("#camsClose").onclick = () => { closeCams(); $("#camMenu").focus() }
// [short, full]: the short one fits a chip on a phone
const NAMES = {
  "brownie-hawkeye-flash": ["Brownie Hawkeye", "Kodak Brownie Hawkeye Flash"],
  "instamatic-104": ["Instamatic 104", "Kodak Instamatic 104"],
  "polaroid-sx70": ["SX-70", "Polaroid SX-70"],
  "lomo-lc-a": ["LC-A", "Lomo LC-A"],
  "sony-ccd-tr55": ["Handycam", "Sony Handycam CCD-TR55"],
  "kodak-funsaver": ["FunSaver", "Kodak FunSaver"],
  "contax-t2": ["Contax T2", "Contax T2"],
  "olympus-mju-ii": ["μ[mju:]-II", "Olympus μ[mju:]-II"],
  "canon-sd1000": ["SD1000", "Canon PowerShot SD1000"],
  "fujifilm-f30": ["FinePix F30", "Fujifilm FinePix F30"],
}
const nameOf = (id) => NAMES[id]?.[1] ?? camById(id)?.name ?? id
const shortOf = (id) => NAMES[id]?.[0] ?? camById(id)?.short ?? nameOf(id)

// ── modes ────────────────────────────────────────────────────────────────────
function setMode(mode, { fromCamera = false } = {}) {
  if (S.recorder) return toast("Pare a gravação antes de trocar de modo.")
  S.mode = mode
  document.body.dataset.mode = mode
  for (const b of document.querySelectorAll(".modes button")) b.setAttribute("aria-checked", String(b.dataset.mode === mode))
  $("#shutter").setAttribute("aria-label", mode === "video" ? "Gravar" : "Fotografar")
  if (!fromCamera) {
    const handy = S.cameras.find((c) => c.video)?.id
    selectCamera(mode === "video" ? handy : S.lastStill)
  }
  closePanel()
}
for (const b of document.querySelectorAll(".modes button")) b.addEventListener("click", () => setMode(b.dataset.mode))

// ── zoom ─────────────────────────────────────────────────────────────────────
function setupZoom() {
  const z = S.caps.zoom
  S.hwZoom = z && z.max > z.min ? z : null
  S.zoom = 1
  if (look) look.zoom = 1
  const stops = S.hwZoom
    ? [S.hwZoom.min < 1 ? S.hwZoom.min : null, 1, S.hwZoom.max >= 2 ? 2 : null, S.hwZoom.max >= 5 ? 5 : null].filter((x) => x != null && x >= S.hwZoom.min && x <= S.hwZoom.max)
    : [1, 2, 3]
  $("#zoom").replaceChildren(
    ...stops.map((v) => el("button", { "aria-pressed": String(v === 1), "data-z": v, on: { click: () => setZoom(v) } }, v === 1 ? "1×" : String(v).replace(".", ","))),
    S.hwZoom ? null : el("span", { class: "zoom-note" }, "digital"),
  )
}
async function setZoom(v) {
  S.zoom = v
  for (const b of document.querySelectorAll("#zoom button")) {
    const on = +b.dataset.z === v
    b.setAttribute("aria-pressed", String(on))
    b.textContent = on ? `${String(v).replace(".", ",")}×` : String(+b.dataset.z).replace(".", ",")
  }
  if (S.hwZoom) {
    try { await S.track.applyConstraints({ advanced: [{ zoom: v }] }) } catch { toast("O aparelho recusou esse zoom.") }
  } else if (look) look.zoom = v
}
// pinch to zoom on touch screens
let pinch = null
$("#vf").addEventListener("touchstart", (e) => { if (e.touches.length === 2) pinch = { d: dist(e.touches), z: S.zoom } }, { passive: true })
$("#vf").addEventListener("touchmove", (e) => {
  if (!pinch || e.touches.length !== 2) return
  const max = S.hwZoom ? S.hwZoom.max : 4, min = S.hwZoom ? S.hwZoom.min : 1
  const v = Math.round(Math.min(max, Math.max(min, pinch.z * (dist(e.touches) / pinch.d))) * 10) / 10
  S.zoom = v
  if (S.hwZoom) S.track.applyConstraints({ advanced: [{ zoom: v }] }).catch(() => {})
  else if (look) look.zoom = v
  for (const b of document.querySelectorAll("#zoom button")) b.setAttribute("aria-pressed", String(+b.dataset.z === v))
}, { passive: true })
$("#vf").addEventListener("touchend", () => { pinch = null })
const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)

// ── tap to focus ─────────────────────────────────────────────────────────────
let focusNoted = false
$("#vf").addEventListener("click", async (e) => {
  if (S.panel) return closePanel()
  const r = $("#vf").getBoundingClientRect()
  const f = $("#focus")
  f.style.left = `${e.clientX - r.left}px`
  f.style.top = `${e.clientY - r.top}px`
  f.classList.remove("on")
  void f.offsetWidth
  f.classList.add("on")
  const supported = navigator.mediaDevices.getSupportedConstraints?.().pointsOfInterest && (S.caps.focusMode?.length ?? 0) > 0
  if (!supported) {
    if (!focusNoted) toast("Foco por toque não está disponível neste aparelho pelo navegador: o foco segue automático.")
    focusNoted = true
    return
  }
  let x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
  if (look?.mirror) x = 1 - x
  const mode = S.caps.focusMode.includes("single-shot") ? "single-shot" : S.caps.focusMode.includes("continuous") ? "continuous" : S.caps.focusMode[0]
  try {
    await S.track.applyConstraints({ advanced: [{ pointsOfInterest: [{ x, y }], focusMode: mode }] })
  } catch {
    toast("O aparelho não aceitou o ponto de foco.")
  }
})

// ── quick bar and panel ──────────────────────────────────────────────────────
const hasFlash = () => { const p = S.current; return Boolean(p?.flash?.type && p.flash.type !== "none") }
const torchOk = () => S.caps.torch === true
function updateQuick() {
  const fl = $("#qFlash")
  if (S.mode === "video") {
    fl.innerHTML = I.torch
    fl.setAttribute("aria-label", "Luz do aparelho")
    fl.classList.toggle("on", Boolean(S.torchOn))
    fl.classList.toggle("off", !torchOk())
  } else {
    fl.innerHTML = S.flash ? I.flash : I.flashOff
    fl.setAttribute("aria-label", "Flash")
    fl.classList.toggle("on", S.flash)
    fl.classList.toggle("off", !hasFlash())
  }
  $("#qMore").innerHTML = I.dots
  $("#grid3").hidden = !S.grid
}
async function toggleFlash() {
  if (S.mode === "video") return toggleTorch()
  if (!hasFlash()) return toast(`A ${nameOf(S.cam)} não tem flash.`)
  S.flash = !S.flash
  if (S.flash && !torchOk()) toast("Flash simulado: a cobertura e a exposição do flash da câmera entram na foto, mas este aparelho não deixa o navegador acender a luz.", 4500)
  await refreshExposure()
  updateQuick()
  if (S.panel) renderPanel()
}
async function toggleTorch() {
  if (!torchOk()) return toast("Este aparelho não deixa o navegador controlar a luz.")
  S.torchOn = !S.torchOn
  try { await S.track.applyConstraints({ advanced: [{ torch: S.torchOn }] }) } catch { S.torchOn = false; toast("O aparelho recusou acender a luz.") }
  updateQuick()
}
function cycleTimer() {
  S.timer = S.timer === 0 ? 3 : S.timer === 3 ? 10 : 0
  savePrefs()
  updateQuick()
  toast(S.timer ? `Temporizador: ${S.timer} s` : "Temporizador desligado", 1500)
  if (S.panel) renderPanel()
}
async function setScene(ev) {
  S.scene = ev
  savePrefs()
  await refreshExposure()
  updateQuick()
  if (S.panel) renderPanel()
}
$("#qFlash").onclick = toggleFlash
$("#qMore").onclick = () => (S.panel ? closePanel() : openPanel(null))
$("#camBack").onclick = () => back()

function openPanel(detail) {
  closeCams()
  S.panel = { detail }
  $("#panel").hidden = false
  $("#qMore").setAttribute("aria-expanded", "true")
  renderPanel()
}
function closePanel() {
  S.panel = null
  $("#panel").hidden = true
  $("#qMore").setAttribute("aria-expanded", "false")
}
function renderPanel() {
  const d = S.panel?.detail
  const comp = S.caps.exposureCompensation
  const expoOk = comp && comp.max > comp.min
  const item = (key, icon, label, { on = false, off = false, value = "" } = {}) =>
    el("button", { class: `round${on ? " on" : ""}${off ? " off" : ""}`, "aria-pressed": String(d === key), on: { click: () => { S.panel.detail = d === key ? null : key; renderPanel() } } },
      el("span", { class: "disc", html: icon }), el("span", { class: "lbl" }, label), value ? el("span", { class: "val" }, value) : null)
  const sc = SCENES.find((s) => s.ev === S.scene) ?? SCENES[0]
  const items = S.mode === "video"
    ? [
        item("torch", I.torch, "Luz", { on: S.torchOn, off: !torchOk(), value: torchOk() ? (S.torchOn ? "acesa" : "apagada") : "indisponível" }),
        item("exposure", I.expo, "Exposição", { off: !expoOk, value: expoOk ? "" : "indisponível" }),
        item("audio", I.mic, "Áudio", { on: S.audio, value: S.audio ? "com som" : "sem som" }),
        item("scene", I[sc.icon], "Luz da cena", { value: sc.label }),
        item("grid", I.grid, "Grade", { on: S.grid, value: S.grid ? "3×3" : "sem" }),
        item("device", I.cam, "Câmera", { value: S.devices.length > 1 ? `${S.devices.length} no aparelho` : "1 no aparelho" }),
      ]
    : [
        item("flash", S.flash ? I.flash : I.flashOff, "Flash", { on: S.flash, off: !hasFlash(), value: hasFlash() ? (S.flash ? "ligado" : "desligado") : "sem flash" }),
        item("scene", I[sc.icon], "Luz da cena", { value: sc.label }),
        item("timer", I.timer, "Timer", { on: S.timer > 0, value: S.timer ? `${S.timer} s` : "desligado" }),
        item("exposure", I.expo, "Exposição", { off: !expoOk, value: expoOk ? "" : "indisponível" }),
        item("grid", I.grid, "Grade", { on: S.grid, value: S.grid ? "3×3" : "sem" }),
        item("device", I.cam, "Câmera", { value: S.devices.length > 1 ? `${S.devices.length} no aparelho` : "1 no aparelho" }),
      ]
  const ch = S.mode === "photo" ? choicesOf(S.cam) : null
  if (ch) {
    const p = S.current, cat = S.catalog
    const em = p?.film ? cat.emulsions.find((e) => e.id === p.film.emulsion) : null
    items.unshift(item("film", I.film, "Filme", { on: Boolean(em), value: em ? em.short : "do perfil" }))
    if (ch.lenses.length) items.splice(1, 0, item("lens", I.lens, "Lente", { value: cat.lenses.find((l) => l.id === p?.catalog?.lens)?.short ?? "" }))
    if (ch.frames.length > 1) items.splice(1, 0, item("frame", I.frame, "Quadro", { value: p?.format?.frameName ?? "" }))
    if (ch.bodies.length) items.splice(1, 0, item("body", I.cam, "Corpo", { value: cat.bodies.find((b) => b.id === p?.catalog?.body)?.short ?? "" }))
  }
  $("#panelGrid").replaceChildren(...items)
  const seg = (opts, cur, pick) => el("div", { class: "seg" }, opts.map(([v, l]) => el("button", { "aria-pressed": String(v === cur), on: { click: () => pick(v) } }, l)))
  const note = (t) => el("p", { class: "p-note" }, t)
  let detail = []
  const pick = async (key, v) => { setOver(S.cam, key, v); await selectCamera(S.cam, { quiet: true }); renderPanel() }
  const list = (opts, cur, key, foot) => [el("div", { class: "seg col" }, opts.map(([v, l]) => el("button", { "aria-pressed": String(v === cur), on: { click: () => pick(key, v) } }, l))), foot ? note(foot) : null]
  if (d === "film" && ch) {
    const opts = ch.emulsions.map((e) => [e.id, `${e.name} · ISO ${e.iso}`])
    if (!isConfig(S.cam)) opts.unshift([null, "Filme original do perfil"])
    detail = list(opts, S.current?.film?.emulsion ?? null, "emulsion", "Filmes que este corpo aceita (formato e faixa de ISO). Curvas, granulação e nitidez vêm das fichas técnicas; ver docs/camera-research/compatibilidade.md.")
  } else if (d === "lens" && ch) {
    detail = list(ch.lenses.map((l) => [l.id, l.name]), S.current?.catalog?.lens, "lens", "A lente escolhida fica registrada em cada foto. Distorção, vinheta e aberração vêm de testes publicados (photozone).")
  } else if (d === "frame" && ch) {
    detail = list(ch.frames.map((f) => [f.id, `${f.name} (${f.mm[1]} × ${f.mm[0]} mm)`]), S.current?.catalog?.frame, "frame", "Um negativo maior tem o grão menor na mesma foto.")
  } else if (d === "body" && ch) {
    detail = list(ch.bodies.map((b) => [b.id, b.name]), S.current?.catalog?.body, "body")
  } else if (d === "flash") {
    detail = hasFlash()
      ? [seg([[false, "Desligado"], [true, "Ligado"]], S.flash, (v) => { if (v !== S.flash) toggleFlash() }),
         note(torchOk() ? "Ao fotografar, a luz do aparelho acende e o motor aplica a cobertura do flash da câmera antiga." : "Este aparelho não deixa o navegador acender a luz: o motor simula a exposição e a cobertura do flash da câmera antiga, sem luz real.")]
      : [note(`A ${nameOf(S.cam)} não tem flash.`)]
  } else if (d === "scene") {
    detail = [seg(SCENES.map((s) => [s.ev, s.label]), S.scene, setScene),
      note("O navegador não informa a luz da cena. Escolha a luz para que câmeras de exposição fixa errem como a original errava; em Auto, a foto é tratada como bem exposta.")]
  } else if (d === "timer") {
    detail = [seg([[0, "Desligado"], [3, "3 s"], [10, "10 s"]], S.timer, (v) => { S.timer = v; savePrefs(); updateQuick(); renderPanel() })]
  } else if (d === "exposure") {
    if (expoOk) {
      const cur = S.track.getSettings?.().exposureCompensation ?? 0
      const input = el("input", { type: "range", min: comp.min, max: comp.max, step: comp.step || 0.1, value: cur, "aria-label": "Compensação de exposição" })
      const out = el("output", {}, `${cur > 0 ? "+" : ""}${cur}`)
      input.addEventListener("input", async () => {
        out.textContent = `${+input.value > 0 ? "+" : ""}${input.value}`
        try { await S.track.applyConstraints({ advanced: [{ exposureCompensation: +input.value }] }) } catch {}
      })
      detail = [el("label", { class: "slider" }, input, out), note("Ajusta a exposição do sensor do aparelho.")]
    } else detail = [note("Este aparelho não permite ajustar a exposição pelo navegador.")]
  } else if (d === "grid") {
    detail = [seg([[true, "3×3"], [false, "Sem grade"]], S.grid, (v) => { S.grid = v; savePrefs(); updateQuick(); renderPanel() })]
  } else if (d === "device") {
    detail = S.devices.length > 1
      ? [el("div", { class: "seg col" }, S.devices.map((dv, i) => el("button", { "aria-pressed": String(dv.deviceId === S.deviceId), on: { click: async () => { S.deviceId = dv.deviceId; try { await openStream() } catch (e) { showVfMessage(cameraError(e)) } renderPanel() } } }, dv.label || `Câmera ${i + 1}`)))]
      : [note("Só há uma câmera disponível neste aparelho.")]
  } else if (d === "torch") {
    detail = [note(torchOk() ? "Acende a luz do aparelho durante a gravação." : "Este aparelho não deixa o navegador controlar a luz.")]
    if (torchOk()) detail.unshift(seg([[false, "Apagada"], [true, "Acesa"]], Boolean(S.torchOn), (v) => { if (v !== Boolean(S.torchOn)) toggleTorch(); renderPanel() }))
  } else if (d === "audio") {
    detail = [seg([[true, "Com som"], [false, "Sem som"]], S.audio, (v) => { S.audio = v; savePrefs(); renderPanel() }), note("Com som, o navegador pede acesso ao microfone na primeira gravação.")]
  }
  $("#panelDetail").replaceChildren(...detail)
}

// ── flip ─────────────────────────────────────────────────────────────────────
$("#flip").onclick = async () => {
  if (S.devices.length < 2) return toast("Só há uma câmera neste aparelho.")
  if (S.recorder) return toast("Pare a gravação antes de trocar de câmera.")
  const st = S.track?.getSettings?.() ?? {}
  if (st.facingMode) {
    S.facing = st.facingMode === "user" ? "environment" : "user"
    S.deviceId = null
  } else {
    const i = S.devices.findIndex((d) => d.deviceId === S.deviceId)
    S.deviceId = S.devices[(i + 1) % S.devices.length].deviceId
  }
  savePrefs()
  $("#flip").classList.add("spin")
  setTimeout(() => $("#flip").classList.remove("spin"), 500)
  try { await openStream() } catch (e) { showVfMessage(cameraError(e)) }
}

// ── capture ──────────────────────────────────────────────────────────────────
$("#shutter").onclick = () => (S.mode === "video" ? (S.recorder ? stopRecording() : startRecording()) : takePhoto())
document.addEventListener("keydown", (e) => {
  if ($("#cam").hidden || e.target.closest("input, select, textarea")) return
  if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); $("#shutter").click() }
})
/** false when the camera was left during the countdown */
async function countdown() {
  S.countdownAbort = false
  if (!S.timer) return true
  const c = $("#countdown")
  c.hidden = false
  for (let s = S.timer; s > 0; s--) {
    c.textContent = s
    await new Promise((r) => setTimeout(r, 1000))
    if (S.countdownAbort) return false
  }
  c.hidden = true
  return !S.countdownAbort
}
/** the full frame, as the photo the phone would keep, cropped like the viewfinder */
async function grabFrame() {
  const vw = video.videoWidth, vh = video.videoHeight
  let src = null, sw = vw, sh = vh
  if ("ImageCapture" in window && isTouch) {
    try {
      const blob = await new ImageCapture(S.track).takePhoto()
      const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" })
      // only when it frames like the viewfinder (same orientation)
      if ((bmp.width >= bmp.height) === (vw >= vh)) { src = bmp; sw = bmp.width; sh = bmp.height } else bmp.close()
    } catch {}
  }
  src ??= await createImageBitmap(video)
  // field of view of the stream, then digital zoom
  const a = vw / vh
  let cw = sw, ch = sh
  if (sw / sh > a) cw = sh * a
  else ch = sw / a
  const z = S.hwZoom ? 1 : S.zoom
  cw /= z
  ch /= z
  const k = Math.min(1, Math.sqrt(MAX_PIXELS / (cw * ch)))
  const c = new OffscreenCanvas(Math.round(cw * k), Math.round(ch * k))
  c.getContext("2d").drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, c.width, c.height)
  src.close?.()
  return c
}
async function takePhoto() {
  if (!S.stream) return
  closePanel()
  if (!(await countdown()) || !S.stream) return
  const id = S.cam
  const p = await profile(id)
  const flash = S.flash && hasFlash()
  let torched = false
  if (flash && torchOk()) {
    try { await S.track.applyConstraints({ advanced: [{ torch: true }] }); torched = true; await new Promise((r) => setTimeout(r, 300)) } catch {}
  }
  $("#shot").classList.remove("on")
  void $("#shot").offsetWidth
  $("#shot").classList.add("on")
  const frame = await grabFrame()
  if (torched) S.track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {})
  const original = await frame.convertToBlob({ type: "image/jpeg", quality: 0.95 })
  setBusy(+1)
  const t0 = performance.now()
  const res = await engine({ type: "render", bytes: new Uint8Array(await original.arrayBuffer()), profile: JSON.stringify(p), ev: evArg(S.scene), flash, maxPixels: MAX_PIXELS })
  setBusy(-1)
  if (!res.ok) return toast(`Não foi possível revelar: ${res.error}`)
  const blob = new Blob([res.jpeg], { type: "image/jpeg" })
  const item = await saveDeveloped(blob, original, id, res.info, Math.round(performance.now() - t0), p)
  if (p.format.frame === "sx70" && route?.name === "camera") openViewer(item.id, { develop: true })
}
async function saveDeveloped(blob, original, id, info, ms, p) {
  const bmp = await createImageBitmap(blob)
  const thumb = await store.thumbOf(bmp, bmp.width, bmp.height)
  bmp.close()
  const name = p?.film ? p.name : nameOf(id)
  const extra = p?.film ? { lensName: p.optics?.lensName ?? null, filmName: p.film.name, frameName: p.format.frameName ?? null } : {}
  const item = { kind: "photo", camera: id, cameraName: name, blob, thumb, original, info: { ...info, ...extra, ms } }
  item.created = Date.now()
  item.id = await store.add(item)
  setThumb(thumb)
  toast(`${name} · revelada em ${(ms / 1000).toFixed(1).replace(".", ",")} s`, 2200)
  return item
}
function setBusy(d) {
  S.busy += d
  $("#thumb").classList.toggle("busy", S.busy > 0)
}
let thumbUrl = null
function setThumb(blob) {
  if (thumbUrl) URL.revokeObjectURL(thumbUrl)
  thumbUrl = blob ? URL.createObjectURL(blob) : null
  $("#thumbImg").src = thumbUrl ?? ""
  $("#thumbImg").hidden = !blob
}

// ── Video8 recording (Handycam) ──────────────────────────────────────────────
let mic = null
function pickMime() {
  const opts = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]
  return opts.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) ?? ""
}
async function startRecording() {
  if (!window.MediaRecorder || !view.captureStream) return toast("Este navegador não grava vídeo a partir do visor.")
  closePanel()
  const stream = view.captureStream(30)
  if (S.audio) {
    try {
      mic ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } })
      mic.getAudioTracks().forEach((t) => stream.addTrack(t))
    } catch {
      toast("Sem acesso ao microfone: gravando sem som.")
    }
  }
  const mime = pickMime()
  let rec
  try { rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 2_500_000 }) } catch (e) { return toast(`Não foi possível gravar: ${e.message}`) }
  const chunks = []
  const t0 = performance.now()
  const poster = await createImageBitmap(view)
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  rec.onstop = async () => {
    stream.getVideoTracks().forEach((t) => t.stop())
    const seconds = (performance.now() - t0) / 1000
    const blob = new Blob(chunks, { type: rec.mimeType || mime || "video/webm" })
    const thumb = await store.thumbOf(poster, poster.width, poster.height)
    poster.close()
    if (blob.size < 1000) return toast("A gravação ficou vazia.")
    const id = await store.add({ kind: "video", camera: S.cam, cameraName: nameOf(S.cam), blob, thumb, info: { seconds, mime: blob.type, width: view.width, height: view.height } })
    setThumb(thumb)
    toast(`Video8 · ${Math.round(seconds)} s gravados`, 2200)
    return id
  }
  rec.start(1000)
  S.recorder = rec
  document.body.classList.add("recording")
  $("#rec").hidden = false
  const tick = () => {
    if (S.recorder !== rec) return
    const s = Math.floor((performance.now() - t0) / 1000)
    $("#recTime").textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
    setTimeout(tick, 250)
  }
  tick()
}
function stopRecording() {
  const rec = S.recorder
  S.recorder = null
  document.body.classList.remove("recording")
  $("#rec").hidden = true
  if (rec && rec.state !== "inactive") rec.stop()
  mic?.getTracks().forEach((t) => t.stop())
  mic = null
}

// ── gallery ──────────────────────────────────────────────────────────────────
const urls = new Set()
const url = (blob) => { const u = URL.createObjectURL(blob); urls.add(u); return u }
function freeUrls() { for (const u of urls) URL.revokeObjectURL(u); urls.clear() }
async function renderGallery() {
  freeUrls()
  const items = await store.list()
  $("#galGrid").replaceChildren(...items.map((it) =>
    el("button", { class: `g-item ${it.kind}`, on: { click: () => openViewer(it.id) } },
      el("img", { src: url(it.thumb), alt: `${it.cameraName}, ${new Date(it.created).toLocaleString("pt-BR")}`, loading: "lazy" }),
      el("span", { class: "g-cap" }, it.kind === "poster" ? `Pôster · ${it.info?.format ?? ""}` : it.info?.filmName ? it.cameraName : shortOf(it.camera), it.kind === "video" ? ` · ${Math.round(it.info?.seconds ?? 0)} s` : it.kind === "frame" ? " · quadro" : ""))))
  $("#galEmpty").hidden = items.length > 0
}
$("#thumb").onclick = () => go("galeria")
$("#gateGallery").onclick = () => go("galeria")
$("#galClose").onclick = () => back()
$("#galImport").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) openEditor(f) }

// SX-70 development, from the engine's sx70DevelopMatrix (pipeline.dart)
function developMatrix(t) {
  t = Math.min(1, Math.max(0, t))
  const e = 1 - Math.pow(1 - t, 2.2)
  const contrast = 0.15 + 0.85 * e, lift = (1 - e) * 0.32
  const r = contrast * (0.55 + 0.45 * e), g = contrast * (0.78 + 0.22 * e), b = contrast
  return [r, 0, 0, 0, lift * 0.55, 0, g, 0, 0, lift * 0.95, 0, 0, b, 0, lift * 1.05, 0, 0, 0, 1, 0].join(" ")
}
function develop(img, seconds = 8) {
  const m = $("#developMatrix")
  img.style.filter = "url(#develop)"
  const t0 = performance.now()
  const step = (now) => {
    const t = (now - t0) / 1000 / seconds
    m.setAttribute("values", developMatrix(t))
    if (t < 1 && img.isConnected) requestAnimationFrame(step)
    else img.style.filter = ""
  }
  requestAnimationFrame(step)
}
let developNext = false
function openViewer(id, { develop: dev = false } = {}) {
  developNext = dev
  return go(`foto/${id}`)
}
async function renderViewer(id) {
  const it = await store.get(id)
  if (!it) { $("#vStage").replaceChildren(); $("#vInfo").textContent = "Esta foto não está mais na galeria."; $("#vActions").replaceChildren(); $("#vTitle").textContent = ""; return }
  const dev = developNext
  developNext = false
  const stage = $("#vStage")
  const date = new Date(it.created).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
  $("#vTitle").textContent = `${it.cameraName} · ${date}`
  const i = it.info ?? {}
  let media
  if (it.kind === "video") {
    media = el("video", { src: url(it.blob), controls: true, playsinline: true, preload: "metadata" })
    $("#vInfo").textContent = `Video8 NTSC simulado · ${i.width}×${i.height} · ${Math.round(i.seconds ?? 0)} s · ${(it.blob.size / 1e6).toFixed(1).replace(".", ",")} MB`
  } else {
    media = el("img", { src: url(it.blob), alt: `Foto feita com a ${it.cameraName}` })
    if (it.kind === "poster") media.alt = it.info?.title ?? "Pôster"
    $("#vInfo").textContent = it.kind === "poster"
      ? `${i.title ? `${i.title} · ` : ""}${i.format} · ${i.width}×${i.height}`
      : it.kind === "frame"
      ? `Quadro extraído de um vídeo Video8 · ${i.width}×${i.height}`
      : [i.filmName, i.lensName, i.frameName, `${i.width}×${i.height}`, i.iso && `ISO ${i.iso}`, i.shutterS && shutterText(i.shutterS) + " s", i.fNumber && `f/${fText(i.fNumber)}`,
         i.measured ? `cena EV ${(+i.sceneEv100).toFixed(1).replace(".", ",")}` : "luz da cena desconhecida",
         i.errorStops ? `erro ${i.errorStops > 0 ? "+" : "−"}${Math.abs(i.errorStops).toFixed(1).replace(".", ",")} EV` : null,
         i.film?.labStops ? `laboratório ${i.film.labStops > 0 ? "−" : "+"}${Math.abs(i.film.labStops).toFixed(1).replace(".", ",")} EV na cópia` : null,
         i.shakePx >= 1 ? `tremido ${Math.round(i.shakePx)} px` : null, i.note].filter(Boolean).join(" · ")
  }
  stage.replaceChildren(media)
  if (dev && media.tagName === "IMG") develop(media)
  const ext = it.kind === "video" ? (it.blob.type.includes("mp4") ? "mp4" : "webm") : it.blob.type === "image/png" ? "png" : "jpg"
  const name = `vintage-camera-${it.camera}-${new Date(it.created).toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`
  const file = new File([it.blob], name, { type: it.blob.type })
  const canShare = navigator.canShare?.({ files: [file] })
  const canEditPoster = it.kind === "poster" && (await posterStudio().then((p) => p.hasProject(it.project)).catch(() => false))
  $("#vActions").replaceChildren(
    el("a", { class: "btn primary", href: url(it.blob), download: name }, "Baixar"),
    canShare ? el("button", { class: "btn", on: { click: () => navigator.share({ files: [file], title: it.cameraName }).catch(() => {}) } }, "Compartilhar") : null,
    it.kind === "photo" || it.kind === "frame" ? el("button", { class: "btn", on: { click: () => posterWith(it) } }, "Criar um pôster") : null,
    it.kind === "poster" && canEditPoster ? el("button", { class: "btn", on: { click: () => go(`poster/${it.project}`) } }, "Editar o pôster") : null,
    it.kind === "video" ? el("button", { class: "btn", on: { click: () => extractFrame(media, it) } }, "Extrair quadro") : null,
    it.original ? el("button", { class: "btn", on: { click: () => openEditor(it.original, { from: it }) } }, "Revelar com outra câmera") : null,
    it.camera === "polaroid-sx70" && it.kind === "photo" ? el("button", { class: "btn", on: { click: () => develop(media) } }, "Ver revelar de novo") : null,
    el("button", { class: "btn destructive", on: { click: () => confirmDelete(it) } }, "Apagar"),
  )
}
$("#vClose").onclick = () => back()
async function extractFrame(v, it) {
  if (!v.videoWidth || v.readyState < 2) {
    await Promise.race([new Promise((r) => v.addEventListener("loadeddata", r, { once: true })), new Promise((r) => setTimeout(r, 3000))])
    if (!v.videoWidth) return toast("O vídeo ainda não carregou. Tente de novo.")
  }
  v.pause()
  const c = new OffscreenCanvas(v.videoWidth, v.videoHeight)
  c.getContext("2d").drawImage(v, 0, 0)
  const blob = await c.convertToBlob({ type: "image/jpeg", quality: 0.92 })
  const thumb = await store.thumbOf(c, c.width, c.height)
  const id = await store.add({ kind: "frame", camera: it.camera, cameraName: it.cameraName, blob, thumb, info: { width: c.width, height: c.height, at: v.currentTime } })
  setThumb(thumb)
  toast(`Quadro de ${v.currentTime.toFixed(1).replace(".", ",")} s guardado na galeria.`)
  return id
}
function confirmDelete(it) {
  $("#confirmText").textContent = `Apagar este ${it.kind === "video" ? "vídeo" : "arquivo"} da galeria deste navegador? Não dá para desfazer.`
  $("#confirm").hidden = false
  $("#confirmNo").focus()
  $("#confirmNo").onclick = () => { $("#confirm").hidden = true }
  $("#confirmYes").onclick = async () => {
    $("#confirm").hidden = true
    // posters made with this photo keep a copy of their own; if that fails, nothing is deleted
    if (it.kind === "photo" || it.kind === "frame" || it.kind === "poster") {
      try { await (await import("./poster.js")).keepForPosters(it) } catch { return ($("#vInfo").textContent = "Não foi possível apagar agora: um pôster pode estar usando esta foto. Verifique a conexão e tente de novo.") }
    }
    await store.remove(it.id)
    const last = await store.latest()
    setThumb(last?.thumb ?? null)
    go("galeria", { replace: true })
  }
}

// ── editor (Revelar): develop an existing photo with any camera and film ────
const E = { bitmap: null, bytes: null, cam: S.lastStill, ev: null, exif: null, look: null, before: null }
function enterEditor() {
  if (!E.look) { try { E.look = new Look($("#eView")) } catch { E.look = null } }
  if (!camById(E.cam) || camById(E.cam)?.video) E.cam = S.lastStill
  renderEditorModels()
  $("#eHint").hidden = Boolean(E.bitmap)
  if (!E.bitmap) {
    // nothing to read yet: the scene light is chosen once there is a photo
    $("#eEv").replaceChildren(el("option", { value: "" }, "Depois de escolher a foto"))
    $("#eEv").disabled = true
    $("#eView").hidden = true
    $("#eCompare").hidden = true
    $("#eAfter").hidden = true
    $("#eRun").disabled = true
  }
}
async function openEditor(file, { from = null } = {}) {
  if (from?.camera && camById(from.camera) && !camById(from.camera).video) E.cam = from.camera
  if (route?.name !== "revelar") await go("revelar")
  if (file) await loadEditorFile(file)
}
function pickPhoto() {
  const f = $("#eFile")
  f.value = ""
  f.click()
}
async function loadEditorFile(file) {
  if (!/^image\//.test(file.type)) return ($("#eStatus").textContent = "Use uma foto (JPEG, PNG, WebP ou HEIC, se o navegador abrir).")
  $("#eStatus").textContent = "Preparando a foto…"
  E.exif = null
  if (/jpe?g/.test(file.type)) {
    const res = await engine({ type: "scene", bytes: new Uint8Array(await file.arrayBuffer()) })
    if (res.ok && res.scene.measured) E.exif = res.scene
  }
  let bmp
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }) } catch { return ($("#eStatus").textContent = "O navegador não conseguiu abrir essa imagem.") }
  const k = Math.min(1, Math.sqrt(MAX_PIXELS / (bmp.width * bmp.height)))
  const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k))
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  // keep a canvas, not an ImageBitmap: WebGL ignores UNPACK_FLIP_Y_WEBGL for
  // ImageBitmaps, so the preview of an imported photo came out upside down
  E.bitmap = c
  // the EXIF of a JPEG is kept: the original bytes go to the engine when they
  // are a JPEG under the size cap; otherwise a re-encoded copy (no EXIF)
  const raw = new Uint8Array(await file.arrayBuffer())
  E.bytes = /jpe?g/.test(file.type) && k === 1 ? raw : new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.95 })).arrayBuffer())
  E.original = new Blob([E.bytes], { type: "image/jpeg" })
  const evSel = $("#eEv")
  evSel.replaceChildren(
    E.exif ? el("option", { value: "exif" }, `Da foto, pelo EXIF (EV ${E.exif.ev100.toFixed(1).replace(".", ",")})`) : null,
    ...SCENES.slice(1).map((s) => el("option", { value: s.ev }, s.long)),
    el("option", { value: "" }, "Não sei: tratar como bem exposta"),
  )
  evSel.value = E.exif ? "exif" : "13"
  evSel.disabled = false
  $("#eFlash").checked = Boolean(E.exif?.flashFired)
  $("#eHint").hidden = true
  $("#eRun").disabled = false
  showEditorPreview()
  await editorPreview()
  $("#eStatus").textContent = E.exif ? "A luz da cena veio do EXIF da foto. Troque a câmera para ver a prévia; Revelar usa o motor completo." : "A foto não tem EXIF de exposição: escolha a luz da cena. Revelar usa o motor completo."
}
const editorEv = () => { const v = $("#eEv").value; return v === "exif" ? E.exif.ev100 : v === "" ? null : +v }
async function editorPreview() {
  renderEditorConfig()
  if (!E.bitmap || !E.look) return
  const p = await profile(E.cam)
  const flash = $("#eFlash").checked && Boolean(p.flash?.type && p.flash.type !== "none")
  const res = await engine({ type: "expose", profile: JSON.stringify(p), ev: evArg(editorEv()), flash })
  if (!res.ok) return
  E.look.setCamera(p, res.exposure)
  E.look.flash = flash
  E.look.zoom = 1
  const stage = $(".e-stage").getBoundingClientRect()
  const long = Math.min(1400, Math.round(Math.max(stage.width, stage.height) * Math.min(2, devicePixelRatio || 1)))
  const [w, h] = E.look.sizeFor(E.bitmap.width, E.bitmap.height, long)
  E.look.draw(E.bitmap, E.bitmap.width, E.bitmap.height, w, h, 0.5)
}
function renderEditorModels() {
  $("#eModels").replaceChildren(...S.cameras.filter((c) => !c.video).map((c) =>
    el("button", { role: "radio", "aria-checked": String(c.id === E.cam), on: { click: async () => { E.cam = c.id; renderEditorModels(); showEditorPreview(); await editorPreview() } } }, el("span", { class: "name" }, nameOf(c.id)), el("span", { class: "dec" }, decadeOf(c)))))
}
/** film, lens, frame and body of the chosen camera, when they can be swapped */
async function renderEditorConfig() {
  const box = $("#eConfig")
  const ch = choicesOf(E.cam)
  if (!ch) return box.replaceChildren()
  const p = await profile(E.cam)
  const sel = (label, key, opts, cur) => {
    const s = el("select", { on: { change: async () => { setOver(E.cam, key, s.value || null); showEditorPreview(); await editorPreview(); if (E.cam === S.cam) selectCamera(S.cam, { quiet: true }) } } },
      opts.map(([v, l]) => el("option", { value: v ?? "" }, l)))
    s.value = cur ?? ""
    return el("label", { class: "field" }, label, s)
  }
  const emOpts = ch.emulsions.map((e) => [e.id, `${e.name} · ISO ${e.iso}`])
  if (!isConfig(E.cam)) emOpts.unshift([null, "Filme original do perfil"])
  box.replaceChildren(...[
    ch.bodies.length ? sel("Corpo", "body", ch.bodies.map((b) => [b.id, b.name]), p.catalog?.body) : null,
    ch.lenses.length ? sel("Lente", "lens", ch.lenses.map((l) => [l.id, l.name]), p.catalog?.lens) : null,
    ch.frames.length > 1 ? sel("Quadro", "frame", ch.frames.map((f) => [f.id, f.name]), p.catalog?.frame) : null,
    sel("Filme", "emulsion", emOpts, p.film?.emulsion ?? null),
  ].filter(Boolean))
}
function showEditorPreview() {
  $("#eView").hidden = !E.bitmap
  $("#eCompare").hidden = true
  $("#eAfter").hidden = true
}
$("#eEv").onchange = () => { showEditorPreview(); editorPreview() }
$("#eFlash").onchange = () => { showEditorPreview(); editorPreview() }
$("#eFile").onchange = (e) => { const f = e.target.files[0]; if (f) loadEditorFile(f) }
$("#eAgain").onclick = showEditorPreview
$("#eOther").onclick = pickPhoto
$("#ePick").onclick = pickPhoto
$("#eClose").onclick = () => back()
$("#eSplit").oninput = (e) => $("#eCompare").style.setProperty("--split", `${e.target.value}%`)
$("#eToggle").onclick = () => {
  const on = $("#eCompare").classList.toggle("single")
  $("#eToggle").setAttribute("aria-pressed", String(!on))
  $("#eToggle").textContent = on ? "Antes e depois" : "Só a revelada"
}
/** the original cropped like the engine crops it (cropToFormat), for the side by side */
async function beforeFor(w, h) {
  const src = E.bitmap
  const target = w / h
  let cw = src.width, ch = src.height
  if (cw / ch > target) cw = Math.round(ch * target)
  else ch = Math.round(cw / target)
  const c = new OffscreenCanvas(w, h)
  c.getContext("2d").drawImage(src, (src.width - cw) / 2, (src.height - ch) / 2, cw, ch, 0, 0, w, h)
  return c.convertToBlob({ type: "image/jpeg", quality: 0.9 })
}
$("#eRun").onclick = async () => {
  if (!E.bytes) return
  $("#eRun").disabled = true
  const p = await profile(E.cam)
  const flash = $("#eFlash").checked && Boolean(p.flash?.type && p.flash.type !== "none")
  $("#eStatus").textContent = `Revelando como ${p.film ? p.name : nameOf(E.cam)}…`
  const t0 = performance.now()
  const res = await engine({ type: "render", bytes: E.bytes.slice(), profile: JSON.stringify(p), ev: evArg(editorEv()), flash, maxPixels: MAX_PIXELS })
  $("#eRun").disabled = false
  if (!res.ok) return ($("#eStatus").textContent = `Não foi possível revelar: ${res.error}`)
  const blob = new Blob([res.jpeg], { type: "image/jpeg" })
  const ms = Math.round(performance.now() - t0)
  E.item = await saveDeveloped(blob, E.original, E.cam, res.info, ms, p)
  const i = res.info
  const u = url(blob)
  $("#eResult").src = u
  // SX-70 adds its white frame: the side by side would not line up, show it alone
  const framed = p.format.frame === "sx70"
  $("#eBefore").src = framed ? "" : url(await beforeFor(i.width, i.height))
  $("#eCompare").classList.toggle("single", framed)
  $("#eToggle").hidden = framed
  $("#eToggle").setAttribute("aria-pressed", "true")
  $("#eToggle").textContent = "Só a revelada"
  $("#eCompare").hidden = false
  $("#eView").hidden = true
  $("#eSave").href = u
  $("#eSave").download = `vintage-camera-${p.id}.jpg`
  $("#eAfter").hidden = false
  if (framed) develop($("#eResult"))
  $("#eStatus").textContent = [`Revelada em ${(ms / 1000).toFixed(1).replace(".", ",")} s`, `${i.width}×${i.height}`, p.optics?.lensName && p.film ? p.optics.lensName : null, `ISO ${i.iso}`, `${shutterText(i.shutterS)} s`, `f/${fText(i.fNumber)}`, "guardada na galeria"].filter(Boolean).join(" · ")
}
$("#gateImport").onclick = () => { pickPhoto(); openEditor(null) }

// ── collection: every camera and configuration, to pick one and shoot ──────
const COL_FILTERS = [["all", "Todas"], ["film", "Filme"], ["catalog", "Filme e lente"], ["instant", "Instantânea"], ["digital", "Digital e vídeo"]]
let colFilter = "all"
const colKind = (c) => (c.config ? "catalog" : c.video || c.digital ? "digital" : c.id === "polaroid-sx70" ? "instant" : "film")
function renderCollection() {
  $("#colFilters").replaceChildren(...COL_FILTERS.map(([v, l]) =>
    el("button", { class: "chip", role: "radio", "aria-checked": String(v === colFilter), on: { click: () => { colFilter = v; renderCollection() } } }, l)))
  const list = S.cameras.filter((c) => colFilter === "all" || colKind(c) === colFilter || (colFilter === "film" && colKind(c) === "catalog"))
  $("#colGrid").replaceChildren(...list.map((c) => {
    const i = S.cameras.indexOf(c)
    const cur = c.id === S.cam
    return el("button", { class: "col-card", "aria-current": String(cur), on: { click: async () => { await selectCamera(c.id, { quiet: true }); go("camera", { replace: true }) } } },
      el("span", { class: "n" }, String(i + 1).padStart(2, "0")),
      el("span", { class: "name" }, nameOf(c.id)),
      el("span", { class: "what" }, c.technology ?? ""),
      el("span", { class: "meta" },
        c.decade && c.decade !== "—" ? el("span", {}, decadeOf({ ...c, sub: null })) : null,
        c.filmIso ? el("span", {}, `ISO ${c.filmIso}`) : null,
        cur ? el("span", { class: "sel" }, "Selecionada") : null))
  }))
}
$("#gateCollection").onclick = () => go("colecao")
$("#colClose").onclick = () => back()

// ── Poster Studio: loaded only when it is opened ─────────────────────────────
let studio = null
let studioNow = null // the same, once loaded: Escape cannot wait for a promise
function posterStudio() {
  studio ??= import("./poster.js").then((m) => m.createPoster({
    root: $("#poster"), store, go, back,
    onGallery: setThumb,
    titleOf: (it) => (it.kind === "poster" ? "Pôster" : it.info?.filmName ? it.cameraName : shortOf(it.camera) ?? it.cameraName),
    confirm: (text, yes) => {
      $("#confirmText").textContent = text
      $("#confirm").hidden = false
      $("#confirmNo").focus()
      $("#confirmNo").onclick = () => { $("#confirm").hidden = true }
      $("#confirmYes").onclick = () => { $("#confirm").hidden = true; yes() }
    },
  }))
  // a failed download can be tried again
  studio.catch(() => { studio = null })
  return studio
}
async function showPoster(id) {
  try {
    const p = await posterStudio()
    studioNow = p
    if (route?.name === "poster") await p.show(id)
  } catch (e) {
    console.error(e)
    if (route?.name !== "poster") return
    go("", { replace: true })
    gateStatus("Não foi possível abrir o Poster Studio. Verifique a conexão e tente de novo.")
  }
}
const posterWith = (it) => posterStudio().then((p) => p.withItem(it)).catch(() => { $("#vInfo").textContent = $("#eStatus").textContent = "Não foi possível abrir o Poster Studio. Verifique a conexão e tente de novo." })
$("#gatePoster").onclick = () => { gateStatus(""); go("poster") }
$("#galPoster").onclick = () => go("poster")
$("#ePoster").onclick = () => { if (E.item) posterWith(E.item) }

// ── navigation ───────────────────────────────────────────────────────────────
// One screen at a time, each with its own address: home (no hash), #camera,
// #revelar, #galeria and #foto/<id>. Every move goes through history, so the
// browser's back button, the on-screen back buttons and Escape all do the
// same thing, and no screen is a dead end. history.state.depth counts the
// steps taken inside the app: at 0 "back" goes home instead of leaving.
const SCREENS = { "": "gate", camera: "cam", colecao: "collection", revelar: "editor", galeria: "gallery", foto: "viewer", poster: "poster" }
let route = null
const parseRoute = (h) => {
  const [name, arg] = h.replace(/^#/, "").split("/")
  // the old address of the editor still works
  const n = name === "importar" ? "revelar" : name
  return { name: n in SCREENS ? n : "", arg }
}
function go(hash, { replace = false } = {}) {
  const depth = (history.state?.depth ?? 0) + (replace ? 0 : 1)
  history[replace ? "replaceState" : "pushState"]({ depth }, "", hash ? `#${hash}` : location.pathname + location.search)
  return show(parseRoute(hash))
}
function back() {
  if ((history.state?.depth ?? 0) > 0) history.back()
  else go("", { replace: true })
}
async function show(r) {
  const prev = route
  route = r
  if (prev?.name === "camera" && r.name !== "camera") leaveCamera()
  if (prev?.name === "poster" && r.name !== "poster") studio?.then((p) => p.leave()).catch(() => {})
  if (r.name !== "foto") $("#vStage").replaceChildren()
  for (const [name, id] of Object.entries(SCREENS)) $(`#${id}`).hidden = name !== r.name
  if (r.name === "camera") await enterCamera()
  else if (r.name === "galeria") await renderGallery()
  else if (r.name === "foto") await renderViewer(Number(r.arg))
  else if (r.name === "revelar") enterEditor()
  else if (r.name === "colecao") renderCollection()
  else if (r.name === "poster") await showPoster(r.arg)
  // the browser's own bars follow the screen: black only while capturing
  document.querySelector('meta[name="theme-color"]').content = r.name === "camera" ? "#000000" : "#FFFFFF"
}
addEventListener("popstate", () => show(parseRoute(location.hash)))
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return
  if (!$("#confirm").hidden) { $("#confirm").hidden = true; return }
  if (S.panel) { closePanel(); return }
  if (closeCams()) { $("#camMenu").focus(); return }
  if (route?.name === "poster" && studioNow?.escape()) return
  if (route?.name) { e.preventDefault(); back() }
})

// ── start ────────────────────────────────────────────────────────────────────
$("#openCam").onclick = () => { gateStatus(""); go("camera") }
$("#flip").innerHTML = I.flip
startHome({ canvas: $("#homeBg"), home: $("#gate"), clock: $("#clock"), place: $("#clockPlace") })
startGlass()
try {
  const [cams, cat] = await Promise.all([fetch("cameras.json").then((r) => r.json()), fetch("catalog.json").then((r) => r.json())])
  S.cameras = cams
  S.catalog = cat
} catch {
  gateStatus("Não foi possível carregar a lista de câmeras. Verifique a conexão e recarregue.")
}
if (!look) gateStatus("Este navegador não tem WebGL2: o visor não consegue mostrar o perfil de cada câmera ao vivo. Fotografar e revelar continuam funcionando, sem a prévia filtrada.")
if (!camById(S.cam)) S.cam = "contax-t2"
if (!camById(S.lastStill) || camById(S.lastStill).video) S.lastStill = "contax-t2"
E.cam = S.lastStill
await selectCamera(S.cam, { quiet: true }).catch(() => selectCamera("contax-t2", { quiet: true }))
const last = await store.latest().catch(() => null)
setThumb(last?.thumb ?? null)
const why = support()
if (why) { gateStatus(why); $("#openCam").disabled = true }
// Without WebGL2 the viewfinder shows the camera as it is
if (!look) {
  view.hidden = true
  video.classList.add("raw")
}
// the first screen: the camera is only opened by a tap, unless permission was already given
{
  const first = parseRoute(location.hash)
  let ok = true
  if (first.name === "camera") {
    const st = await navigator.permissions?.query({ name: "camera" }).catch(() => null)
    ok = st?.state === "granted"
    if (!ok) gateStatus("Toque em Câmera para abrir o visor.")
  }
  history.replaceState({ depth: 0 }, "", ok && first.name ? location.hash : location.pathname + location.search)
  await show(ok ? first : { name: "" })
}
