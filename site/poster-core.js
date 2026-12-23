// Poster Studio — the rules, without any interface: formats, the modular
// grid, how things snap to it, and the curated compositions. No DOM here, so
// `node --test test/site` can check all of it.
//
// Units are the pixels of the exported image (1080 wide). A layer that sits
// on the grid keeps its address (cell), not its pixels, so changing a margin
// or a gutter moves the whole poster with it. A layer placed with the snap
// off keeps its own rectangle (free).
//   image cell: {c, r, cs, rs, bleed}   column, row, spans, edges that run off
//   text cell:  {c, cs, k, i}           k "top":    caps hang from the top of module i
//                                       k "bottom": last baseline stands on the foot of module i
//                                       k "base":   first baseline stands on line i

export const MAX_PHOTOS = 7

export const FORMATS = {
  story: { name: "Story", ratio: "9:16", W: 1080, H: 1920, rows: 8, set: "story" },
  feed: { name: "Feed", ratio: "4:5", W: 1080, H: 1350, rows: 6, set: "feed" },
  feed34: { name: "Feed", ratio: "3:4", W: 1080, H: 1440, rows: 6, set: "feed" },
}

// The A0 reference has gutter = baseline (36 pt) and a margin 1.31 times that
// (47.2 pt). Here gutter = baseline too; the margin is two lines, because a
// poster on a phone has the edge of the screen right beside it.
export const defaultGrid = (format) => ({ cols: 4, rows: FORMATS[format].rows, margin: 48, gutter: 24, baseline: 24 })
export const GRID_LIMITS = { rows: [4, 12], margin: [0, 120], gutter: [0, 60], baseline: [12, 48] }

export const BASES = [["#FFFFFF", "Branco"], ["#000000", "Preto"]]
export const PAPERS = [["#F4F0E6", "Off-white"], ["#D9D9D6", "Cinza"], ["#111111", "Grafite"], ["#E2231A", "Vermelho"], ["#1546A0", "Azul"], ["#F7C600", "Amarelo"]]
export const INKS = [["#111111", "Preto"], ["#FFFFFF", "Branco"], ["#6F6F6B", "Cinza"], ["#E2231A", "Vermelho"], ["#1546A0", "Azul"], ["#F7C600", "Amarelo"]]

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const nearest = (list, v) => list.reduce((best, x, i) => (Math.abs(x - v) < Math.abs(list[best] - v) ? i : best), 0)

/** the grid in pixels. The step between modules always holds a whole number of
 *  baselines, so the top of every module is also a line of the baseline grid. */
export function geometry(format, grid) {
  const { W, H } = FORMATS[format]
  const { cols, rows, margin: m, gutter: g } = grid
  const colW = (W - 2 * m - (cols - 1) * g) / cols
  const rowH = (H - 2 * m - (rows - 1) * g) / rows
  const lines = Math.max(1, Math.round((rowH + g) / grid.baseline))
  const base = (rowH + g) / lines
  return {
    W, H, m, g, cols, rows, colW, rowH, base, lines: Math.floor((H - 2 * m) / base + 1e-6),
    left: (i) => m + i * (colW + g),
    right: (i) => m + i * (colW + g) + colW,
    top: (i) => m + i * (rowH + g),
    foot: (i) => m + i * (rowH + g) + rowH,
  }
}

