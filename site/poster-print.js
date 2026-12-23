// Poster Studio — the developed print: a photo enlarged with the edge of the
// negative showing, on photographic paper. Only geometry lives here, without a
// page, so the preview and the exported file use the same numbers.
//
// The proportions were measured on real prints and are shares of the short
// side. What makes them look like prints, and not like a frame:
//   - the black is the rebate of the film: thin on one side, thicker on the
//     opposite one, never the same on all four;
//   - long sides are almost straight. The roughness is on the short sides, in
//     a step filed in the middle of the negative carrier;
//   - light leaks around the black and leaves a thin amber line on the paper.
import { cropRects } from "./poster-core.js"

/** black: [left, top, right, bottom] of an upright print */
export const PRINTS = {
  fine: { name: "Fino", black: [0.0045, 0.0095, 0.0095, 0.008], step: 0.7 },
  standard: { name: "Padrão", black: [0.0065, 0.0165, 0.0135, 0.0125], step: 1 },
  strong: { name: "Marcado", black: [0.011, 0.034, 0.016, 0.026], step: 1 },
}
export const DEFAULT_PRINT = "standard"
export const MARGIN = [0.028, 0.026, 0.031, 0.025]
export const PAPER = { light: "#F6F4EF", dark: "#F0EEE7", mean: "#F3F1EB", black: "#0D0A08", amber: "#C08C34", edge: "rgba(74,64,48,0.2)" }
/** how far the hole of the carrier can go over the photo */
export const BITE = 0.0035

/** the treatment of a layer, or null: projects saved before it have none */
export function printOf(layer) {
  const p = layer?.print
  if (!p || typeof p !== "object") return null
  return { preset: Object.hasOwn(PRINTS, p.preset) ? p.preset : DEFAULT_PRINT, seed: Number.isFinite(p.seed) ? p.seed >>> 0 : 1 }
}
/** the edge comes from the id of the layer: off and on again, it is the same print */
export const newPrint = (id, preset = DEFAULT_PRINT) => ({ preset, seed: [...String(id)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) })

const inset = (f, [l, t, r, b]) => ({ x: f.x + l, y: f.y + t, w: f.w - l - r, h: f.h - t - b })
/** a print on its side is the upright one turned a quarter: top goes right */
const turn = ([l, t, r, b]) => [b, l, t, r]

/** the paper and the photo inside the frame of a layer. The paper never leaves
 *  the frame; a photo shown whole gets paper of its own shape.
 *  → {shot: see cropRects, paper, edge, unit, turned, print}, or only {shot} */
export function placePhoto(photo, frame, layer) {
  const print = printOf(layer)
  if (!print) return { shot: cropRects(photo, frame, layer.crop) }
  const { window, margin, black, unit } = holeOf(frame, print)
  const shot = cropRects(photo, window, layer.crop)
  const edge = inset({ x: shot.dx, y: shot.dy, w: shot.dw, h: shot.dh }, black.map((v) => -v))
  const paper = inset(edge, margin.map((v) => -v))
  return { shot, paper, edge, unit, turned: paper.w > paper.h, print }
}
function holeOf(frame, print) {
  const unit = Math.min(frame.w, frame.h)
  const side = frame.w > frame.h ? turn : (v) => v
  const margin = side(MARGIN).map((v) => v * unit), black = side(PRINTS[print.preset].black).map((v) => v * unit)
  return { window: inset(inset(frame, margin), black), margin, black, unit }
}
/** where the photo can move inside a frame */
export function photoWindow(frame, layer) {
  const print = printOf(layer)
  return print ? holeOf(frame, print).window : frame
}

// ── the irregular edge ───────────────────────────────────────────────────────
const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296 }
/** smooth noise from −1 to 1 */
function noise(seed, x) {
  const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f)
  return (hash(seed + i * 7919) * (1 - k) + hash(seed + (i + 1) * 7919) * k) * 2 - 1
}
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** goes around a rectangle; off(side, along 0..1, distance in units) is how far
 *  each point is pushed out. Corners are slightly round. */
