// Poster Studio — draws a poster on a canvas. The preview and the exported
// file go through this same code, in the same units (pixels of the export), so
// what is on screen is what is saved. Guides, handles and empty frames are not
// drawn here: they live in the page, over the canvas.
import { geometry, imageFrame, textColumn, luminance, inkOn, inkOnPhoto } from "./poster-core.js"
import { cssFont } from "./poster-fonts.js"
import { placePhoto, contours, PAPER } from "./poster-print.js"

const segments = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("pt-BR", { granularity: "grapheme" }) : null
const glyphs = (s) => (segments ? [...segments.segment(s)].map((x) => x.segment) : [...s])

/** x of every glyph with tracking. The kerning of the font is kept: each
 *  position comes from the measure of the whole line up to there. */
function track(ctx, text, ls) {
  const parts = glyphs(text)
  let s = ""
  const xs = parts.map((g, i) => { const x = s ? ctx.measureText(s + g).width - ctx.measureText(g).width : 0; s += g; return x + i * ls })
  return { parts, xs, width: ctx.measureText(text).width + Math.max(0, parts.length - 1) * ls }
}
const widthOf = (ctx, text, ls) => ctx.measureText(text).width + Math.max(0, glyphs(text).length - 1) * ls

/** breaks and places the lines of a text layer.
 *  → {lines: [{text, x, y}], box: {x, y, w, h}, first, last, size, pitch, ls, font, ink} */
export function layoutText(ctx, layer, geo, { size = layer.size, snap = !layer.free } = {}) {
  const font = cssFont(layer.font, layer.weight, size)
  ctx.font = font
  ctx.textBaseline = "alphabetic"
  ctx.textAlign = "left"
  const ls = layer.ls * size
  const { x, w } = textColumn(geo, layer)
  // on the grid, lines are spaced in half steps of the baseline, so blocks of
  // different sizes meet again every other line
  const step = geo.base / 2
  const pitch = snap ? Math.max(1, Math.round((size * layer.lh) / step)) * step : size * layer.lh
  const lines = []
  for (const para of layer.text.split("\n")) {
    let line = ""
    for (const word of para.split(/ +/)) {
      const next = line ? `${line} ${word}` : word
      if (line && widthOf(ctx, next, ls) > w + 0.5) { lines.push(line); line = word } else line = next
    }
    lines.push(line)
  }
  const cap = ctx.measureText("H").actualBoundingBoxAscent
  const drop = (lines.length - 1) * pitch
  const c = layer.cell
  const first = layer.free ? layer.free.y + cap : c.k === "top" ? geo.top(c.i) + cap : c.k === "bottom" ? geo.foot(c.i) - drop : geo.m + c.i * geo.base
  let ink = 0
  const placed = lines.map((text, i) => {
    const width = widthOf(ctx, text, ls)
    ink = Math.max(ink, width)
    // the first letter touches the column: its own side bearing is taken out,
    // which shows on large type
    const m = ctx.measureText(text)
    const lead = text ? m.actualBoundingBoxLeft : 0
    const trail = text ? m.width - m.actualBoundingBoxRight : 0
    const lx = layer.align === "right" ? x + w - width + trail : layer.align === "center" ? x + (w - width) / 2 : x + lead
    return { text, x: lx, y: first + i * pitch }
  })
  return { lines: placed, box: { x, y: first - cap, w, h: cap + drop }, first, last: first + drop, size, pitch, ls, font, ink, cap }
}

/** the tone behind a box: paper, and the photos drawn before the text.
 *  → {l: average luminance, photo: share of the box over a photo, busy: how much it varies} */
export function groundUnder(board, geo, index, box, photoOf) {
  const paper = luminance(board.bg)
  const area = Math.max(1, box.w * box.h)
  let ground = paper, photo = 0, busy = 0
  for (const l of board.layers.slice(0, index)) {
    if (l.type !== "image" || l.hidden || !l.asset) continue
    const p = photoOf(l.asset)
    if (!p?.tone) continue
    const { shot: r, paper: sheet } = placePhoto(p, imageFrame(geo, l), l)
    if (sheet) {
      const w = Math.min(box.x + box.w, sheet.x + sheet.w) - Math.max(box.x, sheet.x), h = Math.min(box.y + box.h, sheet.y + sheet.h) - Math.max(box.y, sheet.y)
      if (w > 0 && h > 0) { const k = (w * h) / area; ground = ground * (1 - k) + luminance(PAPER.mean) * k; photo *= 1 - k }
    }
    const x0 = Math.max(box.x, r.dx), x1 = Math.min(box.x + box.w, r.dx + r.dw)
    const y0 = Math.max(box.y, r.dy), y1 = Math.min(box.y + box.h, r.dy + r.dh)
    if (x1 <= x0 || y1 <= y0) continue
    const n = p.tone.n
    const u = (v) => Math.min(n - 1, Math.max(0, Math.floor(v * n)))
    const a0 = u((r.sx + ((x0 - r.dx) / r.dw) * r.sw) / p.w), a1 = u((r.sx + ((x1 - r.dx) / r.dw) * r.sw) / p.w)
    const b0 = u((r.sy + ((y0 - r.dy) / r.dh) * r.sh) / p.h), b1 = u((r.sy + ((y1 - r.dy) / r.dh) * r.sh) / p.h)
    let sum = 0, sq = 0, count = 0
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const v = p.tone.data[b * n + a]; sum += v; sq += v * v; count++ }
    const k = ((x1 - x0) * (y1 - y0)) / area
    ground = ground * (1 - k) + (sum / count) * k
    photo = photo * (1 - k) + k
    busy = Math.max(busy, Math.sqrt(Math.max(0, sq / count - (sum / count) ** 2)))
  }
  return { l: ground, photo, busy }
}