/** pixels of an image layer */
export function imageFrame(geo, layer) {
  if (layer.free) return { ...layer.free }
  const { c, r, cs, rs, bleed = "" } = layer.cell
  const x0 = bleed.includes("l") ? 0 : geo.left(c)
  const x1 = bleed.includes("r") ? geo.W : geo.right(c + cs - 1)
  const y0 = bleed.includes("t") ? 0 : geo.top(r)
  const y1 = bleed.includes("b") ? geo.H : geo.foot(r + rs - 1)
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/** the cell closest to a rectangle: each edge goes to its nearest grid line */
export function snapImage(geo, f) {
  const lefts = Array.from({ length: geo.cols }, (_, i) => geo.left(i))
  const rights = lefts.map((_, i) => geo.right(i))
  const tops = Array.from({ length: geo.rows }, (_, i) => geo.top(i))
  const feet = tops.map((_, i) => geo.foot(i))
  let bleed = ""
  const c = nearest(lefts, f.x)
  const r = nearest(tops, f.y)
  const c1 = Math.max(c, nearest(rights, f.x + f.w))
  const r1 = Math.max(r, nearest(feet, f.y + f.h))
  const half = geo.m / 2
  if (geo.m > 0) {
    if (c === 0 && f.x < half) bleed += "l"
    if (c1 === geo.cols - 1 && f.x + f.w > geo.W - half) bleed += "r"
    if (r === 0 && f.y < half) bleed += "t"
    if (r1 === geo.rows - 1 && f.y + f.h > geo.H - half) bleed += "b"
  }
  return { c, r, cs: c1 - c + 1, rs: r1 - r + 1, bleed }
}

/** moving keeps the spans: the frame lands on the nearest module that holds it */
export function moveImage(geo, cell, f) {
  const cs = Math.min(cell.cs, geo.cols), rs = Math.min(cell.rs, geo.rows)
  // size without the bleed, so a picture that ran off an edge does not grow
  const w = cs * geo.colW + (cs - 1) * geo.g, h = rs * geo.rowH + (rs - 1) * geo.g
  const c = clamp(Math.round((f.x - geo.m) / (geo.colW + geo.g)), 0, geo.cols - cs)
  const r = clamp(Math.round((f.y - geo.m) / (geo.rowH + geo.g)), 0, geo.rows - rs)
  let bleed = ""
  const half = geo.m / 2
  if (geo.m > 0) {
    if (c === 0 && f.x < half) bleed += "l"
    if (c + cs === geo.cols && f.x + w > geo.W - half) bleed += "r"
    if (r === 0 && f.y < half) bleed += "t"
    if (r + rs === geo.rows && f.y + h > geo.H - half) bleed += "b"
  }
  return { c, r, cs, rs, bleed }
}

/** x and width of a text box; its height comes from the words (poster-render.js) */
export function textColumn(geo, layer) {
  if (layer.free) return { x: layer.free.x, w: layer.free.w }
  const { c, cs } = layer.cell
  return { x: geo.left(c), w: geo.right(c + cs - 1) - geo.left(c) }
}

/** the text address closest to a box: {x, w} plus where its caps start (top),
 *  its first baseline and its last one. Module edges win over plain lines
 *  when they are closer than half a line. */
export function snapText(geo, { x, w, top, first, last }, cs = null) {
  const span = cs ?? Math.max(1, Math.min(geo.cols, Math.round((w + geo.g) / (geo.colW + geo.g))))
  const c = clamp(Math.round((x - geo.m) / (geo.colW + geo.g)), 0, geo.cols - span)
  const tops = Array.from({ length: geo.rows }, (_, i) => geo.top(i))
  const feet = tops.map((_, i) => geo.foot(i))
  const t = nearest(tops, top), b = nearest(feet, last)
  const dt = Math.abs(tops[t] - top), db = Math.abs(feet[b] - last)
  if (Math.min(dt, db) <= geo.base / 2) return dt <= db ? { c, cs: span, k: "top", i: t } : { c, cs: span, k: "bottom", i: b }
  return { c, cs: span, k: "base", i: clamp(Math.round((first - geo.m) / geo.base), 0, geo.lines) }
}

/** the same address on another grid (different number of columns or rows) */
export function regridCell(geo, next, layer) {
  if (layer.type === "image") {
    const cell = snapImage(next, scaleFrame(imageFrame(geo, { cell: layer.cell }), geo, next))
    // an edge that ran off the paper still does
    const keep = [...(layer.cell.bleed ?? "")].filter((e) => ({ l: cell.c === 0, t: cell.r === 0, r: cell.c + cell.cs === next.cols, b: cell.r + cell.rs === next.rows })[e])
    return { ...cell, bleed: keep.join("") }
  }
  const { x, w } = textColumn(geo, layer)
  const c = clamp(nearest(Array.from({ length: next.cols }, (_, i) => next.left(i)), x), 0, next.cols - 1)
  const c1 = Math.max(c, nearest(Array.from({ length: next.cols }, (_, i) => next.right(i)), x + w))
  const i = layer.cell.k === "base"
    ? clamp(Math.round((layer.cell.i / geo.lines) * next.lines), 0, next.lines)
    : clamp(Math.round(((layer.cell.i + 0.5) / geo.rows) * next.rows - 0.5), 0, next.rows - 1)
  return { ...layer.cell, c, cs: c1 - c + 1, i }
}
export function scaleFrame(f, from, to) {
  return { x: (f.x * to.W) / from.W, y: (f.y * to.H) / from.H, w: (f.w * to.W) / from.W, h: (f.h * to.H) / from.H }
}

// ── type ─────────────────────────────────────────────────────────────────────
// One scale, from metadata to the number that fills the sheet. Sizes are in
// pixels of the export; on a phone 1080 px is about 390 points, so 28 px reads
// like 10 pt.
export const ROLES = {
  title: { name: "Título", sample: "Título", size: 184, weight: 700, lh: 0.92, ls: -0.035, cols: 1 },
  headline: { name: "Título secundário", sample: "Título secundário", size: 96, weight: 700, lh: 1, ls: -0.025, cols: 1 },
  subtitle: { name: "Subtítulo", sample: "Subtítulo", size: 56, weight: 400, lh: 1.08, ls: -0.015, cols: 0.75 },
  body: { name: "Texto", sample: "Escreva aqui o texto do pôster. Linhas curtas, alinhadas à esquerda.", size: 36, weight: 400, lh: 1.3, ls: 0, cols: 0.5 },
  caption: { name: "Legenda", sample: "Legenda da foto", size: 28, weight: 400, lh: 1.25, ls: 0, cols: 0.5 },
  meta: { name: "Metadados", sample: "35 mm, ISO 400", size: 28, weight: 400, lh: 1.25, ls: 0.01, cols: 0.25 },
  number: { name: "Data ou número", sample: "23", size: 304, weight: 700, lh: 0.88, ls: -0.05, cols: 1 },
  support: { name: "Informação de apoio", sample: "Local\nData e hora", size: 32, weight: 700, lh: 1.25, ls: 0, cols: 0.25 },
}
export const SCALE = [24, 28, 34, 40, 48, 56, 68, 80, 96, 112, 132, 156, 184, 216, 256, 304, 360, 424, 500]

/** the largest size at which the words fit the box: the step of the scale
 *  first, then up to where the line touches the far edge of its columns.
 *  measure(size) → {width, height} of the text set at that size */
export function fitSize(measure, w, h, min = 48) {
  const fits = (s) => { const m = measure(s); return m.width <= w + 0.5 && m.height <= h + 0.5 }
  const at = SCALE.map((s) => s >= min && fits(s)).lastIndexOf(true)
  if (at < 0) return min
  let lo = SCALE[at], hi = SCALE[at + 1] ?? lo
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (fits(mid)) lo = mid; else hi = mid }
  return lo
}