function around(r, unit, radius, off) {
  const rc = radius * unit, from = rc * (1 - Math.SQRT1_2), gap = Math.max(1.2, unit * 0.0022)
  const sides = [
    [r.w, (s, o) => [r.x + s, r.y - o]],
    [r.h, (s, o) => [r.x + r.w + o, r.y + s]],
    [r.w, (s, o) => [r.x + r.w - s, r.y + r.h + o]],
    [r.h, (s, o) => [r.x - o, r.y + r.h - s]],
  ]
  return sides.map(([len, at], side) => {
    const n = Math.max(8, Math.ceil((len - 2 * from) / gap))
    return Array.from({ length: n + 1 }, (_, i) => {
      const s = from + ((len - 2 * from) * i) / n, d = Math.min(s, len - s)
      const round = d < rc ? rc - Math.sqrt(rc * rc - (rc - d) ** 2) : 0
      // the push fades at the corners, so that the sides meet
      return at(s, off(side, s / len, s / unit) * unit * ease(0, 0.02, d / unit) - round)
    })
  })
}

/** the two edges of the black, as points: `outer` against the paper, `inner`
 *  against the photo, and the two short sides without roughness, for the light */
export function contours({ edge, shot, unit, turned, print }) {
  const { seed } = print, high = PRINTS[print.preset].step
  const vary = (n, a) => (hash(seed + n * 101) * 2 - 1) * a
  const steps = [0, 1, 2, 3].map((s) => ({ a: 0.3 + vary(s, 0.035), b: 0.69 + vary(s + 9, 0.035), top: (0.0062 + vary(s + 20, 0.001)) * high, burr: [0.35 + hash(seed + s * 13 + 400) * 0.65, 0.35 + hash(seed + s * 13 + 401) * 0.65], flat: s === 0 || s === 3 ? 0.22 : 0.74, soft: [0.02 + hash(seed + s * 7 + 300) * 0.035, 0.02 + hash(seed + s * 7 + 301) * 0.035] }))
  const isShort = (side) => (side % 2 === 1) === turned
  const wave = (side, x) => noise(seed + side * 53, x * 5) * 0.0007 + noise(seed + side * 91, x * 38) * 0.00035
  const outer = around(edge, unit, 0.009, (side, t, x) => {
    let o = wave(side, x)
    if (!isShort(side)) return o
    const s = steps[side], [sa, sb] = s.soft
    const inStep = ease(s.a, s.a + sa, t) * (1 - ease(s.b - sb, s.b, t))
    // the file leaves a burr at each end of the step, rounder on one than on the other
    const burr = Math.max(s.burr[0] * ease(0, 1, 1 - Math.abs(t - s.a - sa) / (sa + 0.022)), s.burr[1] * ease(0, 1, 1 - Math.abs(t - s.b + sb) / (sb + 0.022)))
    o += inStep * s.top * (s.flat + (1 - s.flat) * burr)
    return o + inStep * (noise(seed + side * 17, x * 70) * 0.0007 + noise(seed + side * 29, x * 190) * 0.0004) + noise(seed + side * 71, x * 120) * 0.0003
  })
  const hole = { x: shot.dx, y: shot.dy, w: shot.dw, h: shot.dh }
  const lean = [0, 1, 2, 3].map((s) => vary(s + 40, 0.0009))
  const inner = around(hole, unit, 0.0075, (side, t, x) => -Math.min(BITE, Math.max(0.0004, 0.0016 + lean[side] * (t * 2 - 1) + noise(seed + side * 37 + 5, x * 6) * 0.0005 + noise(seed + side * 43 + 5, x * 60) * 0.0002)))
  const light = around(edge, unit, 0.012, () => 0.002).filter((_, side) => isShort(side))
  return { outer: outer.flat(), inner: inner.flat(), light }
}
