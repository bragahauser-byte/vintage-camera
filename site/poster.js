// Poster Studio — the editor. Choose photos → choose a composition → arrange →
// add text → save. Loaded by camera.js only when #poster is opened, so the
// camera does not carry it.
//
// The rules live in poster-core.js (grid, snapping, compositions), the drawing
// in poster-render.js (preview and export share it), the typefaces in
// poster-fonts.js and the saved projects in poster-store.js. This file is the
// state, the gestures and the panels.
import * as C from "./poster-core.js"
import { loadFonts, FAMILIES, WEIGHT_NAMES, weightsOf, faceOf, cssFamily, describe } from "./poster-fonts.js"
import { drawBoard, exportBoard, layoutText, groundUnder, inkOf, toneOf } from "./poster-render.js"
import { PRINTS, printOf, newPrint, photoWindow } from "./poster-print.js"
import * as db from "./poster-store.js"

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "on") for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f)
    else if (k === "html") e.innerHTML = v
    else if (v === true) e.setAttribute(k, "")
    else if (v !== false && v != null) e.setAttribute(k, v)
  }
  e.append(...kids.flat(3).filter((x) => x != null && x !== false))
  return e
}
const svg = (d, cls = "") => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${d}</svg>`
const I = {
  back: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
  undo: svg('<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.5 5.5 0 0 1 0 11H9"/>'),
  redo: svg('<path d="m16 5 4 4-4 4"/><path d="M20 9H10a5.5 5.5 0 0 0 0 11h5"/>'),
  page: svg('<rect x="6" y="3.5" width="12" height="17"/>'),
  photos: svg('<rect x="3.5" y="5.5" width="17" height="13"/><path d="m4 16 4.5-4.5 4 4 3-3 4.5 4.5"/><circle cx="15.5" cy="9.5" r="1.2"/>'),
  layout: svg('<path d="M4 4h9v10H4zM15.5 4H20v5h-4.500zM15.500 11.500H20V20h-4.500zM4 16.500h9V20H4z"/>'),
  text: svg('<path d="M5 7V4.500h14V7M12 4.500V20M9 20h6"/>'),
  grid: svg('<path d="M4 3.500v17M9.300 3.500v17M14.700 3.500v17M20 3.500v17M4 3.500h16M4 12h16M4 20.500h16"/>'),
  layers: svg('<path d="m12 4 8.500 4.500L12 13 3.500 8.500zM4 12.500l8 4.200 8-4.200M4 16.300l8 4.200 8-4.200"/>'),
  eye: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg('<path d="M4 4l16 16M9.500 5.900A9.600 9.600 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-3 3.700M6 7.500A16.500 16.500 0 0 0 2.500 12S6 18.500 12 18.500a9.500 9.500 0 0 0 4-.9"/>'),
  lock: svg('<rect x="5.500" y="10.500" width="13" height="9.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>'),
  unlock: svg('<rect x="5.500" y="10.500" width="13" height="9.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 6.700-1.400"/>'),
  minus: svg('<path d="M6 12h12"/>'),
  down: svg('<path d="m7 10 5 5 5-5"/>'),
  plus: svg('<path d="M6 12h12M12 6v12"/>'),
}
const TOOLS = [["page", "Página"], ["photos", "Fotos"], ["layout", "Layout"], ["text", "Texto"], ["grid", "Grade"], ["layers", "Camadas"]]
const PREVIEW_SIDE = 1600
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const clone = (o) => JSON.parse(JSON.stringify(o))
const isTouch = matchMedia("(pointer: coarse)").matches
const pct = (v) => `${Math.round(v * 100)}%`
const dmy = (t) => { const d = new Date(t || Date.now()); return [d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, "0")).join(".") + `.${d.getFullYear()}` }

/** app: {root, store (the gallery), go, back, onGallery(thumb), titleOf(item)} */
export function createPoster(app) {
  const { root, store } = app
  let project = null // {id, name, created, updated, format, boards}
  let sel = null // id of the selected layer
  let crop = false // dragging moves the photo inside its frame
  let tool = "photos"
  let open = true // the panel (on a phone it can be folded away)
  let hist = null
  let geo = null
  let scale = 1
  let guides = null // alignment lines while dragging
  const pending = new Map() // projects not saved yet
  const assets = new Map() // id → {id, name, w, h, source, tone, thumb}
  const board = () => project.boards[project.format]
  const layer = (id = sel) => board().layers.find((l) => l.id === id) ?? null
  const images = () => board().layers.filter((l) => l.type === "image")
  const texts = () => board().layers.filter((l) => l.type === "text")
  const photoOf = (id) => assets.get(id)
  const scratch = document.createElement("canvas").getContext("2d")

  // ── page ──────────────────────────────────────────────────────────────────
  const iconBtn = (icon, label, fn, attrs = {}) => el("button", { type: "button", class: "p-ico", "aria-label": label, title: label, html: I[icon], on: { click: fn }, ...attrs })
  const btn = (label, fn, cls = "", attrs = {}) => el("button", { type: "button", class: `btn small ${cls}`, on: { click: fn }, ...attrs }, label)
  const backBtn = (fn) => el("button", { type: "button", class: "btn small p-back", "aria-label": "Voltar", on: { click: fn } }, el("span", { class: "lg__icon", html: I.back }), "Voltar")

  const startGrid = el("div", { class: "gal-grid grid" })
  const startSaved = el("section", { hidden: true }, el("h3", { class: "p-h" }, "Continuar"), startGrid)
  const formatCard = (f, note) => {
    const { W, H, name, ratio } = C.FORMATS[f]
    const g = C.geometry(f, C.defaultGrid(f))
    const cells = Array.from({ length: g.rows * g.cols }, (_, i) => `<rect x="${g.left(i % g.cols)}" y="${g.top(Math.floor(i / g.cols))}" width="${g.colW}" height="${g.rowH}"/>`).join("")
    return el("button", { type: "button", class: "p-format", on: { click: () => create(f) } },
      el("span", { class: "p-format-art", html: `<svg viewBox="-4 -4 ${W + 8} ${H + 8}" aria-hidden="true"><rect class="sheet-edge" width="${W}" height="${H}"/>${cells}</svg>` }),
      el("span", { class: "p-format-name" }, name), el("span", { class: "p-format-note" }, `${ratio}, ${W} × ${H} px`), el("span", { class: "p-format-note" }, note))
  }
  const start = el("div", { class: "sheet p-start" },
    el("header", { class: "sheet-head page" }, backBtn(() => app.back()), el("h2", {}, "Poster Studio"), el("span")),
    el("div", { class: "page" },
      el("p", { class: "p-lead" }, "Suas fotos numa grade suíça, com tipografia, prontas para o Instagram. Escolha o formato para começar."),
      el("div", { class: "p-formats" }, formatCard("story", "Tela cheia"), formatCard("feed", "Post em retrato")),
      startSaved))

  const canvas = el("canvas", { "aria-hidden": "true" })
  const overlay = el("div", { class: "p-guides", "aria-hidden": "true" })
  const box = el("div", { class: "p-sel", hidden: true })
  const emptyMarks = el("div", { class: "p-empties", "aria-hidden": "true" })
  const invite = el("div", { class: "p-invite", hidden: true },
    el("p", {}, "Comece pelas fotos: de uma a sete."),
    el("button", { type: "button", class: "btn primary", on: { click: () => pickFiles() } }, "Escolher fotos"),
    el("button", { type: "button", class: "btn", on: { click: () => pickGallery() } }, "Da galeria do app"))
  const art = el("div", { class: "p-art", tabindex: "0", role: "group", "aria-label": "Pôster" }, canvas, emptyMarks, overlay, box, invite)
  const stage = el("div", { class: "p-stage" }, art)
  const undoB = iconBtn("undo", "Desfazer", () => step(-1))
  const redoB = iconBtn("redo", "Refazer", () => step(1))
  const head = el("p", { class: "p-title" })
  const saved = el("span", { class: "p-saved", role: "status" })
  const panel = el("div", { class: "p-panel", role: "tabpanel", id: "pPanel" })
  const tabs = el("div", { class: "p-tabs", role: "tablist", "aria-label": "Ferramentas" },
    TOOLS.map(([id, name]) => el("button", { type: "button", role: "tab", id: `pt-${id}`, "data-tool": id, "aria-controls": "pPanel", on: { click: () => { if (tool === id && !wide.matches) open = !open; else { open = true; tool = id } if (id !== "photos") setCrop(false); renderPanel(); fit() } } },
      el("span", { html: I[id] }), el("span", {}, name))))
  tabs.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    e.stopPropagation()
    const i = (TOOLS.findIndex(([id]) => id === tool) + d + TOOLS.length) % TOOLS.length
    tool = TOOLS[i][0]
    open = true
    renderPanel()
    fit()
    tabs.children[i].focus()
  })
  const toastBox = el("p", { class: "p-toast", role: "status", "aria-live": "polite" })
  const editor = el("div", { class: "p-edit", hidden: true },
    el("header", { class: "p-head" }, backBtn(() => app.back()), el("div", { class: "p-head-mid" }, head, saved), el("div", { class: "p-head-act" }, undoB, redoB, btn("Salvar", () => openExport(), "primary"))),
    stage, panel, iconBtn("down", "Recolher o painel", () => { open = false; renderPanel(); fit(); tabs.querySelector(`[data-tool=${tool}]`).focus() }, { class: "p-ico p-fold" }), tabs, toastBox)
  const files = el("input", { type: "file", accept: "image/*,.heic,.heif", multiple: true, hidden: true, "aria-label": "Fotos do aparelho" })
  const dialog = el("dialog", { class: "p-dialog" })
  root.append(start, editor, files, dialog)
  const wide = matchMedia("(min-width: 1024px)")
  wide.addEventListener("change", () => { if (project) { open = true; renderPanel(); fit() } })

  let toastTimer = 0
  function toast(msg, ms = 3600) {
    toastBox.textContent = msg
    toastBox.classList.add("on")
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toastBox.classList.remove("on"), ms)
  }

  // ── projects ──────────────────────────────────────────────────────────────
  const newBoard = (format) => ({ format, grid: C.defaultGrid(format), layers: [], layout: null, bg: "#FFFFFF", printGrid: false })
  function newProject(format) {
    const now = Date.now()
    return { id: uid(), name: `Pôster de ${dmy(now)}`, created: now, updated: now, format, boards: { [format]: newBoard(format) }, view: { grid: true, baseline: false, safe: false, snap: true } }
  }
  function create(format, items = []) {
    const p = newProject(format)
    pending.set(p.id, { project: p, items })
    return app.go(`poster/${p.id}`)
  }
  const urls = []
  async function renderStart() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u))
    const list = await db.listProjects().catch(() => [])
    startSaved.hidden = !list.length
    startGrid.replaceChildren(...list.map((p) => {
      const u = p.thumb ? URL.createObjectURL(p.thumb) : ""
      if (u) urls.push(u)
      return el("div", { class: "p-card" },
        el("button", { type: "button", class: "p-card-open", "aria-label": `Abrir ${p.name}`, on: { click: () => app.go(`poster/${p.id}`) } }, u ? el("img", { src: u, alt: "" }) : null),
        el("div", { class: "p-card-cap" }, el("span", {}, p.name, el("small", {}, C.FORMATS[p.format].name)),
          el("button", { type: "button", class: "p-link", "aria-label": `Apagar ${p.name}`, on: { click: () => app.confirm(`Apagar "${p.name}" deste navegador? As fotos da galeria ficam. Não dá para desfazer.`, async () => { await db.removeProject(p.id); await db.sweep(); renderStart() }) } }, "Apagar")))
    }))
  }
  async function openProject(id) {
    const fresh = pending.get(id)
    const p = fresh?.project ?? (await db.getProject(id).catch(() => null))
    if (!p) return app.go("poster", { replace: true })
    pending.delete(id)
    delete p.thumb
    project = p
    sel = null
    crop = false
    // an empty sheet asks for photos by itself: on a phone it gets the whole screen
    open = wide.matches || p.boards[p.format].layers.length > 0
    tool = "photos"
    geo = C.geometry(p.format, board().grid)
    hist = new C.History(state())
    start.hidden = true
    editor.hidden = false
    await loadFonts([400, 700].map((weight) => ({ type: "text", font: "helvetica", weight, text: "Aç" })))
    await Promise.all([...db.assetsOf(p)].map((a) => loadAsset(a).catch(() => null)))
    if (project !== p) return
    setSaved(fresh ? "" : "Salvo neste navegador")
    refresh()
    if (fresh?.items.length) await addItems(fresh.items)
    db.sweep(db.assetsOf(p)).catch(() => {})
  }

  let saveTimer = 0, saving = null
  const narrow = matchMedia("(max-width: 420px)")
  const setSaved = (t) => { saved.textContent = narrow.matches ? t.replace(" neste navegador", "") : t }
  function queueSave() {
    if (!Object.values(project.boards).some((b) => b.layers.length)) return
    setSaved("Salvando…")
    clearTimeout(saveTimer)
    saveTimer = setTimeout(save, 500)
  }
  async function save() {
    clearTimeout(saveTimer)
    saveTimer = 0
    const p = project
    if (!p || !Object.values(p.boards).some((b) => b.layers.length)) return true
    p.updated = Date.now()
    const copy = clone(p)
    saving = (async () => {
      try {
        const c = document.createElement("canvas")
        const { W, H } = C.FORMATS[p.format]
        c.width = 320
        c.height = Math.round((320 * H) / W)
        const ctx = c.getContext("2d")
        ctx.scale(320 / W, 320 / W)
        drawBoard(ctx, copy.boards[copy.format], photoOf)
        copy.thumb = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82))
        await db.saveProject(copy)
        if (project === p && !saveTimer) setSaved("Salvo neste navegador")
        return true
      } catch (e) {
        if (project === p) setSaved("Não foi salvo")
        toast(`Não foi possível salvar o projeto: ${e?.name === "QuotaExceededError" ? "o armazenamento do navegador está cheio" : e?.message ?? e}. Baixe a imagem antes de sair.`, 7000)
        return false
      }
    })()
    return saving
  }
  addEventListener("pagehide", () => { if (project && saveTimer) save() })
  document.addEventListener("visibilitychange", () => { if (document.hidden && project && saveTimer) save() })

  // ── state and history ─────────────────────────────────────────────────────
  const state = () => ({ format: project.format, name: project.name, boards: project.boards })
  function refresh({ keepPanel = false } = {}) {
    geo = C.geometry(project.format, board().grid)
    if (sel && !layer()) { sel = null; crop = false }
    const { name, ratio, W, H } = C.FORMATS[project.format]
    head.textContent = `${name} ${ratio}`
    head.title = `${W} × ${H} px`
    undoB.disabled = !hist.canUndo
    redoB.disabled = !hist.canRedo
    if (!keepPanel) renderPanel()
    fit()
    const p = project
    loadFonts(board().layers).then(() => {
      if (project !== p) return
      // a headline measured before its font arrived is measured again
      const b = board(), before = b.layers.map((l) => l.size).join()
      for (const l of b.layers) if (l.type === "text") fitText(b, l)
      if (b.layers.map((l) => l.size).join() !== before) { hist.amend(state()); queueSave(); if (tool === "layout") renderPanel() }
      draw()
    })
  }
  /** one change: apply, remember for undo, save, redraw. `key` joins a run of
   *  small changes (typing, a slider) in one step. */
  function change(fn, { key = null, keepPanel = false } = {}) {
    fn(board())
    commit(key, keepPanel)
  }
  function commit(key = null, keepPanel = false) {
    if (hist.push(state(), key)) queueSave()
    refresh({ keepPanel })
  }
  function step(d) {
    const s = d < 0 ? hist.undo() : hist.redo()
    if (!s) return
    Object.assign(project, s)
    crop = false
    queueSave()
    refresh()
    toast(d < 0 ? "Desfeito" : "Refeito", 1200)
    // a photo that came back may not be in memory any more
    Promise.all([...db.assetsOf(project)].filter((a) => !assets.has(a)).map((a) => loadAsset(a).catch(() => null))).then(() => draw())
  }

  // ── photos ────────────────────────────────────────────────────────────────
  async function decode(blob) {
    try { return await createImageBitmap(blob, { imageOrientation: "from-image" }) } catch {}
    const u = URL.createObjectURL(blob)
    try {
      const im = new Image()
      im.src = u
      await im.decode()
      if (!im.naturalWidth) throw new Error("vazia")
      const c = document.createElement("canvas")
      c.width = im.naturalWidth
      c.height = im.naturalHeight
      c.getContext("2d").drawImage(im, 0, 0)
      return c
    } finally { URL.revokeObjectURL(u) }
  }
  const isHeic = async (f) => {
    const b = new Uint8Array(await f.slice(4, 12).arrayBuffer())
    const s = String.fromCharCode(...b)
    return s.startsWith("ftyp") && /hei[cfmsx]|hev[cx]|mif1|msf1/.test(s.slice(4))
  }
  function fromHeic(blob) {
    return new Promise((resolve, reject) => {
      const w = new Worker("poster-heic.js")
      const done = (fn, v) => { w.terminate(); fn(v) }
      w.onerror = () => done(reject, new Error("o conversor de HEIC não carregou"))
      w.onmessage = async ({ data }) => {
        if (!data.ok) return done(reject, new Error(data.error))
        const c = document.createElement("canvas")
        c.width = data.w
        c.height = data.h
        c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data.pixels), data.w, data.h), 0, 0)
        c.toBlob((b) => done(b ? resolve : reject, b ?? new Error("sem memória para converter")), "image/jpeg", 0.95)
      }
      blob.arrayBuffer().then((bytes) => w.postMessage({ bytes }, [bytes]))
    })
  }
  /** a photo that could not be stored still works until the page is closed */
  const unsaved = new Map()
  async function keepAsset(rec) {
    try { await db.saveAsset(rec) } catch (e) {
      unsaved.set(rec.id, rec)
      setTimeout(() => toast(`${e?.name === "QuotaExceededError" ? "O armazenamento do navegador está cheio" : "Este navegador não deixou guardar a foto"}: o pôster funciona agora, mas ela some quando a página fechar. Baixe a imagem antes de sair.`, 8000), 0)
    }
  }
  async function blobOf(id) {
    const rec = unsaved.get(id) ?? (await db.getAsset(id))
    if (!rec) return null
    if (rec.blob) return rec.blob
    const it = await store.get(rec.gallery)
    return (rec.part === "original" ? it?.original : it?.blob) ?? null
  }
  /** keeps a working copy no larger than the preview needs; the full photo is
   *  read again only when the poster is exported */
  function remember(id, name, bmp) {
    const w = bmp.width, h = bmp.height
    const k = Math.min(1, PREVIEW_SIDE / Math.max(w, h))
    const c = document.createElement("canvas")
    c.width = Math.max(1, Math.round(w * k))
    c.height = Math.max(1, Math.round(h * k))
    const x = c.getContext("2d")
    x.imageSmoothingQuality = "high"
    x.drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close?.()
    const t = document.createElement("canvas")
    const s = 160 / Math.min(c.width, c.height)
    t.width = Math.round(c.width * s)
    t.height = Math.round(c.height * s)
    t.getContext("2d").drawImage(c, 0, 0, t.width, t.height)
    const a = { id, name, w, h, source: c, tone: toneOf(c), thumb: t.toDataURL("image/jpeg", 0.8) }
    assets.set(id, a)
    return a
  }
  async function loadAsset(id) {
    if (assets.has(id)) return assets.get(id)
    const blob = await blobOf(id)
    if (!blob) return null
    const rec = unsaved.get(id) ?? (await db.getAsset(id))
    return remember(id, rec.name, await decode(blob))
  }
  async function hashOf(blob) {
    const buf = await blob.arrayBuffer()
    if (!crypto.subtle) return uid()
    return [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("")
  }
  /** a file of the device → an asset. The same file twice is stored once. */
  async function assetFromFile(file) {
    let blob = file
    const id = `f:${await hashOf(file)}`
    if (assets.has(id) && (unsaved.has(id) || (await db.getAsset(id)))) return { id, words: wordsOfFile(file) }
    let bmp
    try { bmp = await decode(blob) } catch (e) {
      if (!(await isHeic(file))) throw e
      toast("Convertendo HEIC neste aparelho…", 20000)
      blob = await fromHeic(file)
      bmp = await decode(blob)
    }
    const a = remember(id, file.name, bmp)
    await keepAsset({ id, name: file.name, w: a.w, h: a.h, blob: new Blob([blob], { type: blob.type }) })
    return { id, words: wordsOfFile(file) }
  }
  const wordsOfFile = (f) => ({ title: "Fotografia", support: "Vintage Camera", meta: dmy(f.lastModified || Date.now()) })
  /** a photo of the gallery → an asset that only points to it */
  async function assetFromItem(it, part = "photo") {
    const id = `g:${it.id}:${part}`
    const name = app.titleOf(it)
    if (!assets.has(id)) {
      const a = remember(id, name, await decode(part === "original" ? it.original : it.blob))
      await keepAsset({ id, name, w: a.w, h: a.h, gallery: it.id, part })
    }
    const i = it.info ?? {}
    return { id, words: { title: it.kind === "poster" ? "Fotografia" : name, support: [i.filmName, i.iso && !i.filmName && `ISO ${i.iso}`].filter(Boolean).join("\n") || "Vintage Camera", meta: dmy(it.created) } }
  }
  const room = () => C.MAX_PHOTOS - images().filter((l) => l.asset).length
  let replacing = null
  function pickFiles(replace = null) {
    replacing = replace
    files.multiple = !replace
    files.value = ""
    files.click()
  }
  files.onchange = () => { const list = [...files.files]; if (list.length) addFiles(list, replacing); replacing = null }
  async function addFiles(list, replace = null) {
    const limit = replace ? 1 : room()
    if (limit < 1) return toast("Este pôster já tem sete fotos, o máximo. Remova ou substitua uma.")
    const take = list.slice(0, limit), over = list.length - take.length
    const got = [], bad = []
    toast(take.length > 1 ? `Abrindo ${take.length} fotos…` : "Abrindo a foto…", 20000)
    for (const f of take) { try { got.push(await assetFromFile(f)) } catch { bad.push(f.name) } }
    place(got, replace)
    const msg = [
      bad.length ? `Não deu para abrir ${bad.join(", ")}. Use JPEG, PNG, WebP ou HEIC.` : "",
      over > 0 && !replace ? `Um pôster leva até sete fotos: ${over === 1 ? "uma ficou" : `${over} ficaram`} de fora.` : "",
    ].filter(Boolean).join(" ")
    if (msg) toast(msg, 6000)
    else toastBox.classList.remove("on")
  }
  async function addItems(picks, replace = null) {
    const got = []
    let bad = 0
    for (const { item, part } of picks.slice(0, replace ? 1 : room())) { try { got.push(await assetFromItem(item, part)) } catch { bad++ } }
    place(got, replace)
    if (bad) toast("Uma foto da galeria não abriu.")
  }
  const newImage = (asset) => ({ id: uid(), type: "image", asset, cell: null, free: null, crop: { fit: "fill", zoom: 1, x: 0.5, y: 0.5 }, hidden: false, locked: false })
  /** puts photos on the sheet: first in the empty frames, then as new layers */
  function place(got, replace) {
    if (!got.length || !project) return
    open = true
    if (replace) return change((b) => { const l = b.layers.find((x) => x.id === replace); if (l) { l.asset = got[0].id; l.crop = { ...l.crop, zoom: 1, x: 0.5, y: 0.5 } } })
    change((b) => {
      const first = !b.layers.length
      const added = []
      for (const g of got) {
        const hole = b.layers.find((l) => l.type === "image" && !l.asset)
        if (hole) { hole.asset = g.id; continue }
        const l = newImage(g.id)
        added.push(l)
        // photos stay under the words
        const at = b.layers.findIndex((x) => x.type === "text")
        b.layers.splice(at < 0 ? b.layers.length : at, 0, l)
      }
      if (first || !b.layers.some((l) => l.type === "text") && !b.greeted) starterTexts(b, got[0].words)
      if (first || (added.length && b.layout)) applyLayout(b, nextLayout(b))
      else for (const l of added) l.cell = roomFor(b, l)
      if (added.length === 1 && !first) sel = added[0].id
    })
  }
  function roomFor(b, l) {
    const g = C.geometry(b.format, b.grid)
    const frames = b.layers.filter((x) => x !== l && !x.hidden && (x.cell || x.free)).map((x) => frameIn(g, x))
    return C.freeBlock(g, frames) ?? { c: Math.floor(g.cols / 4), r: Math.floor(g.rows / 4), cs: Math.max(1, Math.floor(g.cols / 2)), rs: Math.max(1, Math.floor(g.rows / 2)), bleed: "" }
  }
  const frameIn = (g, l) => (l.type === "image" ? C.imageFrame(g, l) : layoutText(scratch, l, g).box)

  // ── compositions ──────────────────────────────────────────────────────────
  const makeText = (role, text, cell) => {
    const r = C.ROLES[role]
    return { id: uid(), type: "text", role, text, font: lastFont(), weight: r.weight, size: r.size, auto: role === "title", rows: 1, lh: r.lh, ls: r.ls, align: "left", color: "auto", cell, free: null, hidden: false, locked: false }
  }
  const lastFont = () => (project ? texts().at(-1)?.font : null) ?? "helvetica"
  function starterTexts(b, words) {
    b.greeted = true
    for (const role of ["title", "support", "meta"]) b.layers.push(makeText(role, words[role], { c: 0, cs: 1, k: "top", i: 0 }))
  }
  /** keeps the kind of composition when the number of photos changes */
  function nextLayout(b) {
    const n = b.layers.filter((l) => l.type === "image").length
    const list = C.layoutsFor(n, b.format, b.grid)
    return list.find((l) => l.id === b.layout) ?? list[0]
  }
  function applyLayout(b, lay) {
    const g = C.geometry(b.format, b.grid)
    const imgs = b.layers.filter((l) => l.type === "image"), words = b.layers.filter((l) => l.type === "text")
    imgs.forEach((l, i) => { if (lay.photos[i]) { l.cell = { ...lay.photos[i] }; l.free = null } })
    b.layers = [...imgs, ...words]
    const placed = new Set()
    for (const [role, slot] of Object.entries(lay.text)) {
      const l = words.find((x) => x.role === role)
      if (!l) continue
      l.cell = { ...slot.cell }
      l.free = null
      l.rows = slot.h
      placed.add(l)
      fitText(b, l)
    }
    if (lay.over) calmerEnd(b, g, words)
    // words without a place in this composition go to an empty block, if there is one
    if (!lay.over) for (const l of words) {
      if (placed.has(l) || l.free) continue
      const f = frameIn(g, l)
      const others = b.layers.filter((x) => x !== l && !x.hidden).map((x) => frameIn(g, x))
      if (!others.some((o) => o.x < f.x + f.w && f.x < o.x + o.w && o.y < f.y + f.h && f.y < o.y + o.h)) continue
      const free = C.freeBlock(g, others)
      if (free) l.cell = { c: free.c, cs: Math.min(l.cell.cs, free.cs), k: "top", i: free.r }
    }
    b.layout = lay.id
  }
  /** over a full-page photo the headline goes to the calmer end, top or bottom,
   *  and the small texts beside it */
  function calmerEnd(b, g, words) {
    const title = words.find((l) => l.role === "title")
    if (!title) return
    const [first, last] = b.format === "story" ? [1, b.grid.rows - 2] : [0, b.grid.rows - 1]
    const at = (l, k, off = 0) => { l.cell = { ...l.cell, k, i: k === "top" ? first + off : last - off } }
    const busy = (k) => { at(title, k); return groundUnder(b, g, b.layers.indexOf(title), layoutText(scratch, title, g).box, photoOf).busy }
    const top = busy("top") < busy("bottom")
    at(title, top ? "top" : "bottom")
    // the small texts go with it, one module further in: they need the calm more
    const rows = Math.ceil(layoutText(scratch, title, g).box.h / (g.rowH + g.g))
    for (const l of words) if (["support", "meta"].includes(l.role)) at(l, top ? "top" : "bottom", rows)
  }
  /** the headline grows until it fills its place, until the user picks a size */
  function fitText(b, l) {
    if (!l.auto || l.free) return
    const g = C.geometry(b.format, b.grid)
    const { w } = C.textColumn(g, l)
    const h = l.rows * g.rowH + (l.rows - 1) * g.g
    l.size = C.fitSize((size) => { const t = layoutText(scratch, l, g, { size }); return { width: t.ink, height: t.box.h } }, w, h)
  }
  function setCount(n) {
    change((b) => {
      const imgs = () => b.layers.filter((l) => l.type === "image")
      const first = !b.layers.length
      while (imgs().length < n) b.layers.splice(imgs().length ? b.layers.lastIndexOf(imgs().at(-1)) + 1 : 0, 0, newImage(null))
      let lost = 0
      while (imgs().length > n) {
        const l = [...imgs()].reverse().find((x) => !x.asset) ?? imgs().at(-1)
        if (l.asset) lost++
        b.layers.splice(b.layers.indexOf(l), 1)
      }
      if (first) starterTexts(b, { title: "Fotografia", support: "Vintage Camera", meta: dmy(Date.now()) })
      applyLayout(b, nextLayout(b))
      if (lost) toast(`${lost === 1 ? "Uma foto saiu" : `${lost} fotos saíram`} do pôster. Desfazer traz de volta.`)
    })
  }

  // ── formats and grid ──────────────────────────────────────────────────────
  /** the same poster on another sheet: recomposed, never cropped */
  function derive(from, format) {
    const b = { ...clone(from), format }
    b.grid = { ...from.grid, rows: C.defaultGrid(format).rows }
    const g0 = C.geometry(from.format, from.grid), g1 = C.geometry(format, b.grid)
    for (const l of b.layers) {
      if (l.free) {
        const f = C.scaleFrame({ h: 0, ...l.free }, g0, g1)
        // text keeps its size, a photo keeps the shape of its frame
        l.free = l.type === "text" ? { x: f.x, y: f.y, w: f.w } : { ...l.free, x: f.x, y: clamp(f.y, 0, Math.max(0, g1.H - l.free.h)) }
      } else l.cell = C.regridCell(g0, g1, l)
    }
    if (b.layout) applyLayout(b, nextLayout(b))
    return b
  }
  function setFormat(f) {
    if (f === project.format) return
    const from = board()
    project.boards[f] ??= from.layers.length ? derive(from, f) : newBoard(f)
    project.format = f
    sel = null
    crop = false
    commit()
  }
  function setGrid(patch, opts) {
    change((b) => {
      const g0 = C.geometry(b.format, b.grid)
      b.grid = { ...b.grid, ...patch }
      const g1 = C.geometry(b.format, b.grid)
      const recount = g0.cols !== g1.cols || g0.rows !== g1.rows
      const same = b.layout && recount ? C.layoutsFor(images().length, b.format, b.grid) : []
      if (recount && b.layout && same.length) applyLayout(b, same.find((l) => l.id === b.layout) ?? same[0])
      else for (const l of b.layers) if (!l.free && (recount || l.cell.k === "base")) l.cell = C.regridCell(g0, g1, l)
      for (const l of b.layers) if (l.type === "text") fitText(b, l)
    }, opts)
  }

  // ── drawing ───────────────────────────────────────────────────────────────
  let raf = 0
  const draw = () => { raf ||= requestAnimationFrame(() => { raf = 0; paint() }) }
  function fit() {
    if (!project || editor.hidden) return
    editor.classList.toggle("folded", !open)
    const { W, H } = C.FORMATS[project.format]
    const pad = wide.matches ? 32 : 12
    const aw = stage.clientWidth - pad * 2, ah = stage.clientHeight - pad * 2
    if (aw <= 0 || ah <= 0) return
    let s = Math.min(aw / W, ah / H)
    // on a phone the sheet never shrinks below what can be read: it scrolls
    if (!wide.matches) s = Math.max(s, Math.min(aw, 420) * 0.62 / W)
    scale = s
    art.style.width = `${Math.round(W * s)}px`
    art.style.height = `${Math.round(H * s)}px`
    renderGuides()
    draw()
    if (sel) showSelected()
  }
  // in the next frame: resizing the sheet inside the callback would call it again
  new ResizeObserver(() => requestAnimationFrame(fit)).observe(stage)
  function showSelected() {
    const l = layer()
    if (!l || stage.scrollHeight <= stage.clientHeight + 1 || drag) return
    const f = frameIn(geo, l), top = art.offsetTop + f.y * scale, h = f.h * scale
    if (top < stage.scrollTop || top + Math.min(h, stage.clientHeight) > stage.scrollTop + stage.clientHeight) stage.scrollTop = top - Math.max(12, (stage.clientHeight - h) / 2)
  }
  function paint() {
    if (!project || editor.hidden) return
    const { W, H, name, ratio } = C.FORMATS[project.format]
    const k = Math.min(1.5, scale * Math.min(3, devicePixelRatio || 1))
    const w = Math.round(W * k), h = Math.round(H * k)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const ctx = canvas.getContext("2d")
    ctx.setTransform(w / W, 0, 0, h / H, 0, 0)
    drawBoard(ctx, board(), photoOf)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const at = (f) => `left:${(f.x / W) * 100}%;top:${(f.y / H) * 100}%;width:${(f.w / W) * 100}%;height:${(f.h / H) * 100}%`
    emptyMarks.replaceChildren(...images().filter((l) => !l.hidden && !photoOf(l.asset)).map((l) => el("span", { style: at(C.imageFrame(geo, l)) })))
    const l = layer()
    box.hidden = !l || l.hidden
    if (l && !l.hidden) {
      const f = frameIn(geo, l)
      box.style.cssText = at(f)
      box.className = `p-sel ${l.type}${l.locked ? " locked" : ""}${crop ? " crop" : ""}${f.w * scale < 88 ? " thin" : ""}${f.h * scale < 88 ? " low" : ""}`
      const key = l.locked || crop ? "" : l.type
      if (box.dataset.k !== key) {
        box.dataset.k = key
        box.replaceChildren(...(key === "image" ? ["nw", "n", "ne", "e", "se", "s", "sw", "w"] : key === "text" ? ["w", "e", "se"] : []).map((h) => el("i", { "data-h": h })))
      }
    }
    invite.hidden = board().layers.length > 0
    art.setAttribute("aria-label", `Pôster ${name} ${ratio}: ${images().length} fotos, ${texts().length} textos. ${l ? `Selecionado: ${nameOf(l)}.` : "Nada selecionado."}`)
    const live = overlay.querySelector(".p-live")
    if (live) live.innerHTML = guides ?? ""
  }
  function renderGuides() {
    const v = project.view, { W, H } = C.FORMATS[project.format]
    const ln = (x1, y1, x2, y2, c) => `<line class="${c}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`
    let s = ""
    if (v.baseline) for (let i = 0; i <= geo.lines; i++) { const y = geo.m + i * geo.base; s += ln(geo.m, y, W - geo.m, y, "base") }
    if (v.grid) {
      for (let c = 0; c < geo.cols; c++) {
        s += `<rect class="col" x="${geo.left(c)}" y="0" width="${geo.colW}" height="${H}"/>`
        s += ln(geo.left(c), 0, geo.left(c), H, "mod") + ln(geo.right(c), 0, geo.right(c), H, "mod")
      }
      for (let r = 0; r < geo.rows; r++) s += ln(0, geo.top(r), W, geo.top(r), "mod") + ln(0, geo.foot(r), W, geo.foot(r), "mod")
      s += `<rect class="margin" x="${geo.m}" y="${geo.m}" width="${W - 2 * geo.m}" height="${H - 2 * geo.m}"/>`
    }
    if (v.safe) {
      const [t, b, side] = project.format === "story" ? [250, 250, 0] : [0, 0, project.format === "feed" ? (W - H * 0.75) / 2 : 0]
      if (t) s += `<rect class="safe" width="${W}" height="${t}"/><rect class="safe" y="${H - b}" width="${W}" height="${b}"/>`
      if (side) s += `<rect class="safe" width="${side}" height="${H}"/><rect class="safe" x="${W - side}" width="${side}" height="${H}"/>`
    }
    overlay.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}<g class="p-live"></g></svg>`
  }
  function alignGuides(f, text) {
    const { W, H } = geo
    const v = (x) => `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`, h = (y) => `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`
    guides = v(f.x) + v(f.x + f.w) + (text ? h(f.y) + h(f.y + f.h) : h(f.y) + h(f.y + f.h))
  }

  // ── selection and gestures ────────────────────────────────────────────────
  const nameOf = (l) => (l.type === "image" ? (l.asset ? assets.get(l.asset)?.name ?? "Foto" : "Quadro vazio") : l.text.split("\n").join(" ").slice(0, 40) || C.ROLES[l.role].name)
  function select(id, { panelToo = true } = {}) {
    if (id !== sel) crop = false
    sel = id
    if (panelToo) {
      const l = layer()
      if (l && tool !== "layers") { tool = l.type === "image" ? "photos" : "text"; open = true }
      renderPanel()
      fit()
    } else draw()
  }
  function setCrop(on) { const l = layer(); crop = Boolean(on && l?.type === "image" && l.asset && !l.locked); draw() }
  const point = (e) => { const r = art.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale } }
  const inside = (f, p, m = 0) => p.x >= f.x - m && p.x <= f.x + f.w + m && p.y >= f.y - m && p.y <= f.y + f.h + m
  function hit(p) {
    const slack = (isTouch ? 10 : 3) / scale
    const list = board().layers.filter((l) => !l.hidden && !l.locked && inside(frameIn(geo, l), p, l.type === "text" ? slack : 0)).reverse()
    const top = list[0] ?? null
    // what is selected keeps the finger, unless there are words on top of it
    return top?.type !== "text" && list.some((l) => l.id === sel) ? layer() : top
  }
  let drag = null
  let tap = { id: null, t: 0 }
  const touches = new Map()
  art.addEventListener("pointerdown", (e) => {
    if (e.button || e.target.closest(".p-invite")) return
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const p = point(e)
    if (touches.size === 2) {
      const l = layer()
      if (drag?.moved && drag.kind !== "pan") restore()
      drag = null
      if (l?.type === "image" && l.asset && !l.locked) {
        const [a, b] = [...touches.values()]
        drag = { kind: "pinch", l, d: Math.hypot(a.x - b.x, a.y - b.y), zoom: l.crop.zoom, moved: false }
      }
      return
    }
    if (touches.size > 2) return
    art.focus({ preventScroll: true })
    const h = e.target.dataset?.h
    const l = h ? layer() : hit(p)
    if (crop && l?.id !== sel) setCrop(false)
    // a mouse drag must not select the page's text; focus was already given
    e.preventDefault()
    try { art.setPointerCapture(e.pointerId) } catch {}
    if (!l) {
      drag = { kind: "pan", y: e.clientY, top: stage.scrollTop, moved: false }
      return
    }
    const was = sel
    if (l.id !== sel) select(l.id, { panelToo: false })
    drag = { kind: h ? "size" : crop ? "crop" : "move", h, l, p, was, from: clone(l), moved: false, sx: e.clientX, sy: e.clientY }
    drag.frame = l.type === "image" ? C.imageFrame(geo, l) : null
    drag.text = l.type === "text" ? layoutText(scratch, l, geo) : null
  })
  function restore() { if (drag?.from) Object.assign(drag.l, clone(drag.from)); guides = null; draw() }
  art.addEventListener("pointermove", (e) => {
    if (!touches.has(e.pointerId) || !drag) return
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (drag.kind === "pinch") {
      const [a, b] = [...touches.values()]
      if (!b) return
      drag.moved = true
      drag.l.crop.zoom = clamp((drag.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, drag.d), 1, 5)
      return draw()
    }
    if (drag.kind === "pan") {
      if (Math.abs(e.clientY - drag.y) > 4) drag.moved = true
      stage.scrollTop = drag.top - (e.clientY - drag.y)
      return
    }
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < (isTouch ? 8 : 4)) return
    drag.moved = true
    const p = point(e), dx = p.x - drag.p.x, dy = p.y - drag.p.y
    const { l, from } = drag
    if (drag.kind === "crop") {
      const a = assets.get(l.asset)
      l.crop = C.panCrop(a, photoWindow(drag.frame, l), from.crop, dx, dy)
      return draw()
    }
    const free = !project.view.snap || e.altKey
    if (l.type === "image") {
      const f = { ...drag.frame }
      if (drag.kind === "move") { f.x += dx; f.y += dy } else {
        const min = 24
        if (drag.h.includes("w")) { const x = Math.min(f.x + dx, f.x + f.w - min); f.w += f.x - x; f.x = x }
        if (drag.h.includes("e")) f.w = Math.max(min, f.w + dx)
        if (drag.h.includes("n")) { const y = Math.min(f.y + dy, f.y + f.h - min); f.h += f.y - y; f.y = y }
        if (drag.h.includes("s")) f.h = Math.max(min, f.h + dy)
      }
      if (free) l.free = f
      else { l.cell = drag.kind === "move" && from.cell && !from.free ? C.moveImage(geo, from.cell, f) : C.snapImage(geo, f); l.free = null }
      alignGuides(C.imageFrame(geo, l))
    } else {
      const t = drag.text
      if (drag.h === "se") {
        // the corner scales the type; the column follows
        l.auto = false
        l.size = Math.round(clamp(from.size * Math.max(0.1, 1 + (dx + dy) / (t.box.w + t.box.h)), 14, 700))
      } else {
        let { x, w } = t.box
        if (drag.h === "w") { const nx = Math.min(x + dx, x + w - 40); w += x - nx; x = nx } else if (drag.h === "e") w = Math.max(40, w + dx)
        else x += dx
        const my = drag.h ? 0 : dy
        if (free) l.free = { x, y: t.box.y + my, w }
        else if (drag.h) {
          const s = C.snapImage(geo, { x, w, y: geo.m, h: 1 })
          l.cell = { ...(from.free ? C.snapText(geo, { x, w, top: t.box.y, first: t.first, last: t.last }) : from.cell), c: s.c, cs: s.cs }
          l.free = null
        } else { l.cell = C.snapText(geo, { x, w, top: t.box.y + my, first: t.first + my, last: t.last + my }, from.free ? null : from.cell.cs); l.free = null }
        if (drag.h) fitText(board(), l)
      }
      alignGuides(layoutText(scratch, l, geo).box, true)
    }
    draw()
  })
  function release(e) {
    if (!touches.delete(e.pointerId)) return
    const d = drag
    if (!d) return
    if (d.kind === "pinch") { if (touches.size) return; drag = null; if (d.moved) commit("pinch"); return }
    drag = null
    guides = null
    if (e.type === "pointercancel") { drag = d; restore(); drag = null; return }
    if (d.kind === "pan") { if (!d.moved) select(null); return }
    if (d.moved) {
      if (d.kind !== "crop") board().layout = null
      if (d.was !== d.l.id && tool !== "layers") { tool = d.l.type === "image" ? "photos" : "text" }
      return commit()
    }
    const now = Date.now(), twice = tap.id === d.l.id && now - tap.t < 380
    tap = { id: d.l.id, t: twice ? 0 : now }
    if (d.was !== d.l.id || !open) select(d.l.id)
    if (twice) {
      if (d.l.type === "text") { tool = "text"; open = true; renderPanel(); fit(); panel.querySelector("textarea")?.focus(); panel.querySelector("textarea")?.select() }
      else if (d.l.asset) { setCrop(!crop); renderPanel(); if (crop) toast("Arraste a foto dentro do quadro. Toque duas vezes para terminar.") }
      else pickFiles(d.l.id)
    }
    draw()
  }
  art.addEventListener("pointerup", release)
  art.addEventListener("pointercancel", release)
  art.addEventListener("wheel", (e) => {
    const l = layer()
    if (!crop || !l) return
    e.preventDefault()
    l.crop.zoom = clamp(l.crop.zoom * Math.exp(-e.deltaY / 600), 1, 5)
    commit("wheel", true)
  }, { passive: false })
  stage.addEventListener("pointerdown", (e) => { if (e.target === stage) select(null) })
  for (const ev of ["dragenter", "dragover"]) stage.addEventListener(ev, (e) => { if (![...e.dataTransfer.types].includes("Files")) return; e.preventDefault(); stage.classList.add("drop") })
  stage.addEventListener("dragleave", (e) => { if (!stage.contains(e.relatedTarget)) stage.classList.remove("drop") })
  stage.addEventListener("drop", (e) => { e.preventDefault(); stage.classList.remove("drop"); if (e.dataTransfer.files.length) addFiles([...e.dataTransfer.files]) })

  /** arrows: one module (photos) or one column and one line (words); with Shift, the size */
  function nudge(dx, dy, size) {
    const l = layer()
    if (!l || l.locked) return
    if (crop) return change(() => { l.crop.x = clamp(l.crop.x - dx * 0.05, 0, 1); l.crop.y = clamp(l.crop.y - dy * 0.05, 0, 1) }, { key: "crop-keys", keepPanel: true })
    change((b) => {
      b.layout = null
      if (l.free) { const s = geo.base / 2; if (size) { l.free.w = Math.max(40, l.free.w + dx * s); if (l.free.h) l.free.h = Math.max(24, l.free.h + dy * s) } else { l.free.x += dx * s; l.free.y += dy * s } return }
      const c = l.cell
      if (size) {
        c.cs = clamp(c.cs + dx, 1, geo.cols - c.c)
        if (l.type === "image") { c.rs = clamp(c.rs + dy, 1, geo.rows - c.r); c.bleed = keepBleed(c) } else fitText(b, l)
        return
      }
      c.c = clamp(c.c + dx, 0, geo.cols - c.cs)
      if (l.type === "image") { c.r = clamp(c.r + dy, 0, geo.rows - c.rs); c.bleed = keepBleed(c) }
      else if (dy) {
        const t = layoutText(scratch, l, geo)
        l.cell = { ...c, k: "base", i: clamp(Math.round((t.first - geo.m) / geo.base) + dy, 0, geo.lines) }
      }
    }, { key: `nudge${size}`, keepPanel: true })
  }
  const edges = (c) => ({ l: c.c === 0, r: c.c + c.cs === geo.cols, t: c.r === 0, b: c.r + c.rs === geo.rows })
  const keepBleed = (c) => [...c.bleed].filter((e) => edges(c)[e]).join("")
  function removeLayer(id = sel) {
    const l = layer(id)
    if (!l) return
    change((b) => {
      b.layers = b.layers.filter((x) => x.id !== id)
      if (sel === id) { sel = null; crop = false }
      if (l.type === "image" && b.layout && b.layers.some((x) => x.type === "image")) applyLayout(b, nextLayout(b))
    })
    toast(`${l.type === "image" ? "Foto removida" : "Texto removido"}. Desfazer traz de volta.`, 2400)
  }
  function duplicate(id = sel) {
    const l = layer(id)
    if (!l) return
    if (l.type === "image" && images().length >= C.MAX_PHOTOS) return toast("Este pôster já tem sete fotos, o máximo.")
    change((b) => {
      const n = { ...clone(l), id: uid(), locked: false }
      b.layers.splice(b.layers.indexOf(l) + 1, 0, n)
      if (l.type === "image" && b.layout) applyLayout(b, nextLayout(b))
      else if (l.type === "image") { n.free = null; n.cell = roomFor(b, n) }
      else if (n.free) n.free.y += geo.base * 2
      else {
        const t = layoutText(scratch, l, geo)
        n.auto = false
        n.role = l.role === "title" ? "headline" : l.role
        n.cell = { ...n.cell, k: "base", i: clamp(Math.round((t.last + t.pitch - geo.m) / geo.base), 0, geo.lines) }
      }
      sel = n.id
    })
  }
  const reorder = (id, d) => change((b) => { const i = b.layers.findIndex((l) => l.id === id), j = i + d; if (j < 0 || j >= b.layers.length) return; [b.layers[i], b.layers[j]] = [b.layers[j], b.layers[i]] })
  /** swaps two photos between their frames */
  const swap = (d) => change(() => { const list = images(), i = list.findIndex((l) => l.id === sel), o = list[i + d]; if (!o) return; const a = list[i]; [a.asset, o.asset] = [o.asset, a.asset]; [a.crop, o.crop] = [o.crop, a.crop]; [a.print, o.print] = [o.print, a.print]; sel = o.id })

  // ── photographic treatment ────────────────────────────────────────────────
  // Only a property of the layer: the photo itself is never touched.
  const setPrint = (l, preset) => { if (preset) l.print = { ...(l.print ?? newPrint(l.id)), preset }; else delete l.print }
  const printAll = (preset) => change((b) => { for (const l of b.layers) if (l.type === "image" && !l.locked) setPrint(l, preset) })
  function treatment(l) {
    const all = images().filter((x) => !x.locked), cur = l && printOf(l)?.preset
    const last = images().map(printOf).filter(Boolean).at(-1)?.preset
    const every = all.length > 0 && all.every((x) => printOf(x) && (!cur || printOf(x).preset === cur))
    return group("Tratamento fotográfico",
      l ? seg("Tratamento fotográfico", [["", "Original"], ["print", "Foto revelada"]], cur ? "print" : "", (v) => change(() => setPrint(l, v ? cur ?? last ?? "standard" : null))) : null,
      cur ? el("div", { class: "p-field" }, el("span", {}, "Contorno do negativo"), seg("Contorno do negativo", Object.entries(PRINTS).map(([k, p]) => [k, p.name]), cur, (v) => change(() => setPrint(l, v)))) : null,
      !l || all.length > 1 ? row(
        link("Revelar todas as fotos", () => { printAll(cur ?? last ?? "standard"); toast("Todas as fotos ganharam a borda de foto revelada. Desfazer volta.", 2400) }, { disabled: every || !all.length }),
        link("Todas ao original", () => printAll(null), { disabled: !all.some(printOf) })) : null)
  }

  // ── background ────────────────────────────────────────────────────────────
  const inks = (b) => new Map(b.layers.flatMap((l, i) => (l.type === "text" && !l.hidden && l.text ? [[l, inkOf(b, geo, i, layoutText(scratch, l, geo).box, photoOf)]] : [])))
  /** only the paper changes. Words in automatic ink would turn over with it, so
   *  they keep the colour they had: changing it is up to the person */
  function setGround(b, hex) {
    const before = inks(b)
    b.bg = hex
    for (const [l, ink] of inks(b)) if (ink !== before.get(l)) l.color = before.get(l)
  }
  const lostWords = (b) => b.layers.filter((l, i) => l.type === "text" && !l.hidden && !l.locked && l.text && l.color !== "auto" && C.contrast(C.luminance(l.color), groundUnder(b, geo, i, layoutText(scratch, l, geo).box, photoOf).l) < 1.6)

  document.addEventListener("keydown", (e) => {
    if (root.hidden || !project || editor.hidden || dialog.open) return
    const typing = e.target.closest("input:not([type=range]):not([type=checkbox]), textarea, select")
    const mod = e.ctrlKey || e.metaKey
    if (mod && !typing && e.key.toLowerCase() === "z") { e.preventDefault(); return step(e.shiftKey ? 1 : -1) }
    if (mod && !typing && e.key.toLowerCase() === "y") { e.preventDefault(); return step(1) }
    if (mod && !typing && e.key.toLowerCase() === "d" && sel) { e.preventDefault(); return duplicate() }
    if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); return save().then((ok) => ok && toast("Projeto salvo neste navegador.", 1800)) }
    if (typing || (e.target !== art && e.target !== document.body)) return
    if (e.key === "Delete" || e.key === "Backspace") { if (sel && !layer().locked) { e.preventDefault(); removeLayer() } return }
    if (e.key === "Enter" && sel) {
      e.preventDefault()
      if (layer().type === "text") return panel.querySelector("textarea")?.focus()
      setCrop(!crop)
      return renderPanel()
    }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (d && sel) { e.preventDefault(); nudge(...d, e.shiftKey) }
    // next and previous element, for whoever has no pointer
    if (e.key === "]" || e.key === "[") { const v = board().layers.filter((l) => !l.hidden); if (v.length) select(v[(v.findIndex((l) => l.id === sel) + (e.key === "]" ? 1 : -1) + v.length * 2) % v.length].id) }
  })

  // ── controls ──────────────────────────────────────────────────────────────
  const group = (title, ...kids) => el("section", { class: "p-group" }, title ? el("h3", { class: "p-h" }, title) : null, kids)
  const seg = (label, options, cur, on) => el("div", { class: "seg", role: "group", "aria-label": label }, options.map(([v, l]) => el("button", { type: "button", "aria-pressed": String(v === cur), on: { click: () => on(v) } }, l)))
  /** live while dragging (no undo step), one step when released */
  const slider = (label, { min, max, step = 1, value, text = (v) => v, live, key }) => {
    const out = el("output", {}, text(value))
    const input = el("input", { type: "range", min, max, step, value, "aria-label": label, "aria-valuetext": text(value), on: {
      input: () => { const v = Number(input.value); out.textContent = text(v); input.setAttribute("aria-valuetext", text(v)); live(v); geo = C.geometry(project.format, board().grid); renderGuides(); draw() },
      change: () => commit(key, true),
    } })
    return el("label", { class: "p-slider" }, el("span", {}, label), input, out)
  }
  const stepper = (label, value, on, { min, max, unit = "" }) => el("div", { class: "p-stepper", role: "group", "aria-label": label }, el("span", {}, label),
    iconBtn("minus", `Diminuir: ${label}`, () => on(value - 1), { disabled: value <= min }), el("output", {}, `${value}${unit}`), iconBtn("plus", `Aumentar: ${label}`, () => on(value + 1), { disabled: value >= max }))
  const check = (label, on, fn) => el("label", { class: "p-check" }, el("input", { type: "checkbox", checked: on, on: { change: (e) => fn(e.target.checked) } }), el("span", {}, label))
  function swatches(label, list, cur, on) {
    const custom = cur && cur !== "auto" && !list.some(([c]) => c === cur)
    const pick = el("input", { type: "color", value: custom ? cur : "#888888", "aria-label": `${label}: outra cor`, on: { input: (e) => on(e.target.value.toUpperCase(), true), change: () => commit("color") } })
    return el("div", { class: "p-swatches", role: "group", "aria-label": label },
      list.map(([c, n]) => el("button", { type: "button", class: `p-sw${c === "auto" ? " auto" : ""}`, style: c === "auto" ? null : `--c:${c}`, "aria-pressed": String(c === cur), "aria-label": n, title: n, on: { click: () => on(c) } }, c === "auto" ? "A" : null)),
      el("span", { class: `p-sw custom${custom ? " on" : ""}`, style: custom ? `--c:${cur}` : null, title: "Outra cor" }, pick))
  }
  const row = (...kids) => el("div", { class: "p-row" }, kids)
  const link = (label, fn, attrs = {}) => el("button", { type: "button", class: "p-link", on: { click: fn }, ...attrs }, label)
  const note = (t) => el("p", { class: "p-note" }, t)
  const POS = [["no alto, à esquerda", 0, 0], ["no alto, ao centro", 1, 0], ["no alto, à direita", 2, 0], ["no meio, à esquerda", 0, 1], ["no centro", 1, 1], ["no meio, à direita", 2, 1], ["embaixo, à esquerda", 0, 2], ["embaixo, ao centro", 1, 2], ["embaixo, à direita", 2, 2]]
  function position(l) {
    return el("div", { class: "p-pos", role: "group", "aria-label": "Posição na página" }, POS.map(([name, x, y]) => el("button", { type: "button", "aria-label": `Pôr ${name}`, title: `Pôr ${name}`, on: { click: () => change((b) => {
      b.layout = null
      if (l.free) l.cell = l.type === "image" ? C.snapImage(geo, l.free) : C.snapText(geo, { ...layoutText(scratch, l, geo).box, top: l.free.y, first: l.free.y, last: l.free.y })
      l.free = null
      const c = l.cell
      c.c = Math.round(((geo.cols - c.cs) * x) / 2)
      if (l.type === "image") { c.r = Math.round(((geo.rows - c.rs) * y) / 2); c.bleed = keepBleed(c) }
      else if (y === 1) { const t = layoutText(scratch, l, geo); l.cell = { ...c, k: "base", i: Math.round(((geo.H - (t.last - t.first)) / 2 - geo.m) / geo.base) } }
      else l.cell = { ...c, k: y ? "bottom" : "top", i: y ? geo.rows - 1 : 0 }
    }) } })))
  }
  const layerActions = (l) => row(link("Duplicar", () => duplicate(l.id)), link("Para a frente", () => reorder(l.id, 1), { disabled: board().layers.at(-1) === l }), link("Para trás", () => reorder(l.id, -1), { disabled: board().layers[0] === l }), link("Remover", () => removeLayer(l.id), { class: "p-link danger" }))

  const PANELS = {
    page() {
      const b = board(), f = project.format, feed = f !== "story"
      const others = Object.keys(project.boards).filter((k) => k !== f && project.boards[k].layers.length)
      const label = (k) => `${C.FORMATS[k].name} ${C.FORMATS[k].ratio}`
      return [
        group("Formato", seg("Formato", [["story", "Story"], ["feed", "Feed"]], feed ? "feed" : "story", (v) => setFormat(v === "story" ? "story" : project.boards.feed34 && !project.boards.feed ? "feed34" : "feed")),
          feed ? seg("Proporção do Feed", [["feed", "4:5"], ["feed34", "3:4"]], f, setFormat) : null,
          note(`${geo.W} × ${geo.H} px. Cada formato tem a sua própria composição: mexer em um não muda o outro.`),
          others.length ? link(`Refazer a partir do ${label(others[0])}`, () => { project.boards[f] = derive(project.boards[others[0]], f); sel = null; commit(); toast(`Recomposto a partir do ${label(others[0])}. Desfazer volta.`) }) : null),
        group("Fundo",
          el("div", { class: "p-bases", role: "group", "aria-label": "Fundo" }, C.BASES.map(([c, n]) => el("button", { type: "button", "aria-pressed": String(b.bg === c), on: { click: () => change((k) => setGround(k, c)) } }, el("i", { style: `--c:${c}` }), n))),
          lostWords(b).length ? el("div", {}, note("Há texto quase da cor do fundo. As cores do pôster não mudam sozinhas."), link("Ajustar a cor dos textos", () => change((k) => { for (const l of lostWords(k)) l.color = "auto" }))) : null,
          el("div", { class: "p-field" }, el("span", {}, "Outras cores"), swatches("Outras cores de fundo", C.PAPERS, C.BASES.some(([c]) => c === b.bg) ? null : b.bg, (c, live) => { setGround(b, c); if (live) draw(); else commit() }))),
        group("Guias", check(f === "story" ? "Áreas que o Instagram cobre" : "Recorte da grade do perfil", project.view.safe, (v) => { project.view.safe = v; queueSave(); renderGuides(); draw() }),
          note(f === "story" ? "Aproximado: 250 px em cima e embaixo. É só um guia e nunca sai na imagem." : f === "feed" ? "O perfil mostra os posts em 3:4 e corta um pouco dos lados. É só um guia." : "Em 3:4 o perfil mostra o post inteiro.")),
        group("Projeto", el("label", { class: "p-field" }, el("span", {}, "Nome"), el("input", { type: "text", value: project.name, maxlength: 80, on: { input: (e) => { project.name = e.target.value || "Pôster"; if (hist.push(state(), "name")) queueSave() } } })),
          row(btn("Salvar projeto", async () => { if (!b.layers.length) return toast("O pôster ainda está vazio."); if (await save()) toast("Projeto salvo neste navegador.", 2000) }), btn("Recomeçar", resetBoard, "", { disabled: !b.layers.length }))),
      ]
    },
    photos() {
      const list = images(), l = layer()?.type === "image" ? layer() : null
      const full = room() < 1
      const strip = el("div", { class: "p-strip" }, list.map((x, i) => {
        const a = photoOf(x.asset)
        return el("button", { type: "button", class: "p-thumb", "aria-pressed": String(x.id === sel), "aria-label": `Foto ${i + 1}: ${nameOf(x)}`, on: { click: () => select(x.id) } }, a ? el("img", { src: a.thumb, alt: "" }) : null, el("span", {}, i + 1))
      }))
      const out = [group(`Fotos, ${list.filter((x) => x.asset).length} de ${C.MAX_PHOTOS}`, list.length ? strip : null,
        row(btn("Do aparelho", () => pickFiles(), "", { disabled: full }), btn("Da galeria", () => pickGallery(), "", { disabled: full })),
        full ? note("Sete fotos é o máximo de um pôster. Remova ou substitua uma para trocar.") : null)]
      if (!l) return [...out, list.length ? note("Toque em uma foto para enquadrar, mover ou trocar.") : null, list.length ? treatment(null) : null]
      const i = list.indexOf(l)
      out.push(group(nameOf(l),
        row(btn(l.asset ? "Substituir" : "Do aparelho", () => pickFiles(l.id)), btn(l.asset ? "Pela galeria" : "Da galeria", () => pickGallery(l.id))),
        row(link("Trocar com a anterior", () => swap(-1), { disabled: i === 0 }), link("Trocar com a próxima", () => swap(1), { disabled: i === list.length - 1 }))))
      if (l.locked) return [...out, note("Camada travada. Destrave em Camadas para mexer.")]
      if (l.asset) out.push(treatment(l), group("Enquadramento",
        seg("Encaixe", [["fill", "Preencher"], ["fit", "Foto inteira"]], l.crop.fit, (v) => change(() => { l.crop.fit = v; l.crop.zoom = 1 })),
        check("Arrastar a foto dentro do quadro", crop, (v) => { setCrop(v); if (v && !wide.matches) art.focus() }),
        slider("Zoom", { min: 1, max: 5, step: 0.01, value: l.crop.zoom, text: pct, key: "zoom", live: (v) => { l.crop.zoom = v } }),
        slider("Horizontal", { min: 0, max: 1, step: 0.01, value: 1 - l.crop.x, text: pct, key: "cx", live: (v) => { l.crop.x = 1 - v } }),
        slider("Vertical", { min: 0, max: 1, step: 0.01, value: 1 - l.crop.y, text: pct, key: "cy", live: (v) => { l.crop.y = 1 - v } })))
      const c = l.free ? null : l.cell
      const size = (k, start, max) => (v) => change((b) => { b.layout = null; c[k] = v; c[start] = Math.min(c[start], max - v); c.bleed = keepBleed(c) })
      const touching = c && Object.entries(edges(c)).filter(([, v]) => v).map(([k]) => k)
      out.push(group("Lugar na grade",
        el("div", { class: "p-place" }, position(l), el("div", {}, c ? [stepper("Colunas", c.cs, size("cs", "c", geo.cols), { min: 1, max: geo.cols }), stepper("Módulos", c.rs, size("rs", "r", geo.rows), { min: 1, max: geo.rows })] : btn("Encaixar na grade", () => change((b) => { b.layout = null; l.cell = C.snapImage(geo, l.free); l.free = null })))),
        touching?.length ? check("Passar da margem até a borda do papel", c.bleed.length > 0, (v) => change((b) => { b.layout = null; c.bleed = v ? touching.join("") : "" })) : null,
        layerActions(l)))
      return out
    },
    layout() {
      const b = board(), n = images().length
      const out = [group("Quantas fotos", el("div", { class: "seg p-count", role: "group", "aria-label": "Quantas fotos" }, Array.from({ length: C.MAX_PHOTOS }, (_, i) => el("button", { type: "button", "aria-pressed": String(n === i + 1), "aria-label": `${i + 1} ${i ? "fotos" : "foto"}`, on: { click: () => setCount(i + 1) } }, i + 1))))]
      if (!n) return [...out, note("Escolha um número para ver as composições. Os quadros vazios esperam as fotos.")]
      out.push(group("Composições", el("div", { class: "p-layouts" }, C.layoutsFor(n, b.format, b.grid).map((lay) => {
        const c = el("canvas", { width: 216, height: Math.round((216 * geo.H) / geo.W), "aria-hidden": "true" })
        const t = clone(b)
        applyLayout(t, lay)
        const x = c.getContext("2d")
        x.scale(216 / geo.W, 216 / geo.W)
        drawBoard(x, t, photoOf)
        x.fillStyle = "rgba(142,142,147,0.35)"
        for (const l of t.layers) if (l.type === "image" && !photoOf(l.asset)) { const f = C.imageFrame(geo, l); x.fillRect(f.x, f.y, f.w, f.h) }
        return el("button", { type: "button", class: "p-layout", "aria-pressed": String(b.layout === lay.id), on: { click: () => { crop = false; change((k) => applyLayout(k, lay)) } } }, c, el("span", {}, lay.name))
      })), b.layout ? null : note("Você moveu elementos: esta composição é sua. Escolher uma da lista reposiciona tudo.")))
      return out
    },
    text() {
      const l = layer()?.type === "text" ? layer() : null
      const add = group(l ? "Outro texto" : "Adicionar texto", el("div", { class: "p-roles" }, Object.entries(C.ROLES).map(([id, r]) => el("button", { type: "button", on: { click: () => addText(id) } }, r.name))))
      if (!l) return [add, texts().length ? note("Toque em um texto do pôster para editar.") : null]
      if (l.locked) return [group(nameOf(l), note("Camada travada. Destrave em Camadas para mexer.")), add]
      const area = el("textarea", { rows: Math.min(5, Math.max(2, l.text.split("\n").length)), "aria-label": "Texto", spellcheck: "true", on: { input: () => { l.text = area.value; fitText(board(), l); commit("type", true); const s = panel.querySelector("[data-src]"); if (s) s.textContent = describe(l.font, l.weight, l.text) } } })
      area.value = l.text
      const c = l.free ? null : l.cell
      const face = faceOf(l.font, l.weight)
      const set = (fn, o) => change((b) => { fn(); fitText(b, l) }, o)
      return [
        group(C.ROLES[l.role].name, area),
        group("Fonte", el("div", { class: "p-fonts", role: "group", "aria-label": "Fonte" }, Object.entries(FAMILIES).map(([id, f]) => el("button", { type: "button", "aria-pressed": String(id === l.font), style: `font-family:${cssFamily(id).replace(/"/g, "'")}`, on: { click: () => set(() => { l.font = id }) } }, el("b", { "aria-hidden": "true" }, "Rg"), el("span", {}, f.name)))),
          el("p", { class: "p-note", "data-src": true }, describe(l.font, l.weight, l.text)),
          el("div", { class: "seg", role: "group", "aria-label": "Peso" }, weightsOf(l.font).map((w) => el("button", { type: "button", "aria-pressed": String(w === face), on: { click: () => set(() => { l.weight = w.weight }) } }, WEIGHT_NAMES[w.weight] ?? w.weight)))),
        group("Tamanho e espaço",
          slider("Tamanho", { min: 16, max: 560, value: l.size, text: (v) => `${v} px`, key: "size", live: (v) => { l.size = v; l.auto = false } }),
          l.role === "title" && !l.auto && !l.free ? link("Ajustar ao espaço", () => set(() => { l.auto = true })) : null,
          slider("Entrelinha", { min: 0.7, max: 2, step: 0.05, value: l.lh, text: pct, key: "lh", live: (v) => { l.lh = v; fitText(board(), l) } }),
          slider("Entreletra", { min: -0.1, max: 0.4, step: 0.005, value: l.ls, text: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`, key: "ls", live: (v) => { l.ls = v; fitText(board(), l) } })),
        group("Alinhamento", seg("Alinhamento", [["left", "Esquerda"], ["center", "Centro"], ["right", "Direita"]], l.align, (v) => change(() => { l.align = v }))),
        group("Cor", swatches("Cor do texto", [["auto", "Automática: preto ou branco, o que ler melhor"], ...C.INKS], l.color, (c2, live) => { l.color = c2; if (live) draw(); else commit() })),
        group("Lugar na grade",
          el("div", { class: "p-place" }, position(l), el("div", {}, c ? stepper("Colunas", c.cs, (v) => change((b) => { b.layout = null; c.cs = v; c.c = Math.min(c.c, geo.cols - v); fitText(b, l) }), { min: 1, max: geo.cols }) : btn("Encaixar na grade", () => change((b) => { const t = layoutText(scratch, l, geo); b.layout = null; l.cell = C.snapText(geo, { ...t.box, top: t.box.y, first: t.first, last: t.last }); l.free = null })))),
          layerActions(l)),
        add,
      ]
    },
    grid() {
      const b = board(), g = b.grid, v = project.view
      const view = (k) => (on) => { v[k] = on; queueSave(); renderGuides(); draw() }
      const [m, gu, ba] = ["margin", "gutter", "baseline"].map((k) => C.GRID_LIMITS[k])
      const live = (k) => (val) => { g[k] = val; for (const l of b.layers) if (l.type === "text") fitText(b, l) }
      return [
        group("Colunas", seg("Colunas", [[3, "3"], [4, "4"], [6, "6"]], g.cols, (c) => setGrid({ cols: c }))),
        group("Mostrar", check("Colunas e módulos", v.grid, view("grid")), check("Linhas de base", v.baseline, view("baseline")), check("Encaixar na grade ao mover", v.snap, (on) => { v.snap = on; queueSave() })),
        el("details", { class: "p-group p-adv", open: advanced, on: { toggle: (e) => { advanced = e.target.open } } }, el("summary", { class: "p-h" }, "Ajustes avançados"),
          stepper("Módulos na altura", g.rows, (r) => setGrid({ rows: r }), { min: C.GRID_LIMITS.rows[0], max: C.GRID_LIMITS.rows[1] }),
          slider("Margem", { min: m[0], max: m[1], value: g.margin, text: (x) => `${x} px`, key: "margin", live: live("margin") }),
          slider("Calha", { min: gu[0], max: gu[1], value: g.gutter, text: (x) => `${x} px`, key: "gutter", live: live("gutter") }),
          slider("Linha de base", { min: ba[0], max: ba[1], value: g.baseline, text: (x) => `${x} px`, key: "baseline", live: live("baseline") }),
          note(`A base se ajusta para caber um número inteiro de linhas em cada módulo: agora ${geo.base.toFixed(1).replace(".", ",")} px.`),
          check("Imprimir a grade no pôster", b.printGrid, (on) => change((x) => { x.printGrid = on })),
          link("Voltar à grade padrão", () => setGrid(C.defaultGrid(b.format)))),
      ]
    },
    layers() {
      const list = [...board().layers].reverse()
      if (!list.length) return [note("As fotos e os textos do pôster aparecem aqui.")]
      return [group("Da frente para trás", el("ul", { class: "p-layers" }, list.map((l) => el("li", { class: `${l.id === sel ? "on" : ""}${l.hidden ? " off" : ""}` },
        el("button", { type: "button", class: "p-layer", "aria-pressed": String(l.id === sel), on: { click: () => select(l.id) } }, l.type === "image" ? (photoOf(l.asset) ? el("img", { src: photoOf(l.asset).thumb, alt: "" }) : el("i")) : el("i", { html: I.text }), el("span", {}, nameOf(l))),
        iconBtn(l.hidden ? "eyeOff" : "eye", l.hidden ? `Mostrar ${nameOf(l)}` : `Esconder ${nameOf(l)}`, () => change(() => { l.hidden = !l.hidden })),
        iconBtn(l.locked ? "lock" : "unlock", l.locked ? `Destravar ${nameOf(l)}` : `Travar ${nameOf(l)}`, () => change(() => { l.locked = !l.locked; crop = false })),
        l.id === sel ? layerActions(l) : null))))]
    },
  }
  let advanced = false
  let shown = ""
  function renderPanel() {
    if (!project) return
    const top = shown === tool + sel ? panel.scrollTop : 0
    shown = tool + sel
    // keep the keyboard where it was when the same panel is rebuilt
    const focus = panel.contains(document.activeElement) ? document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent : null
    panel.replaceChildren(...PANELS[tool]().flat().filter(Boolean))
    panel.setAttribute("aria-labelledby", `pt-${tool}`)
    panel.hidden = !open
    panel.scrollTop = top
    if (focus) [...panel.querySelectorAll("button, input, summary")].find((x) => (x.getAttribute("aria-label") ?? x.textContent) === focus)?.focus({ preventScroll: true })
    for (const t of tabs.children) { const on = t.dataset.tool === tool; t.setAttribute("aria-selected", String(on && open)); t.tabIndex = on ? 0 : -1 }
  }
  function addText(role) {
    change((b) => {
      const r = C.ROLES[role]
      const l = makeText(role, r.sample, { c: 0, cs: Math.max(1, Math.round(geo.cols * r.cols)), k: "top", i: 0 })
      const slot = b.layout && !texts().some((t) => t.role === role) ? nextLayout(b).text[role] : null
      if (slot) { l.cell = { ...slot.cell }; l.rows = slot.h } else {
        const free = C.freeBlock(geo, b.layers.filter((x) => !x.hidden).map((x) => frameIn(geo, x)))
        const top = b.format === "story" ? 1 : 0
        l.cell = free ? { c: free.c, cs: Math.min(l.cell.cs, free.cs), k: "top", i: free.r } : { ...l.cell, i: top }
        l.rows = free?.rs ?? 2
        // a large style must fit the block it was given
        const { w } = C.textColumn(geo, l)
        for (const s of [...C.SCALE].reverse()) { if (s > r.size) continue; l.size = s; if (layoutText(scratch, l, geo).ink <= w) break }
      }
      b.layers.push(l)
      fitText(b, l)
      sel = l.id
      tool = "text"
    })
    const a = panel.querySelector("textarea")
    a?.focus()
    a?.select()
  }
  function resetBoard() {
    change((b) => {
      b.grid = C.defaultGrid(b.format)
      b.bg = "#FFFFFF"
      b.printGrid = false
      for (const l of b.layers) {
        l.hidden = l.locked = false
        l.free = null
        if (l.type === "image") { l.crop = { fit: "fill", zoom: 1, x: 0.5, y: 0.5 }; delete l.print }
        else { const r = C.ROLES[l.role]; Object.assign(l, { size: r.size, weight: r.weight, lh: r.lh, ls: r.ls, align: "left", color: "auto", auto: l.role === "title", cell: l.cell ?? { c: 0, cs: 1, k: "top", i: 0 } }) }
      }
      b.layout = null
      sel = null
      if (images().length) applyLayout(b, nextLayout(b))
      else for (const l of b.layers) l.cell = C.regridCell(geo, C.geometry(b.format, b.grid), l)
    })
    toast("Composição recomeçada com as mesmas fotos e textos. Desfazer volta.")
  }

  // ── dialogs ───────────────────────────────────────────────────────────────
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close() })
  const dialogUrls = []
  dialog.addEventListener("close", () => { dialogUrls.splice(0).forEach((u) => URL.revokeObjectURL(u)); dialog.replaceChildren(); exportJob++ })
  const dialogHead = (t) => el("header", { class: "p-dialog-head" }, el("h2", {}, t), btn("Fechar", () => dialog.close()))
  async function pickGallery(replace = null) {
    const items = (await store.list().catch(() => [])).filter((i) => i.kind !== "video")
    const limit = replace ? 1 : room()
    let part = "photo"
    const chosen = new Map()
    const grid = el("div", { class: "p-pick" })
    const ok = btn("Usar", () => { dialog.close(); addItems([...chosen.values()], replace) }, "primary", { disabled: true })
    const count = el("p", { class: "p-note" }, limit === 1 ? "Escolha uma foto." : `Escolha até ${limit} fotos.`)
    const fill = () => {
      const list = items.filter((i) => part === "photo" || i.original)
      grid.replaceChildren(...list.map((it) => {
        const key = `${it.id}:${part}`
        const u = URL.createObjectURL(it.thumb)
        dialogUrls.push(u)
        return el("button", { type: "button", "aria-pressed": String(chosen.has(key)), "aria-label": `${app.titleOf(it)}, ${dmy(it.created)}`, on: { click: (e) => {
          if (chosen.has(key)) chosen.delete(key)
          else if (limit === 1) { chosen.clear(); chosen.set(key, { item: it, part }); for (const x of grid.children) x.setAttribute("aria-pressed", "false") }
          else if (chosen.size >= limit) { count.textContent = `Só cabem mais ${limit}: um pôster leva até sete fotos.`; return } else chosen.set(key, { item: it, part })
          e.currentTarget.setAttribute("aria-pressed", String(chosen.has(key)))
          ok.disabled = !chosen.size
          count.textContent = chosen.size ? `${chosen.size} ${chosen.size > 1 ? "escolhidas" : "escolhida"}` : limit === 1 ? "Escolha uma foto." : `Escolha até ${limit} fotos.`
        } } }, el("img", { src: u, alt: "", loading: "lazy" }), el("span", {}, app.titleOf(it)))
      }))
      if (!list.length) grid.replaceChildren(note("Nenhuma foto na galeria ainda. Fotografe, revele uma foto ou escolha do aparelho."))
    }
    const which = () => seg("Versão", [["photo", "Reveladas"], ["original", "Originais"]], part, (v) => { part = v; holder.replaceChildren(which()); fill() })
    const holder = el("div", {}, items.some((i) => i.original) ? which() : null)
    fill()
    dialog.className = "p-dialog tall"
    dialog.replaceChildren(dialogHead("Galeria do Vintage Camera"), holder, grid, el("footer", { class: "p-dialog-foot" }, count, ok))
    dialog.showModal()
  }

  /** the photo at its own size, for the export; closed as soon as it is drawn */
  async function fullPhoto(id) {
    const a = await loadAsset(id)
    if (!a) return null
    if (a.source.width === a.w) return a
    const bmp = await decode(await blobOf(id))
    return { source: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close?.() }
  }
  let exportJob = 0
  let exportType = "image/png"
  function openExport() {
    if (!board().layers.some((l) => !l.hidden && (l.type === "text" || l.asset))) return toast("O pôster ainda está vazio. Comece escolhendo uma foto.")
    crop = false
    const { W, H, name, ratio } = C.FORMATS[project.format]
    const preview = el("div", { class: "p-out-art", style: `aspect-ratio:${W}/${H}` })
    const info = el("p", { class: "p-out-info", role: "status" }, "Preparando a imagem…")
    const actions = el("div", { class: "p-out-actions" })
    const holes = images().filter((l) => !l.hidden && !photoOf(l.asset)).length
    const kinds = () => seg("Arquivo", [["image/png", "PNG"], ["image/jpeg", "JPEG"]], exportType, (t) => { exportType = t; kindBox.replaceChildren(kinds()); run() })
    const kindBox = el("div", {}, kinds())
    async function run() {
      const job = ++exportJob
      info.textContent = "Preparando a imagem…"
      actions.setAttribute("aria-busy", "true")
      actions.querySelectorAll("button").forEach((b) => { b.disabled = true })
      try {
        const okFonts = await loadFonts(board().layers)
        const b = clone(board())
        const out = await exportBoard(b, photoOf, fullPhoto, exportType)
        if (job !== exportJob) return
        const u = URL.createObjectURL(out.blob)
        dialogUrls.push(u)
        preview.replaceChildren(el("img", { src: u, alt: "Pôster pronto" }))
        const slug = (texts().find((t) => t.role === "title")?.text ?? "poster").normalize("NFD").replace(/[^\w\s-]/g, "").trim().toLowerCase().replace(/\s+/g, "-").slice(0, 32) || "poster"
        const file = new File([out.blob], `vintage-camera-${slug}-${project.format === "story" ? "story" : "feed"}.${exportType === "image/png" ? "png" : "jpg"}`, { type: exportType })
        const base = `${name} ${ratio}, ${out.w} × ${out.h} px, ${(out.blob.size / 1e6).toFixed(1).replace(".", ",")} MB.`
        const extra = `${holes ? ` ${holes === 1 ? "O quadro vazio não aparece" : "Os quadros vazios não aparecem"} na imagem.` : ""}${okFonts ? "" : " Uma fonte não carregou: confira o texto antes de publicar."}`
        info.textContent = base + extra
        ready(file, out)
      } catch (e) {
        if (job !== exportJob) return
        info.textContent = `Não foi possível gerar a imagem: ${e?.message ?? e}. O projeto continua salvo.`
        actions.replaceChildren(btn("Tentar de novo", run))
      } finally { actions.removeAttribute("aria-busy") }
    }
    function ready(file, out) {
      const tell = el("p", { class: "p-note", role: "status" })
      const can = Boolean(navigator.share && navigator.canShare?.({ files: [file] }))
      // the file is ready before the tap, so share() runs inside the gesture:
      // Safari refuses it after any waiting
      const share = () => navigator.share({ files: [file] }).then(
        () => { tell.textContent = "O sistema recebeu a imagem. Ela está nas suas fotos se você escolheu Salvar Imagem, Fotos ou Galeria." },
        (e) => { tell.textContent = e?.name === "AbortError" ? "Nada foi salvo: a folha do sistema foi fechada. O pôster continua aqui." : "O sistema não abriu a folha de compartilhamento. Use Baixar imagem." })
      const download = () => {
        const u = URL.createObjectURL(file)
        const a = el("a", { href: u, download: file.name })
        document.body.append(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(u), 60000)
        tell.textContent = "O download começou. O arquivo fica na pasta de downloads do navegador."
      }
      const keep = async (e) => {
        const b = e.currentTarget
        b.disabled = true
        try {
          const thumb = await store.thumbOf(out.canvas, out.w, out.h)
          await store.add({ kind: "poster", camera: "poster", cameraName: "Pôster", blob: out.blob, thumb, project: project.id, info: { width: out.w, height: out.h, format: `${name} ${ratio}`, title: project.name } })
          app.onGallery(thumb)
          tell.textContent = "Guardado na Galeria do Vintage Camera, neste navegador."
        } catch (err) { b.disabled = false; tell.textContent = `Não foi possível guardar: ${err?.message ?? err}` }
      }
      const big = (label, sub, fn, primary) => el("div", { class: "p-out" }, el("button", { type: "button", class: `btn wide${primary ? " primary" : ""}`, on: { click: fn } }, label), el("p", { class: "p-note" }, sub))
      const phone = isTouch && can
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
      actions.replaceChildren(...[
        phone ? big("Salvar na galeria", ios ? "Abre a folha do iPhone: toque em Salvar Imagem e ela vai para Fotos." : "Abre a folha do sistema: escolha Fotos ou Galeria. Se não aparecer, use Baixar imagem.", share, true) : null,
        big("Baixar imagem", phone ? "Salva como arquivo, na pasta de downloads." : isTouch ? "Este navegador não entrega a imagem direto à galeria do aparelho. O arquivo fica nos downloads." : "Salva o arquivo na pasta de downloads.", download, !phone),
        big("Guardar na Galeria do Vintage Camera", "Uma cópia dentro do app, só neste navegador.", keep, false),
        !phone && can ? big("Compartilhar", "Abre a folha de compartilhamento do sistema.", share, false) : null,
        tell].filter(Boolean))
    }
    dialog.className = "p-dialog out"
    dialog.replaceChildren(dialogHead("Salvar o pôster"), el("div", { class: "p-out-body" }, preview, el("div", { class: "p-out-side" }, kindBox, note("PNG para pôsteres com tipografia. JPEG para arquivos menores, com muita foto."), info, actions)))
    dialog.showModal()
    run()
  }

  // the keyboard of the phone covers the page instead of resizing it
  const vv = window.visualViewport
  const onVV = () => { if (!root.hidden) editor.style.setProperty("--kb", `${Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop))}px`) }
  vv?.addEventListener("resize", onVV)
  vv?.addEventListener("scroll", onVV)

  return {
    async show(id) {
      if (project && project.id !== id) await this.leave()
      if (id) return openProject(id)
      editor.hidden = true
      start.hidden = false
      return renderStart()
    },
    async leave() {
      if (dialog.open) dialog.close()
      if (project && saveTimer) await save()
      else await saving
      project = null
      sel = null
      // photos are heavy: none stays in memory while the camera is in use
      assets.clear()
      canvas.width = canvas.height = 1
      editor.hidden = true
    },
    /** Escape: closes the smallest open thing. true when it was handled here */
    escape() {
      if (dialog.open) return true
      if (!project) return false
      if (crop) { setCrop(false); renderPanel(); return true }
      if (sel) { select(null); art.focus({ preventScroll: true }); return true }
      return false
    },
    /** a new poster that already has this photo of the gallery */
    withItem: (item) => create("story", [{ item, part: "photo" }]),
    hasProject: async (id) => Boolean(id && (await db.getProject(id).catch(() => null))),
  }
}

/** before a photo leaves the gallery: posters that use it keep their own copy */
export async function keepForPosters(item) {
  for (const [part, blob] of [["photo", item.blob], ["original", item.original]]) {
    const rec = await db.getAsset(`g:${item.id}:${part}`)
    if (rec && !rec.blob && blob) await db.saveAsset({ ...rec, gallery: null, blob })
  }
}