// ── compositions ─────────────────────────────────────────────────────────────
// Written on a neutral ruler: x in twelfths of the width (so a cut falls on 3,
// 4 or 6 columns), y in modules (8 on the Story, 6 on the Feed). Photo:
// "x0-x1 y0-y1 bleed". Text: "x0-x1 y anchor modules": t hangs from the top
// of module y, b stands on the foot of the module above y. T title, S support,
// D date. On the Story no text enters the first or the last module, where
// Instagram draws its own controls.
const L = (id, n, name, story, feed) => ({ id, n, name, story, feed })
const P = (photos, T, S, D, over = false) => ({
  photos: photos.map((s) => { const [x, y, bleed = ""] = s.split(" "); const [x0, x1] = x.split("-").map(Number); const [y0, y1] = y.split("-").map(Number); return { x0, x1, y0, y1, bleed } }),
  text: Object.fromEntries([["title", T], ["support", S], ["meta", D]].map(([role, s]) => { const [x, a, h = "1"] = s.split(" "); const [x0, x1] = x.split("-").map(Number); return [role, { x0, x1, y: Number(a.slice(1)), k: a[0] === "t" ? "top" : "bottom", h: Number(h) }] })),
  over,
})
export const LAYOUTS = [
  L("right", 1, "Alto, à direita", P(["3-12 0-5 rt"], "0-12 b7 2", "0-3 t1", "0-3 b5"), P(["3-12 0-4 rt"], "0-12 b6 2", "0-3 t0", "0-3 b4")),
  L("lower", 1, "Metade inferior", P(["0-12 4-8 lrb"], "0-12 t1 2", "0-6 t3", "9-12 t3"), P(["0-12 3-6 lrb"], "0-12 t0 2", "0-6 t2", "9-12 t2")),
  L("left", 1, "Alto, à esquerda", P(["0-9 0-5 lt"], "0-12 b7 2", "9-12 t1", "9-12 b5"), P(["0-9 0-4 lt"], "0-12 b6 2", "9-12 t0", "9-12 b4")),
  L("column", 1, "Coluna", P(["6-12 0-8 rtb"], "0-6 t1 2", "0-6 b7", "0-6 t4"), P(["6-12 0-6 rtb"], "0-6 t0 2", "0-6 b6", "0-6 t3")),
  L("module", 1, "Módulo", P(["6-12 3-6"], "0-12 t1 2", "0-6 b6", "0-3 t3"), P(["6-12 2-5"], "0-12 t0 2", "0-6 b5", "0-3 t2")),
  L("full", 1, "Página inteira", P(["0-12 0-8 lrtb"], "0-12 b7 2", "0-6 t1", "9-12 t1", true), P(["0-12 0-6 lrtb"], "0-12 b6 2", "0-6 t0", "9-12 t0", true)),

  L("offset", 2, "Colunas deslocadas", P(["6-12 0-6 rt", "0-6 2-8 lb"], "0-6 t1 1", "6-12 t6", "6-12 b7"), P(["6-12 0-5 rt", "0-6 1-6 lb"], "0-6 t0 1", "6-9 t5", "9-12 t5")),
  L("wide", 2, "Larga e menor", P(["0-12 0-4 lrt", "6-12 4-7 r"], "0-6 b7 2", "0-6 t4", "0-3 b5"), P(["0-12 0-3 lrt", "6-12 3-5 r"], "0-6 b6 2", "0-6 t3", "9-12 b6")),
  L("poles", 2, "Topo e base", P(["0-12 0-3 lrt", "0-12 5-8 lrb"], "0-9 t3 2", "9-12 t3", "9-12 b5"), P(["0-12 0-2 lrt", "0-12 4-6 lrb"], "0-9 t2 2", "9-12 t2", "9-12 b4")),
  L("diagonal", 2, "Diagonal", P(["3-12 4-8 rb", "0-6 0-3 lt"], "6-12 t1 2", "0-3 t4", "0-3 b7"), P(["3-12 2-6 rb", "0-6 0-2 lt"], "6-12 t0 2", "0-3 t2", "0-3 b6")),

  L("dominant", 3, "Uma dominante", P(["0-9 0-4 lt", "9-12 2-4 r", "0-3 4-6 l"], "3-12 b7 2", "0-3 b7", "9-12 t1"), P(["0-9 0-3 lt", "9-12 1-3 r", "0-3 3-5 l"], "3-12 b6 2", "0-3 b6", "9-12 t0")),
  L("columns", 3, "Três colunas", P(["4-8 1-5", "0-4 0-4 lt", "8-12 0-4 rt"], "0-12 b7 2", "0-4 t4", "8-12 t4"), P(["4-8 1-4", "0-4 0-3 lt", "8-12 0-3 rt"], "0-12 b6 2", "0-4 t3", "8-12 t3")),
  L("base", 3, "Uma acima, duas abaixo", P(["0-12 2-6 lr", "0-6 6-8 lb", "6-12 6-8 rb"], "0-9 t1 1", "9-12 t1", "9-12 b2"), P(["0-12 1-4 lr", "0-6 4-6 lb", "6-12 4-6 rb"], "0-9 t0 1", "9-12 t0", "9-12 b1")),
  L("strips", 3, "Faixas", P(["3-12 2-4 r", "0-9 0-2 lt", "0-6 4-6 l"], "0-12 b7 1", "6-9 t4", "9-12 t4"), P(["3-12 2-4 r", "0-9 0-2 lt", "0-6 4-5 l"], "0-12 b6 1", "6-9 t4", "9-12 t4")),

  L("asym", 4, "Assimétrica", P(["3-12 3-6 r", "0-9 0-3 lt", "9-12 1-3 r", "0-3 3-5 l"], "0-12 b7 1", "0-3 t5", "0-3 b6"), P(["3-12 2-5 r", "0-9 0-2 lt", "9-12 1-2 r", "0-3 2-4 l"], "0-12 b6 1", "0-3 t4", "9-12 t0")),
  L("quad", 4, "Dois por dois", P(["0-6 2-5 l", "6-12 2-5 r", "0-6 5-8 lb", "6-12 5-8 rb"], "0-6 t1 1", "6-9 t1", "9-12 t1"), P(["0-6 1-4 l", "6-12 1-3 r", "0-6 4-6 lb", "6-12 3-6 rb"], "0-6 t0 1", "6-9 t0", "9-12 t0")),
  L("lead", 4, "Dominante e três", P(["0-12 0-4 lrt", "0-4 4-5 l", "4-8 4-5", "8-12 4-5 r"], "0-12 b7 1", "0-6 t5", "9-12 t5"), P(["0-12 0-3 lrt", "0-4 3-4 l", "4-8 3-4", "8-12 3-4 r"], "0-12 b6 1", "0-6 t4", "9-12 t4")),
  L("stairs", 4, "Escada", P(["9-12 3-8 rb", "6-9 2-6", "3-6 1-4", "0-3 0-2 lt"], "0-6 b7 2", "6-12 t1", "0-3 t3"), P(["9-12 3-6 rb", "6-9 2-5", "3-6 1-3", "0-3 0-2 lt"], "0-6 b6 2", "6-12 t0", "0-3 t3")),

  L("main", 5, "Principal e quatro", P(["0-9 0-4 lt", "9-12 0-2 rt", "9-12 2-4 r", "0-3 4-6 l", "3-9 4-6"], "0-12 b7 1", "9-12 t4", "9-12 b6"), P(["0-9 0-3 lt", "9-12 0-1 rt", "9-12 1-3 r", "0-3 3-5 l", "3-9 3-5"], "0-12 b6 1", "9-12 t3", "9-12 b5")),
  L("rhythm", 5, "Ritmo", P(["6-12 0-3 rt", "0-6 0-2 lt", "0-6 2-5 l", "6-12 3-5 r", "6-12 5-7 r"], "0-6 b7 1", "0-3 t5", "3-6 t5"), P(["6-12 0-3 rt", "0-6 0-2 lt", "0-6 2-4 l", "6-12 3-5 r", "9-12 5-6 rb"], "0-9 b6 1", "0-3 t4", "3-6 t4")),
  L("strip", 5, "Tira", P(["0-12 2-5 lr", "0-4 5-6 l", "4-8 5-6", "8-12 5-6 r", "8-12 0-2 rt"], "0-8 t1 1", "0-6 b7", "8-12 b7"), P(["0-12 1-4 lr", "0-4 4-5 l", "4-8 4-5", "8-12 4-5 r", "8-12 0-1 rt"], "0-8 t0 1", "0-6 b6", "8-12 b6")),

  L("lead5", 6, "Dominante e cinco", P(["0-9 0-3 lt", "6-12 3-6 r", "9-12 0-2 rt", "9-12 2-3 r", "0-3 3-5 l", "3-6 3-4"], "0-12 b7 1", "3-6 t4", "0-3 t5"), P(["6-12 2-5 r", "0-9 0-2 lt", "9-12 0-1 rt", "9-12 1-2 r", "0-3 2-4 l", "3-6 2-3"], "0-12 b6 1", "3-6 t3", "0-3 t4")),
  L("six", 6, "Dois por três", P(["0-6 0-2 lt", "6-12 0-2 rt", "0-6 2-4 l", "6-12 2-4 r", "0-6 4-6 l", "6-12 4-6 r"], "0-9 b7 1", "9-12 t6", "9-12 b7"), P(["0-6 0-2 lt", "6-12 0-1 rt", "6-12 1-3 r", "0-6 2-3 l", "0-6 3-5 l", "6-12 3-5 r"], "0-9 b6 1", "9-12 t5", "9-12 b6")),
  L("bands", 6, "Duas faixas", P(["0-4 0-2 lt", "4-8 0-2 t", "8-12 0-2 rt", "0-4 5-8 lb", "4-8 5-8 b", "8-12 5-8 rb"], "0-12 t2 2", "0-6 b5", "8-12 b5"), P(["0-4 0-2 lt", "4-8 0-2 t", "8-12 0-2 rt", "0-4 4-6 lb", "4-8 4-6 b", "8-12 4-6 rb"], "0-12 t2 1", "0-6 b4", "8-12 b4")),

  L("mosaic", 7, "Mosaico", P(["3-12 3-6 r", "0-6 0-3 lt", "6-9 0-1 t", "9-12 0-2 rt", "6-9 1-3", "9-12 2-3 r", "0-3 3-5 l"], "0-12 b7 1", "0-3 t5", "0-3 b6"), P(["3-12 2-5 r", "0-6 0-2 lt", "6-9 0-1 t", "9-12 0-2 rt", "6-9 1-2", "0-3 2-3 l", "0-3 3-4 l"], "0-12 b6 1", "0-3 t4", "0-3 b5")),
  L("editorial", 7, "Editorial", P(["0-8 0-3 lt", "4-8 3-5", "8-12 0-1 rt", "8-12 1-3 r", "0-4 3-4 l", "8-12 3-4 r", "0-4 4-6 l"], "0-12 b7 1", "8-12 t4", "4-8 t5"), P(["0-8 0-2 lt", "4-8 2-4", "8-12 0-1 rt", "8-12 1-2 r", "0-4 2-3 l", "8-12 2-3 r", "0-4 3-5 l"], "0-12 b6 1", "8-12 t3", "4-8 t4")),
  L("contact", 7, "Folha de contato", P(["0-6 2-4", "0-3 0-2", "3-6 0-2", "6-9 0-2", "9-12 0-2", "6-9 2-4", "9-12 2-4"], "0-12 b7 2", "0-6 t4", "9-12 t4"), P(["0-6 1-3", "0-3 0-1", "3-6 0-1", "6-9 0-1", "9-12 0-1", "6-9 1-3", "9-12 1-3"], "0-12 b6 2", "0-6 t3", "9-12 t3")),
]

