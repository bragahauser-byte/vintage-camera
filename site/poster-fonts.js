// Poster Studio — the five typefaces, without shipping any of them.
//
// Futura, Times New Roman, Helvetica, Bodoni and Century are commercial
// fonts: this site may not serve their files. When the device has one (iPhone
// and Mac bring four of the five), the browser uses the installed copy through
// local(). When it does not, a free typeface of the same construction is
// served in its place, and the interface says which one is on screen.
//
// local() is asked for the exact face name, so the answer is honest: it fails
// when the face is missing, instead of quietly giving Arial for Helvetica as
// a plain font-family would on Windows.

const url = (f) => `url("fonts/${f}.woff2") format("woff2")`
const heros = { name: "TeX Gyre Heros", faces: { 400: url("texgyreheros-regular"), 700: url("texgyreheros-bold") } }
const termes = { name: "TeX Gyre Termes", faces: { 400: url("texgyretermes-regular"), 700: url("texgyretermes-bold") } }
const schola = { name: "TeX Gyre Schola", faces: { 400: url("texgyreschola-regular"), 700: url("texgyreschola-bold") } }
const spread = (src, weights) => Object.fromEntries(weights.map((w) => [w, src]))
const jost = { name: "Jost", faces: spread(url("jost-latin"), [300, 400, 500, 700, 900]) }
const moda = { name: "Bodoni Moda", faces: spread(url("bodoni-moda-latin"), [400, 500, 700, 900]) }

// face names as PostScript or full names, best first
export const FAMILIES = {
  helvetica: {
    name: "Helvetica", free: heros, generic: "sans-serif",
    local: {
      300: ["HelveticaNeue-Light", "Helvetica Neue Light", "Helvetica-Light"],
      400: ["HelveticaNeue", "HelveticaNeue-Roman", "Helvetica Neue", "Helvetica Neue Roman", "Helvetica"],
      500: ["HelveticaNeue-Medium", "Helvetica Neue Medium"],
      700: ["HelveticaNeue-Bold", "Helvetica Neue Bold", "Helvetica-Bold", "Helvetica Bold"],
      900: ["HelveticaNeue-Black", "Helvetica Neue Black"],
    },
  },
  futura: {
    name: "Futura", free: jost, generic: "sans-serif",
    local: {
      300: ["Futura-Light", "Futura Light", "FuturaPT-Light", "FuturaStd-Light", "FuturaCyrillicLight"],
      400: ["Futura-Book", "Futura Book", "FuturaPT-Book", "FuturaStd-Book", "FuturaCyrillicBook"],
      500: ["Futura-Medium", "Futura Medium", "FuturaPT-Medium", "FuturaStd-Medium", "FuturaCyrillicMedium"],
      700: ["Futura-Bold", "Futura Bold", "FuturaPT-Bold", "FuturaStd-Bold", "FuturaCyrillic-Bold"],
      800: ["Futura-ExtraBold", "Futura Extra Bold", "FuturaPT-ExtraBold", "FuturaStd-ExtraBold", "FuturaCyrillic-ExtraBold"],
    },
  },
  times: {
    name: "Times New Roman", free: termes, generic: "serif",
    local: { 400: ["TimesNewRomanPSMT", "Times New Roman"], 700: ["TimesNewRomanPS-BoldMT", "Times New Roman Bold"] },
  },
  bodoni: {
    name: "Bodoni", free: moda, generic: "serif",
    local: {
      400: ["BodoniSvtyTwoITCTT-Book", "Bodoni 72 Book", "BodoniMT", "Bodoni MT", "BodoniStd", "Bodoni Std Roman", "Bodoni"],
      700: ["BodoniSvtyTwoITCTT-Bold", "Bodoni 72 Bold", "BodoniMT-Bold", "Bodoni MT Bold", "BodoniStd-Bold", "Bodoni-Bold"],
    },
  },
  century: {
    name: "Century", free: schola, generic: "serif",
    local: {
      400: ["CenturyExpandedBT-Roman", "Century Expanded", "CenturySchoolbook", "Century Schoolbook", "CenturySchoolbookBT-Roman", "Century"],
      700: ["CenturyExpandedBT-Bold", "CenturySchoolbook-Bold", "Century Schoolbook Bold", "CenturySchoolbookBT-Bold"],
    },
  },
}
export const WEIGHT_NAMES = { 300: "Leve", 400: "Regular", 500: "Médio", 700: "Negrito", 800: "Extranegrito", 900: "Black" }