/** average luminance of the photo on an n × n raster (for the automatic ink) */
export function toneOf(source, n = 24) {
  const c = document.createElement("canvas")
  c.width = c.height = n
  const ctx = c.getContext("2d", { willReadFrequently: true })
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(source, 0, 0, n, n)
  const d = ctx.getImageData(0, 0, n, n).data
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  return { n, data: Float32Array.from({ length: n * n }, (_, i) => 0.2126 * f(d[i * 4]) + 0.7152 * f(d[i * 4 + 1]) + 0.0722 * f(d[i * 4 + 2])) }
}

/** shrinks in halves: one big jump makes fine texture shimmer in some browsers */
function drawFine(ctx, src, sx, sy, sw, sh, dx, dy, dw, dh) {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  let cur = src, w = sw, h = sh, x = sx, y = sy
  while (w / dw > 2 && h / dh > 2) {
    const nw = Math.max(Math.ceil(dw), Math.round(w / 2)), nh = Math.max(Math.ceil(dh), Math.round(h / 2))
    const c = document.createElement("canvas")
    c.width = nw
    c.height = nh
    const t = c.getContext("2d")
    t.imageSmoothingQuality = "high"
    t.drawImage(cur, x, y, w, h, 0, 0, nw, nh)
    cur = c
    x = y = 0
    w = nw
    h = nh
  }
  ctx.drawImage(cur, x, y, w, h, dx, dy, dw, dh)
}

// The edge of a print depends only on its size and seed, so a print that only
// moves, or does not change at all, is not worked out again.
const edges = new Map()
function edgeOf(p) {
  const at = (v) => v.toFixed(2)
  const { edge, shot, paper } = p
  const key = [p.print.preset, p.print.seed, p.unit, paper.w, paper.h, edge.x - paper.x, shot.dx - paper.x, shot.dw].map((v) => (typeof v === "number" ? at(v) : v)).join()
  let e = edges.get(key)
  if (!e) {
    const x = paper.x, y = paper.y
    const c = contours({ ...p, edge: { ...edge, x: edge.x - x, y: edge.y - y }, shot: { ...shot, dx: shot.dx - x, dy: shot.dy - y } })
    const path = (points, into = new Path2D(), close = true) => { points.forEach(([a, b], i) => (i ? into.lineTo(a, b) : into.moveTo(a, b))); if (close) into.closePath(); return into }
    const light = new Path2D()
    for (const side of c.light) path(side, light, false)
    e = { outer: path(c.outer), ring: path(c.inner, path(c.outer)), inner: path(c.inner), light }
    if (edges.size > 60) edges.delete(edges.keys().next().value)
  } else edges.delete(key)
  edges.set(key, e)
  return e
}
/** paper, the light that leaked on it, and the black of the film */
function drawPaper(ctx, p, e) {
  const { w, h } = p.paper, u = p.unit
  const tone = ctx.createLinearGradient(0, 0, w, h)
  tone.addColorStop(0, PAPER.light)
  tone.addColorStop(1, PAPER.dark)
  ctx.fillStyle = tone
  const r = u * 0.0025
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.arcTo(w, 0, w, h, r)
  ctx.arcTo(w, h, 0, h, r)
  ctx.arcTo(0, h, 0, 0, r)
  ctx.arcTo(0, 0, w, 0, r)
  ctx.closePath()
  ctx.fill()
  // the cut of the paper: what separates it from a white poster
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = PAPER.edge
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.strokeStyle = PAPER.amber
  ctx.lineJoin = "round"
  for (const [line, width, alpha] of [[e.light, 0.017, 0.1], [e.light, 0.012, 0.16], [e.light, 0.0075, 0.24], [e.outer, 0.0075, 0.14], [e.outer, 0.004, 0.42]]) {
    ctx.lineWidth = width * u
    ctx.globalAlpha = alpha
    ctx.stroke(line)
  }
  ctx.restore()
  ctx.fillStyle = PAPER.black
  ctx.fill(e.outer)
}

