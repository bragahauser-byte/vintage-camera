// node --test test/site/*.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import * as C from "../../site/poster-core.js"

const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`)
const COLS = [3, 4, 6]

test("formats export at Instagram's sizes", () => {
  assert.deepEqual([C.FORMATS.story.W, C.FORMATS.story.H], [1080, 1920])
  assert.deepEqual([C.FORMATS.feed.W, C.FORMATS.feed.H], [1080, 1350])
  assert.deepEqual([C.FORMATS.feed34.W, C.FORMATS.feed34.H], [1080, 1440])
})

test("the grid fills the sheet, margins included, and modules start on a baseline", () => {
  for (const f of Object.keys(C.FORMATS)) for (const cols of COLS) for (const baseline of [12, 17, 24, 48]) {
    const g = C.geometry(f, { ...C.defaultGrid(f), cols, baseline })
    near(g.right(cols - 1), g.W - g.m)
    near(g.foot(g.rows - 1), g.H - g.m)
    for (let r = 0; r < g.rows; r++) { const n = (g.top(r) - g.m) / g.base; near(n, Math.round(n), 1e-6) }
  }
  assert.equal(C.defaultGrid("story").cols, 4)
})

for (const f of Object.keys(C.FORMATS)) for (const cols of COLS) for (let n = 1; n <= C.MAX_PHOTOS; n++) {
  test(`compositions: ${f}, ${cols} columns, ${n} photos`, () => {
    const grid = { ...C.defaultGrid(f), cols }
    const list = C.layoutsFor(n, f, grid)
    assert.ok(list.length >= (cols === 3 ? 1 : 3), `only ${list.length}`)
    assert.notEqual(list[0].id, "tiles")
    const geo = C.geometry(f, grid)
    for (const l of list) {
      assert.equal(l.photos.length, n)
      for (const cell of l.photos) {
        assert.ok(cell.c >= 0 && cell.c + cell.cs <= cols && cell.r >= 0 && cell.r + cell.rs <= grid.rows, l.id)
        // a bleed only leaves from the edge it touches
        const has = (e) => cell.bleed.includes(e)
        assert.ok((!has("l") || cell.c === 0) && (!has("t") || cell.r === 0) && (!has("r") || cell.c + cell.cs === cols) && (!has("b") || cell.r + cell.rs === grid.rows), `${l.id} ${JSON.stringify(cell)}`)
        const fr = C.imageFrame(geo, { cell })
        assert.ok(fr.w > 0 && fr.h > 0)
      }
      if (f === "story") for (const t of Object.values(l.text)) assert.ok(t.area.r >= 1 && t.area.r + t.area.rs <= 7, `${l.id}: text under Instagram's controls`)
    }
  })
}

test("any grid the panel allows has a composition", () => {
  for (const f of Object.keys(C.FORMATS)) for (const cols of COLS) for (let rows = 4; rows <= 12; rows++) for (let n = 1; n <= 7; n++) {
    const [l] = C.layoutsFor(n, f, { ...C.defaultGrid(f), cols, rows })
    assert.equal(l.photos.length, n)
    for (const p of l.photos) assert.ok(p.cs >= 1 && p.rs >= 1 && p.c + p.cs <= cols && p.r + p.rs <= rows, `${f} ${cols}x${rows} ${n} ${l.id}`)
  }
})

test("moving lands on modules, keeps the size and stays on the sheet", () => {
  const geo = C.geometry("story", C.defaultGrid("story"))
  const cell = { c: 1, r: 1, cs: 2, rs: 3, bleed: "" }
  const f = C.imageFrame(geo, { cell })
  assert.deepEqual(C.moveImage(geo, cell, { ...f, x: f.x + 30, y: f.y - 40 }), cell)
  assert.deepEqual(C.moveImage(geo, cell, { ...f, x: f.x + geo.colW }), { ...cell, c: 2 })
  const far = C.moveImage(geo, cell, { ...f, x: 5000, y: 5000 })
  assert.deepEqual([far.c, far.r, far.cs, far.rs, far.bleed], [2, 5, 2, 3, "rb"])
})

test("resizing snaps each edge and never collapses", () => {
  const geo = C.geometry("feed", C.defaultGrid("feed"))
  for (const cell of [{ c: 0, r: 0, cs: 4, rs: 6, bleed: "ltrb" }, { c: 1, r: 2, cs: 1, rs: 1, bleed: "" }]) {
    const s = C.snapImage(geo, C.imageFrame(geo, { cell }))
    assert.deepEqual([s.c, s.r, s.cs, s.rs, [...s.bleed].sort().join("")], [cell.c, cell.r, cell.cs, cell.rs, [...cell.bleed].sort().join("")])
  }
  const s = C.snapImage(geo, { x: 500, y: 500, w: 3, h: 3 })
  assert.ok(s.cs >= 1 && s.rs >= 1)
})