const cellsOverlap = (a, b) => a.c < b.c + b.cs && b.c < a.c + a.cs && a.r < b.r + b.rs && b.r < a.r + a.rs

/** a composition on this grid: {id, name, photos: [cell], text: {role: {cell, h}}, over},
 *  or null when its cuts do not survive this number of columns or rows */
export function resolveLayout(layout, format, grid) {
  const src = layout[FORMATS[format].set]
  const R = FORMATS[format].rows
  const X = (v) => Math.floor((v * grid.cols) / 12 + 0.5)
  const Y = (v) => Math.floor((v * grid.rows) / R + 0.5)
  const photos = src.photos.map((p) => ({ c: X(p.x0), r: Y(p.y0), cs: X(p.x1) - X(p.x0), rs: Y(p.y1) - Y(p.y0), bleed: p.bleed }))
  if (photos.some((p) => p.cs < 1 || p.rs < 1)) return null
  for (let i = 0; i < photos.length; i++) for (let j = 0; j < i; j++) if (cellsOverlap(photos[i], photos[j])) return null
  const text = {}
  for (const [role, t] of Object.entries(src.text)) {
    let c = X(t.x0), cs = X(t.x1) - c
    if (cs < 1) { cs = 1; c = Math.min(c, grid.cols - 1) }
    const h = Math.max(1, Y(t.k === "top" ? t.y + t.h : t.y) - Y(t.k === "top" ? t.y : t.y - t.h))
    const i = t.k === "top" ? Math.min(Y(t.y), grid.rows - 1) : Math.max(0, Y(t.y) - 1)
    const area = { c, cs, r: t.k === "top" ? i : i - h + 1, rs: h }
    // two texts may share a module only from opposite ends; a photo never lies under them by accident
    if (!src.over && photos.some((p) => cellsOverlap(p, area))) return null
    if (Object.values(text).some((o) => cellsOverlap(o.area, area) && o.cell.k === (t.k))) return null
    text[role] = { cell: { c, cs, k: t.k, i }, h, area }
  }
  return { id: layout.id, name: layout.name, photos, text, over: src.over }
}

