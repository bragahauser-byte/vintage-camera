// Catalogue → engine profile.
//
// One configuration is a body, a lens, a frame, an emulsion and a scan. This
// module joins them into the flat JSON the engine reads (lib/engine/profile.dart
// and film.dart). It runs in the page (when the user swaps the lens, the film
// or the frame) and in the build (tool/research/build.mjs writes the default
// profile of every configuration, which the tests read). Plain ES module, no
// dependencies.
//
// Derivations done here (each documented in docs/camera-research):
//  · spectral matrix: each sRGB primary is taken as a box spectrum (blue
//    400–500 nm, green 500–600, red 600–700, equal energy); the exposure each
//    film layer receives from it is the integral of 10^(log sensitivity) over
//    the box. Rows are normalised so a grey exposes the three layers equally.
//    This is an approximation: real scene spectra are not boxes.
//  · MTF50 per layer, from the published MTF curve (linear interpolation of
//    response vs log frequency); a gaussian with the same MTF50 has
//    σ = √(ln 2 / 2) / (π · f50) mm.
//  · granularity: Fujifilm publishes diffuse RMS (48 µm aperture). Kodak
//    publishes Print Grain Index, which Kodak says cannot be converted to RMS;
//    the app scales the Superia value by 6 % per 4 PGI (approximation, see the
//    emulsion notes).

export const LEGACY_FILM_BODIES = ["contax-t2", "lomo-lc-a"]

const log2 = (x) => Math.log(x) / Math.LN2
const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d
const byId = (list, id) => list.find((x) => x.id === id)

function interp(pts, x) {
  if (!pts?.length) return 0
  if (x <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = pts[i - 1], [c, d] = pts[i]
    if (x <= c) return c === a ? b : b + ((d - b) * (x - a)) / (c - a)
  }
  return pts[pts.length - 1][1]
}

/** 3×3 matrix (rows: film layer r, g, b; columns: sRGB r, g, b) */
export function spectralMatrix(sens) {
  const boxes = { r: [600, 700], g: [500, 600], b: [400, 500] }
  const layer = (pts, [lo, hi]) => {
    let s = 0
    for (let nm = lo; nm < hi; nm += 2.5) s += 10 ** interp(pts, nm + 1.25)
    return s
  }
  const rows = ["r", "g", "b"].map((k) => ["r", "g", "b"].map((c) => layer(sens[k], boxes[c])))
  return rows.flatMap((row) => {
    const t = row[0] + row[1] + row[2]
    return row.map((v) => round(v / t, 4))
  })
}

/** cycles/mm where the curve crosses 50 % (curves in percent) */
export function mtf50(pts) {
  if (!pts?.length) return null
  const s = [...pts].sort((a, b) => a[0] - b[0])
  for (let i = 1; i < s.length; i++) {
    const [f0, r0] = s[i - 1], [f1, r1] = s[i]
    if (r0 >= 50 && r1 < 50) {
      const t = (r0 - 50) / (r0 - r1)
      return round(10 ** (Math.log10(f0) + t * (Math.log10(f1) - Math.log10(f0))), 1)
    }
  }
  return s[s.length - 1][1] >= 50 ? s[s.length - 1][0] : s[0][0]
}

/** gamma (slope) of a characteristic curve between −1 and +1 log H around the reference */
export function gammaOf(curve) {
  return round((interp(curve, 1) - interp(curve, -1)) / 2, 3)
}

function rmsOf(cat, em) {
  if (em.grain?.rms48) return em.grain.rms48
  if (em.grainSubstitute) return rmsOf(cat, byId(cat.emulsions, em.grainSubstitute))
  const base = byId(cat.emulsions, "portra400")
  return round(base.grain.rms48 * 1.06 ** ((em.pgi135 - base.pgi135) / 4), 5)
}