const PROBE = "ãçéíõúÃÇÉ"
// id → {weights: [{weight, face, local, gaps}]}
const found = new Map()
let ready = null

async function localFace(css, weight, names) {
  for (const n of names) {
    try { return { name: n, face: await new FontFace(css, `local("${n}")`, { weight: String(weight) }).load() } } catch {}
  }
  return null
}
/** accents the installed face does not have: the browser would borrow them */
function gaps(css, weight) {
  const ctx = document.createElement("canvas").getContext("2d")
  const w = (ch, generic) => { ctx.font = `${weight} 200px "${css}", ${generic}`; return ctx.measureText(ch).width }
  return [...PROBE].some((ch) => Math.abs(w(ch, "monospace") - w(ch, "serif")) > 0.5)
}

/** finds what this device has and registers the faces. Nothing is downloaded here. */
export function prepareFonts() {
  ready ??= Promise.all(Object.entries(FAMILIES).map(async ([id, fam]) => {
    const css = `VC ${fam.name}`, freeCss = `${css} Livre`
    const weights = []
    for (const [w, names] of Object.entries(fam.local)) {
      const hit = await localFace(css, w, names)
      if (!hit) continue
      document.fonts.add(hit.face)
      weights.push({ weight: Number(w), face: hit.name, local: true })
    }
    for (const x of weights) x.gaps = gaps(css, x.weight)
    // an installed family with a regular and a bold stands on its own; a
    // single installed face is completed by the free typeface, and says so
    const complete = weights.some((x) => x.weight < 600) && weights.some((x) => x.weight >= 600)
    for (const [w, src] of Object.entries(fam.free.faces)) {
      document.fonts.add(new FontFace(freeCss, src, { weight: String(w) }))
      if (complete || weights.some((x) => x.weight === Number(w))) continue
      document.fonts.add(new FontFace(css, src, { weight: String(w) }))
      weights.push({ weight: Number(w), face: fam.free.name, local: false, gaps: false })
    }
    weights.sort((a, b) => a.weight - b.weight)
    found.set(id, weights)
  }))
  return ready
}

export const weightsOf = (id) => found.get(id) ?? []
export function faceOf(id, weight) {
  const list = weightsOf(id)
  return list.reduce((best, x) => (!best || Math.abs(x.weight - weight) < Math.abs(best.weight - weight) ? x : best), null)
}
/** the CSS font of a text at [size] pixels */
export function cssFont(id, weight, size) {
  const fam = FAMILIES[id] ?? FAMILIES.helvetica
  const f = faceOf(id, weight)
  const css = `VC ${fam.name}`
  return `${f?.weight ?? weight} ${size}px "${css}"${f?.gaps ? `, "${css} Livre"` : ""}, ${fam.generic}`
}
export const cssFamily = (id) => `"VC ${FAMILIES[id].name}", ${FAMILIES[id].generic}`

/** what is really on screen, in words */
export function describe(id, weight, text = "") {
  const fam = FAMILIES[id], f = faceOf(id, weight)
  if (!f) return ""
  if (!f.local) return `${fam.name} não está neste aparelho neste peso. O pôster usa ${f.face}, uma alternativa livre com o mesmo desenho de base.`
  const odd = f.gaps && /[^\x00-\x7F]/.test(text)
  return `Fonte instalada neste aparelho: ${f.face}.${f.gaps ? ` Ela não tem todos os acentos${odd ? `: as letras que faltam saem em ${fam.free.name}` : ` (as que faltarem saem em ${fam.free.name})`}.` : ""}`
}

/** resolves when every face the layers use is loaded; false if one failed */
export async function loadFonts(layers) {
  await prepareFonts()
  const jobs = layers.filter((l) => l.type === "text" && !l.hidden).map((l) => document.fonts.load(cssFont(l.font, l.weight, 100), l.text || "A"))
  const res = await Promise.allSettled(jobs)
  return res.every((r) => r.status === "fulfilled" && r.value.length > 0)
}