/** plain tiles, for grids no curated composition fits */
function tiles(n, format, grid) {
  const k = Math.min(grid.cols, n <= 3 ? 1 : n <= 6 ? 2 : 3)
  const lines = Math.ceil(n / k)
  const usable = Math.max(lines, grid.rows - 1)
  const cut = (i, parts, total) => Math.round((i * total) / parts)
  const photos = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / k), inRow = row === lines - 1 ? n - row * k : k
    const c = cut(i - row * k, inRow, grid.cols), c1 = cut(i - row * k + 1, inRow, grid.cols)
    const r = cut(row, lines, usable), r1 = cut(row + 1, lines, usable)
    return { c, r, cs: c1 - c, rs: r1 - r, bleed: "" }
  })
  const half = Math.max(1, Math.floor(grid.cols / 2)), last = grid.rows - 1
  const slot = (c, cs, key) => ({ cell: { c, cs, k: key, i: last }, h: 1, area: { c, cs, r: last, rs: 1 } })
  return { id: "tiles", name: "Módulos", photos, text: { title: slot(0, half, "bottom"), support: slot(half, grid.cols - half, "top"), meta: slot(half, grid.cols - half, "bottom") }, over: false }
}

/** every composition for n photos on this grid */
export function layoutsFor(n, format, grid) {
  const list = LAYOUTS.filter((l) => l.n === n).map((l) => resolveLayout(l, format, grid)).filter(Boolean)
  return list.length ? list : [tiles(n, format, grid)]
}