/** the film block the engine's emulsion path reads */
export function filmBlock(cat, emId) {
  const em = byId(cat.emulsions, emId)
  const data = cat.filmData[em.curvesSubstitute ?? em.id]
  const mtfData = cat.filmData[em.mtfSubstitute ?? em.id]?.mtf ?? cat.filmData[em.id]?.mtf
  const curves = data.curves
  let f50
  if (mtfData?.y) {
    const y = mtf50(mtfData.y)
    f50 = [y * 0.85, y, y * 1.1]
  } else f50 = ["r", "g", "b"].map((k) => mtf50(mtfData[k]))
  return {
    emulsion: em.id,
    name: em.name,
    iso: em.iso,
    process: em.process,
    curves,
    curvesFrom: em.curvesSubstitute ?? em.id,
    gamma: ["r", "g", "b"].map((k) => gammaOf(curves[k])),
    matrix: spectralMatrix(data.sensitivity),
    mtf50: f50.map((v) => round(v, 1)),
    mtfFrom: mtfData?.y ? "superia400" : em.mtfSubstitute ?? em.id,
    rms48: rmsOf(cat, em),
    lab: { under: em.lab.under, over: em.lab.over },
    interimage: em.interimage.value,
    warmth: em.warmth?.value ?? 0,
    halation: em.halation ? { thresholdStops: em.halation.thresholdStops, radiusMm: em.halation.radiusMm, strength: em.halation.strength, weights: em.halation.weights } : null,
    basis: {
      curves: em.curvesSubstitute ? `substitute: curvas de ${em.curvesSubstitute} (o fabricante não publica)` : "fact: digitalizadas da ficha técnica",
      matrix: "derived (aproximação de espectros em caixa)",
      mtf50: em.mtfSubstitute ? `substitute: MTF de ${em.mtfSubstitute}` : "derived da MTF publicada",
      rms48: em.grain.basis,
      lab: em.lab.basis,
      interimage: em.interimage.basis,
      halation: em.halation?.basis ?? null,
    },
  }
}

/** live-preview approximations of the film (look.js has no curves): tone and colour knobs */
function previewRender(film) {
  const g = film.gamma.reduce((a, b) => a + b, 0) / 3
  return {
    tone: { contrast: round(0.86 + (g - 0.55) * 0.9, 3), toe: 0.12, shoulder: 0.45, blackLift: 0.02, basis: "approximation", note: "só a prévia ao vivo; a foto usa as curvas da emulsão" },
    color: { saturation: round(1 + film.interimage * 0.5 - 0.06, 3), tempShift: round(film.warmth * 2, 3), tint: 0, basis: "approximation", note: "só a prévia ao vivo" },
  }
}

/** LensParams (the existing engine knobs) for one aperture */
export function lensRender(lens, fNumber) {
  const o = lens.optics
  const stops = Math.max(0, 2 * log2(fNumber / lens.maxAperture))
  const left = Math.max(0, 1 - stops / Math.max(0.5, o.clearStops))
  const vEv = o.vignetteEv * (0.12 + 0.88 * left)
  return {
    vignette: round(1 - 2 ** -vEv, 3),
    vignetteSoftness: 0.85,
    // barrel % at the corner → sampling factor k in x·(1 + k·r²)
    distortion: round(o.distortionPct / 100, 4),
    // lateral CA: px at the border of a 5616 px wide file → px at the corner of a 1000 px edge
    chromaticAberration: round((o.caPx * 1000) / 5616 * 1.25, 3),
    edgeBlur: round(o.edgeSoft * 1.6 * (0.25 + 0.75 * left), 3),
    centerSharpRadius: 0.45,
    basis: "derived",
    note: `de ${lens.name} a f/${fNumber}`,
  }
}

/**
 * Joins a configuration (or a legacy 35 mm body) with optional overrides
 * {emulsion, lens, frame, body}. [legacyProfiles] maps a legacy id to its
 * profile JSON (only needed for the bodies of the old profiles).
 */
