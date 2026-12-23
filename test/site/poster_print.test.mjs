// Poster Studio: the developed print. node --test "test/site/*.test.mjs"
import test from "node:test"
import assert from "node:assert/strict"
import * as C from "../../site/poster-core.js"
import * as P from "../../site/poster-print.js"

const crop = { fit: "fill", zoom: 1, x: 0.5, y: 0.5 }
const layer = (print, c = crop) => ({ type: "image", asset: "a", crop: c, ...(print ? { print } : {}) })
const frames = { upright: { x: 48, y: 48, w: 480, h: 640 }, sideways: { x: 48, y: 300, w: 984, h: 500 }, small: { x: 0, y: 0, w: 144, h: 190 }, page: { x: 0, y: 0, w: 1080, h: 1920 } }
const photos = { portrait: { w: 1200, h: 1600 }, landscape: { w: 1600, h: 1067 } }
const each = (fn) => { for (const f in frames) for (const p in photos) for (const preset in P.PRINTS) for (const fit of ["fill", "fit"]) fn(frames[f], photos[p], layer({ preset, seed: 12345 }, { ...crop, fit }), `${f} ${p} ${preset} ${fit}`) }

test("without a treatment the photo is placed exactly as before", () => {
  for (const l of [layer(), layer(null), { ...layer(), print: null }, { ...layer(), print: "x" }]) {
    assert.equal(P.printOf(l), null)
    assert.deepEqual(P.placePhoto(photos.portrait, frames.upright, l), { shot: C.cropRects(photos.portrait, frames.upright, crop) })
    assert.equal(P.photoWindow(frames.upright, l), frames.upright)
  }
})
test("unknown or damaged data falls back to the default print", () => {
  assert.deepEqual(P.printOf(layer({ preset: "toString", seed: "?" })), { preset: "standard", seed: 1 })
  assert.deepEqual(P.printOf(layer({})), { preset: "standard", seed: 1 })
})
test("paper, black and photo are nested, and the paper stays in the frame", () => each((f, p, l, name) => {
  const { shot, paper, edge } = P.placePhoto(p, f, l), hole = { x: shot.dx, y: shot.dy, w: shot.dw, h: shot.dh }
  const holds = (a, b, min) => b.x - a.x >= min && b.y - a.y >= min && a.x + a.w - b.x - b.w >= min && a.y + a.h - b.y - b.h >= min
  assert.ok(holds(f, paper, -1e-6), name)
  assert.ok(holds(paper, edge, 1), name)
  assert.ok(holds(edge, hole, 0.3), name)
  if (l.crop.fit === "fill") assert.ok(Math.abs(paper.w - f.w) < 1e-6 && Math.abs(paper.h - f.h) < 1e-6, name)
  assert.ok(Math.abs(shot.sw / shot.sh - shot.dw / shot.dh) < 1e-6, `${name}: proportion of the photo`)
}))
test("the four sides are not equal, and a print on its side is turned", () => {
  const sides = (f) => { const { shot: s, edge: e } = P.placePhoto(photos.portrait, f, layer({ preset: "standard", seed: 1 })), u = Math.min(f.w, f.h); return [s.dx - e.x, s.dy - e.y, e.x + e.w - s.dx - s.dw, e.y + e.h - s.dy - s.dh].map((v) => +(v / u).toFixed(5)) }
  const [l, t, r, b] = sides(frames.upright)
  assert.equal(new Set([l, t, r, b]).size, 4)
  assert.deepEqual(sides(frames.sideways), [b, l, t, r])
})
test("the border scales with the frame", () => {
  const l = layer({ preset: "strong", seed: 9 }), a = P.placePhoto(photos.portrait, { x: 0, y: 0, w: 300, h: 400 }, l), b = P.placePhoto(photos.portrait, { x: 0, y: 0, w: 900, h: 1200 }, l)
  assert.ok(Math.abs((b.shot.dx - 0) / (a.shot.dx - 0) - 3) < 1e-9)
})
test("the edge is irregular, restrained and always the same for a seed", () => each((f, p, l, name) => {
  const place = P.placePhoto(p, f, l), { outer, inner } = P.contours(place), { paper, edge, shot, unit } = place
  assert.deepEqual(P.contours(P.placePhoto(p, f, l)).outer, outer)
  for (const [x, y] of outer) assert.ok(x > paper.x && x < paper.x + paper.w && y > paper.y && y < paper.y + paper.h, `${name}: black outside the paper`)
  for (const [x, y] of inner) {
    const d = Math.min(x - shot.dx, y - shot.dy, shot.dx + shot.dw - x, shot.dy + shot.dh - y)
    assert.ok(d >= -1e-6 && d <= (P.BITE + 0.004) * unit, `${name}: hole ${d}`)
  }
  const out = outer.map(([x, y]) => Math.max(edge.x - x, edge.y - y, x - edge.x - edge.w, y - edge.y - edge.h) / unit)
  assert.ok(Math.max(...out) > 0.002 && Math.max(...out) < 0.012, `${name}: ${Math.max(...out)}`)
}))
test("each photo has its own edge, kept when turned off and on", () => {
  assert.notEqual(P.newPrint("a").seed, P.newPrint("b").seed)
  assert.deepEqual(P.newPrint("a"), P.newPrint("a"))
})
test("treatment and background survive saving, undo and redo", () => {
  const state = (bg, print) => ({ boards: { feed: { bg, layers: [layer(print)] } } })
  const a = state("#FFFFFF"), b = state("#000000", P.newPrint("a", "fine")), h = new C.History(a)
  h.push(b)
  assert.deepEqual(JSON.parse(JSON.stringify(b)), b)
  assert.equal(P.printOf(h.undo().boards.feed.layers[0]), null)
  const again = h.redo().boards.feed
  assert.equal(again.bg, "#000000")
  assert.equal(P.printOf(again.layers[0]).preset, "fine")
})
test("white and black are the two main grounds", () => assert.deepEqual(C.BASES.map(([c]) => c), ["#FFFFFF", "#000000"]))