/** the largest empty block of modules, or null when the sheet is full */
export function freeBlock(geo, frames, minCols = 1) {
  const busy = (c, r) => {
    const x0 = geo.left(c), x1 = geo.right(c), y0 = geo.top(r), y1 = geo.foot(r)
    return frames.some((f) => f.x < x1 - 1 && f.x + f.w > x0 + 1 && f.y < y1 - 1 && f.y + f.h > y0 + 1)
  }
  let best = null
  for (let r = 0; r < geo.rows; r++) for (let c = 0; c < geo.cols; c++) {
    let maxC = geo.cols
    for (let r1 = r; r1 < geo.rows; r1++) {
      let c1 = c
      while (c1 < maxC && !busy(c1, r1)) c1++
      maxC = c1
      const cs = maxC - c, rs = r1 - r + 1
      if (cs < minCols) break
      if (!best || cs * rs > best.cs * best.rs) best = { c, r, cs, rs, bleed: "" }
    }
  }
  return best
}

// ── cropping ─────────────────────────────────────────────────────────────────
/** which part of the photo shows, and where it lands. Proportions never change:
 *  "fill" covers the frame, "fit" shows the whole photo inside it.
 *  crop: {fit, zoom ≥ 1, x, y} with x, y from 0 to 1 */
export function cropRects(photo, frame, crop) {
  const cover = Math.max(frame.w / photo.w, frame.h / photo.h)
  const contain = Math.min(frame.w / photo.w, frame.h / photo.h)
  const k = (crop.fit === "fit" ? contain : cover) * crop.zoom
  const w = photo.w * k, h = photo.h * k
  const x = frame.x + (frame.w - w) * crop.x, y = frame.y + (frame.h - h) * crop.y
  const dx = Math.max(frame.x, x), dy = Math.max(frame.y, y)
  const dw = Math.min(frame.x + frame.w, x + w) - dx, dh = Math.min(frame.y + frame.h, y + h) - dy
  return { sx: (dx - x) / k, sy: (dy - y) / k, sw: dw / k, sh: dh / k, dx, dy, dw, dh, slackX: frame.w - w, slackY: frame.h - h }
}
/** drag the photo inside its frame by (dx, dy) */
export function panCrop(photo, frame, crop, dx, dy) {
  const r = cropRects(photo, frame, crop)
  const move = (v, d, slack) => (Math.abs(slack) < 0.5 ? v : clamp(v + d / slack, 0, 1))
  return { ...crop, x: move(crop.x, dx, r.slackX), y: move(crop.y, dy, r.slackY) }
}