export function compose(cat, configId, over = {}, legacyProfiles = {}) {
  const cfg = byId(cat.configs, configId) ?? { id: configId, body: `legacy:${configId}`, emulsion: "superia400", name: configId }
  const bodyId = over.body ?? cfg.body
  const body = byId(cat.bodies, bodyId)
  const emId = over.emulsion ?? cfg.emulsion
  const em = byId(cat.emulsions, emId)
  const film = filmBlock(cat, emId)
  const scan = byId(cat.scans, over.scan ?? "lab")
  film.scan = { contrast: scan.contrast, lo: scan.lo, hi: scan.hi, saturation: scan.saturation, sharpen: scan.sharpen, profile: scan.id }

  if (body.legacy) {
    // an old profile's body and lens with a catalogue film in it
    const base = JSON.parse(JSON.stringify(legacyProfiles[body.legacy]))
    base.id = `${body.legacy}+${emId}`
    base.name = `${base.name} — ${em.short}`
    base.exposure.filmIso = em.iso
    base.exposure.latitude = { over: film.lab.over, under: film.lab.under }
    base.exposure.note = `${em.short} no corpo da ${base.name.split(" — ")[0]}; ISO ${em.iso}`
    Object.assign(base.render, previewRender(film))
    base.render.grain = { type: "film", amount: 0, size: 1, basis: "derived", note: "o grão vem da emulsão (film.rms48)" }
    base.film = { ...film, frameMm: base.format.frameMm ?? [36, 24] }
    base.catalog = { config: configId, body: bodyId, lens: null, emulsion: emId, frame: "135" }
    return base
  }

  const frameId = over.frame ?? cfg.frame ?? body.defaultFrame ?? body.frames[0]
  const frame = cat.frames[frameId]
  const lensId = body.fixedLens ?? over.lens ?? cfg.lens ?? body.defaultLens
  const lens = byId(cat.lenses, lensId)
  const [fw, fh] = frame.mm
  const prog = body.program
  const focal = lens.focalMm
  // program line: from (full aperture, the slowest hand-holdable time) to (f/22, the fastest time)
  const start = [...(prog.line?.[0] ?? [lens.maxAperture, Math.max(body.shutterRangeS[0], Math.min(1 / 30, 1 / (focal ?? 50)))])]
  const end = [...(prog.line?.[1] ?? [lens.minAperture, body.shutterRangeS[0]])]
  start[0] = Math.max(start[0], lens.maxAperture)
  const typical = Math.min(lens.minAperture, lens.maxAperture * 2) // one or two stops down, for the live preview
  const p = {
    id: over.emulsion || over.lens || over.frame || over.body ? `${configId}~${[frameId, lensId, emId].join("-")}` : configId,
    name: `${body.short} — ${em.short}`,
    decade: body.decade,
    technology: body.technology,
    version: 2,
    accessed: cat.accessed,
    format: {
      aspect: round(Math.max(fw, fh) / Math.min(fw, fh), 4),
      frameMm: [Math.max(fw, fh), Math.min(fw, fh)],
      filmFormat: frame.format,
      frameName: frame.name,
      basis: frame.basis,
      note: frame.note ?? `${frame.format}, ${frame.name}`,
    },
    optics: {
      focalMm: focal,
      fNumber: lens.maxAperture,
      minFocusM: lens.minFocusM,
      lens: lens.id,
      lensName: lens.name,
      model: lens.optics,
      maxAperture: lens.maxAperture,
      basis: lens.id === "unspecified" ? "fact" : "fact",
      note: lens.note ?? lens.construction,
    },
    exposure: {
      mode: "auto",
      shutterRangeS: body.shutterRangeS,
      apertureRange: [lens.maxAperture, lens.minAperture],
      program: { start, end },
      filmIso: em.iso,
      latitude: { over: film.lab.over, under: film.lab.under },
      basis: prog.basis,
      note: prog.note,
    },
    flash: { type: body.flash.type === "hotshoe-external" ? "hotshoe-external" : "none", basis: body.flash.basis, note: body.flash.note },
    render: {
      monochrome: false,
      ...previewRender(film),
      lens: lens.id === "unspecified" ? { vignette: 0, distortion: 0, chromaticAberration: 0, edgeBlur: 0, basis: "fact", note: "sem lente definida" } : lensRender(lens, typical),
      grain: { type: "film", amount: 0, size: 1, basis: "derived", note: "o grão vem da emulsão (film.rms48)" },
      sharpen: { amount: film.scan.sharpen, radius: 0.8 },
      detail: { maxLongEdge: frame.format === "120" ? 4200 : 3600, basis: "tuned" },
    },
    film: { ...film, frameMm: [Math.max(fw, fh), Math.min(fw, fh)] },
    catalog: { config: configId, body: bodyId, lens: lensId, emulsion: emId, frame: frameId },
  }
  return p
}

/** what may be swapped in a configuration, with the real compatibility rules */
export function choices(cat, configId) {
  const cfg = byId(cat.configs, configId)
  const legacy = !cfg && LEGACY_FILM_BODIES.includes(configId)
  const body = legacy ? byId(cat.bodies, `legacy:${configId}`) : byId(cat.bodies, cfg.body)
  const format = body.format
  return {
    emulsions: cat.emulsions.filter((e) => e.formats.includes(format) && (!body.iso || (e.iso >= body.iso[0] && e.iso <= body.iso[1]))),
    lenses: body.fixedLens || legacy ? [] : cat.lenses.filter((l) => l.mount === body.mount),
    frames: (body.frames ?? []).map((id) => ({ id, ...cat.frames[id] })),
    bodies: cfg?.choose?.includes("body") ? cat.bodies.filter((b) => b.format === "135" && !b.legacy && (!b.iso || true)) : [],
  }
}