test("text snaps to module edges first, then to the baseline grid", () => {
  const geo = C.geometry("feed", C.defaultGrid("feed"))
  assert.deepEqual(C.snapText(geo, { x: geo.left(1) + 9, w: geo.colW, top: geo.top(2) + 5, first: geo.top(2) + 100, last: geo.top(2) + 100 }), { c: 1, cs: 1, k: "top", i: 2 })
  assert.deepEqual(C.snapText(geo, { x: 0, w: 990, top: geo.foot(4) - 95, first: geo.foot(4) - 3, last: geo.foot(4) - 3 }), { c: 0, cs: 4, k: "bottom", i: 4 })
  assert.equal(C.snapText(geo, { x: 0, w: 990, top: geo.top(1) + 60, first: geo.top(1) + 90, last: geo.top(1) + 90 }).k, "base")
})

test("another grid keeps every address valid", () => {
  const a = C.geometry("story", C.defaultGrid("story"))
  for (const f of Object.keys(C.FORMATS)) for (const cols of COLS) for (const rows of [4, 6, 12]) {
    const b = C.geometry(f, { ...C.defaultGrid(f), cols, rows })
    for (const cell of [{ c: 0, r: 0, cs: 4, rs: 8, bleed: "lrtb" }, { c: 3, r: 7, cs: 1, rs: 1, bleed: "rb" }, { c: 1, r: 3, cs: 2, rs: 2, bleed: "" }]) {
      const n = C.regridCell(a, b, { type: "image", cell })
      assert.ok(n.cs >= 1 && n.rs >= 1 && n.c + n.cs <= cols && n.r + n.rs <= rows)
      assert.equal([...n.bleed].sort().join(""), [...cell.bleed].sort().join(""))
    }
    const t = C.regridCell(a, b, { type: "text", cell: { c: 0, cs: 4, k: "bottom", i: 6 } })
    assert.ok(t.cs === cols && t.i >= 0 && t.i < rows)
  }
})

test("cropping never stretches", () => {
  for (const fit of ["fill", "fit"]) for (const zoom of [1, 1.7, 4]) for (const [w, h] of [[4000, 3000], [800, 2000], [500, 500]]) {
    const frame = { x: 10, y: 20, w: 300, h: 500 }
    const r = C.cropRects({ w, h }, frame, { fit, zoom, x: 0.3, y: 0.8 })
    near(r.dw / r.sw, r.dh / r.sh, 1e-6)
    assert.ok(r.sx >= -1e-6 && r.sy >= -1e-6 && r.sx + r.sw <= w + 1e-6 && r.sy + r.sh <= h + 1e-6)
    if (fit === "fill") { near(r.dw, frame.w); near(r.dh, frame.h) }
  }
})

test("dragging a photo in its frame follows the finger and stops at the edge", () => {
  const photo = { w: 1000, h: 500 }, frame = { x: 0, y: 0, w: 400, h: 400 }
  const c = { fit: "fill", zoom: 1, x: 0.5, y: 0.5 }
  const before = C.cropRects(photo, frame, c), after = C.cropRects(photo, frame, C.panCrop(photo, frame, c, 40, 40))
  near((before.sx - after.sx) * 0.8, 40)
  assert.equal(C.panCrop(photo, frame, c, 9999, 0).x, 0)
})

test("the free block does not touch what is there", () => {
  const geo = C.geometry("feed", C.defaultGrid("feed"))
  const b = C.freeBlock(geo, [C.imageFrame(geo, { cell: { c: 0, r: 0, cs: 4, rs: 4, bleed: "" } })])
  assert.deepEqual([b.c, b.r, b.cs, b.rs], [0, 4, 4, 2])
  assert.equal(C.freeBlock(geo, [{ x: 0, y: 0, w: 1080, h: 1350 }]), null)
})

test("automatic ink reads on any paper", () => {
  for (const [hex] of [...C.BASES, ...C.PAPERS]) {
    const l = C.luminance(hex), i = C.luminance(C.inkOn(l))
    assert.ok((Math.max(l, i) + 0.05) / (Math.min(l, i) + 0.05) >= 4.5, hex)
  }
})

test("undo, redo and merged steps", () => {
  let t = 0
  const h = new C.History({ a: 0 }, { now: () => t })
  h.push({ a: 1 }, "s"); t = 100; h.push({ a: 2 }, "s"); t = 5000; h.push({ a: 3 }, "s")
  assert.deepEqual(h.undo(), { a: 2 })
  assert.deepEqual(h.undo(), { a: 0 })
  assert.equal(h.undo(), null)
  assert.deepEqual(h.redo(), { a: 2 })
  h.push({ a: 9 })
  assert.equal(h.canRedo, false)
})