function drawImageLayer(ctx, geo, layer, photo, fine) {
  if (!photo) return
  const p = placePhoto(photo, imageFrame(geo, layer), layer), r = p.shot
  if (r.dw <= 0 || r.dh <= 0) return
  const e = p.paper && edgeOf(p)
  const onPaper = (draw) => { ctx.save(); ctx.translate(p.paper.x, p.paper.y); draw(); ctx.restore() }
  if (e) onPaper(() => drawPaper(ctx, p, e))
  // photo.source may be a smaller copy of the photo: same picture, fewer pixels
  const kx = photo.source.width / photo.w, ky = photo.source.height / photo.h
  if (fine) drawFine(ctx, photo.source, r.sx * kx, r.sy * ky, r.sw * kx, r.sh * ky, r.dx, r.dy, r.dw, r.dh)
  else {
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(photo.source, r.sx * kx, r.sy * ky, r.sw * kx, r.sh * ky, r.dx, r.dy, r.dw, r.dh)
  }
  // the hole of the carrier goes over the photo: its edge is not a ruler either
  if (e) onPaper(() => {
    ctx.fillStyle = ctx.strokeStyle = PAPER.black
    ctx.fill(e.ring, "evenodd")
    ctx.globalAlpha = 0.4
    ctx.lineWidth = p.unit * 0.002
    ctx.stroke(e.inner)
  })
}
export function inkOf(board, geo, index, box, photoOf) {
  const l = board.layers[index]
  if (l.color !== "auto") return l.color
  const under = groundUnder(board, geo, index, box, photoOf)
  return (under.photo > 0.5 ? inkOnPhoto : inkOn)(under.l)
}
function drawTextLayer(ctx, board, geo, index, photoOf) {
  const l = board.layers[index]
  if (!l.text) return
  const t = layoutText(ctx, l, geo)
  ctx.font = t.font
  ctx.fillStyle = inkOf(board, geo, index, t.box, photoOf)
  for (const line of t.lines) {
    if (Math.abs(t.ls) < 0.01) { ctx.fillText(line.text, line.x, line.y); continue }
    const { parts, xs } = track(ctx, line.text, t.ls)
    parts.forEach((g, i) => ctx.fillText(g, line.x + xs[i], line.y))
  }
}
/** the grid as a graphic element of the poster: only when the user asks */
function drawPrintedGrid(ctx, board, geo) {
  ctx.save()
  ctx.strokeStyle = inkOn(luminance(board.bg))
  ctx.globalAlpha = 0.4
  ctx.lineWidth = 1.5
  ctx.beginPath()
  for (let i = 0; i < geo.cols; i++) for (const x of [geo.left(i), geo.right(i)]) { ctx.moveTo(x, 0); ctx.lineTo(x, geo.H) }
  for (let i = 0; i < geo.rows; i++) for (const y of [geo.top(i), geo.foot(i)]) { ctx.moveTo(0, y); ctx.lineTo(geo.W, y) }
  ctx.stroke()
  ctx.restore()
}
function ground(ctx, board, geo) {
  ctx.fillStyle = board.bg
  ctx.fillRect(0, 0, geo.W, geo.H)
  if (board.printGrid) drawPrintedGrid(ctx, board, geo)
}

/** the preview. ctx is already scaled to poster units; photoOf(id) → {source, w, h, tone} */
export function drawBoard(ctx, board, photoOf) {
  const geo = geometry(board.format, board.grid)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, geo.W, geo.H)
  ctx.clip()
  ground(ctx, board, geo)
  board.layers.forEach((l, i) => {
    if (l.hidden) return
    if (l.type === "image") drawImageLayer(ctx, geo, l, l.asset && photoOf(l.asset), false)
    else drawTextLayer(ctx, board, geo, i, photoOf)
  })
  ctx.restore()
}

/** the file: the exact size of the format, from the full photos, one decoded
 *  at a time. fullPhoto(id) → {source, w, h, close()} */
export async function exportBoard(board, photoOf, fullPhoto, type = "image/png") {
  const geo = geometry(board.format, board.grid)
  const canvas = document.createElement("canvas")
  canvas.width = geo.W
  canvas.height = geo.H
  const ctx = canvas.getContext("2d", { alpha: false })
  ground(ctx, board, geo)
  for (const [i, l] of board.layers.entries()) {
    if (l.hidden) continue
    if (l.type === "text") { drawTextLayer(ctx, board, geo, i, photoOf); continue }
    if (!l.asset) continue
    const full = await fullPhoto(l.asset)
    drawImageLayer(ctx, geo, l, full, true)
    full?.close?.()
  }
  const blob = await new Promise((ok) => canvas.toBlob(ok, type, 0.94))
  if (!blob) throw new Error("o navegador não conseguiu gerar a imagem")
  if (blob.type !== type) throw new Error(`o navegador não gera ${type}`)
  const size = await imageSize(blob)
  if (size.w !== geo.W || size.h !== geo.H) throw new Error(`a imagem saiu com ${size.w} × ${size.h}`)
  return { blob, canvas, w: size.w, h: size.h }
}

/** width and height written in the file itself (PNG header, JPEG frame) */
export async function imageSize(blob) {
  const v = new DataView(await blob.arrayBuffer())
  if (v.getUint32(0) === 0x89504e47) return { w: v.getUint32(16), h: v.getUint32(20) }
  let p = 2
  while (p < v.byteLength - 8) {
    const m = v.getUint16(p)
    if (m >= 0xffc0 && m <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(m)) return { w: v.getUint16(p + 7), h: v.getUint16(p + 5) }
    p += 2 + v.getUint16(p + 2)
  }
  return { w: 0, h: 0 }
}