// ── colour ───────────────────────────────────────────────────────────────────
export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16)
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255)
}
export const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
/** black or white, whichever reads better on a ground of luminance l */
export const inkOn = (l) => ((l + 0.05) / 0.055 > 1.05 / (l + 0.05) ? "#111111" : "#FFFFFF")
/** over a photo white holds longer: shadows and detail eat black letters. It
 *  stays at 3:1 or better, the minimum for large type */
export const inkOnPhoto = (l) => (l < 0.3 ? "#FFFFFF" : "#111111")

// ── history ──────────────────────────────────────────────────────────────────
/** undo and redo by snapshots. Changes with the same key in a row (a slider, a
 *  word being typed) become one step. */
export class History {
  constructor(state, { limit = 120, window = 900, now = () => Date.now() } = {}) {
    Object.assign(this, { limit, window, now })
    this.reset(state)
  }
  reset(state) { this.list = [JSON.stringify(state)]; this.at = 0; this.key = null; this.time = 0 }
  push(state, key = null) {
    const s = JSON.stringify(state)
    if (s === this.list[this.at]) return false
    const t = this.now()
    const merge = key && key === this.key && t - this.time < this.window && this.at === this.list.length - 1 && this.at > 0
    this.list.length = this.at + 1
    if (merge) this.list[this.at] = s
    else { this.list.push(s); if (this.list.length > this.limit) this.list.shift(); this.at = this.list.length - 1 }
    this.key = key
    this.time = t
    return true
  }
  /** corrects the present step without adding another (type measured again once its font arrives) */
  amend(state) { this.list[this.at] = JSON.stringify(state) }
  get canUndo() { return this.at > 0 }
  get canRedo() { return this.at < this.list.length - 1 }
  undo() { if (!this.canUndo) return null; this.key = null; return JSON.parse(this.list[--this.at]) }
  redo() { if (!this.canRedo) return null; this.key = null; return JSON.parse(this.list[++this.at]) }
}
