// Liquid Glass for the web: the shared button and the floating controls.
//
// Structure of a glass button (after Apple's iOS 26 kit, "Button - Liquid
// Glass": BG, Fill + Shadow, White Backing, Tint, Glass Effect, Text):
//   <button class="btn [primary]">
//     <span class="lg__bg">       backdrop: refraction (where it renders) + light blur
//     <span class="lg__fill">     translucent fill and the soft shadow
//     <span class="lg__backing">  white at 0.94, 0.5 px wider than the shape (prominent only)
//     <span class="lg__tint">     #0088FF, plus-darker over the backing (prominent only)
//     <span class="lg__glass">    rim light, edge shading, the specular that follows the pointer
//     <span class="lg__content">  the label: a 3-column grid so the text stays on the
//                                 geometric centre even with an icon beside it
//
// Refraction: a displacement map is drawn for each button size — the signed
// distance to the rounded rectangle gives, inside a bezel along the edge, a
// vector normal to the edge whose strength grows towards the rim (t²);
// the flat middle stays undisturbed and sharp. It is encoded as R = x, G = y
// around 128 and used by an SVG feDisplacementMap through
// `backdrop-filter: url(#…)`. Only Chromium draws an SVG filter in a
// backdrop-filter (WebKit bug 245510; Firefox fails silently for feImage and
// feDisplacementMap, Mozilla bug 1972363). `@supports` cannot tell: url() is
// valid syntax everywhere. So refraction is switched on only for Chromium
// (navigator.userAgentData brands), and every other engine keeps the CSS
// layers, which are designed to look finished without it.
// "Reduce transparency" turns the glass opaque; "reduce motion" stops the
// pointer-driven light.

const SVG_NS = "http://www.w3.org/2000/svg"
const BUTTON_LAYERS = ["lg__bg", "lg__fill", "lg__backing", "lg__tint", "lg__glass"]
const HOST_LAYERS = ["lg__bg", "lg__fill", "lg__glass"]

const forced = new URLSearchParams(location.search).get("glass") // "fallback" to test the other engines' look
const chromium = Boolean(navigator.userAgentData?.brands?.some((b) => b.brand === "Chromium"))
const lessTransparency = matchMedia("(prefers-reduced-transparency: reduce)")
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)")
export const refracts = () => chromium && forced !== "fallback" && !lessTransparency.matches

let defs = null
const filters = new Map() // "w×h×r×bezel×scale" → filter id

function svgDefs() {
  if (defs) return defs
  const svg = document.createElementNS(SVG_NS, "svg")
  svg.setAttribute("width", "0")
  svg.setAttribute("height", "0")
  svg.setAttribute("aria-hidden", "true")
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden"
  defs = document.createElementNS(SVG_NS, "defs")
  svg.append(defs)
  document.body.append(svg)
  return defs
}

/** signed distance from (x, y) to a rounded rectangle centred at 0 (negative inside) */
function sdRoundRect(x, y, hw, hh, r) {
  const qx = Math.abs(x) - hw + r, qy = Math.abs(y) - hh + r
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r
}

/** PNG data URL of the displacement map for a w×h rounded rectangle */
export function displacementMap(w, h, r, bezel) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const ctx = c.getContext("2d")
  const img = ctx.createImageData(w, h)
  const d = img.data
  const hw = w / 2, hh = h / 2
  r = Math.min(r, hw, hh)
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const x = px + 0.5 - hw, y = py + 0.5 - hh
      const s = sdRoundRect(x, y, hw, hh, r)
      let dx = 0, dy = 0
      const inset = -s
      if (inset >= 0 && inset < bezel) {
        // gradient of the distance field, pointing outward: the rim shows
        // what lies just beyond it, bent in, as the edge of a convex lens does
        // (pointing inward squeezes the middle into flat smears at the caps)
        const gx = sdRoundRect(x + 1, y, hw, hh, r) - sdRoundRect(x - 1, y, hw, hh, r)
        const gy = sdRoundRect(x, y + 1, hw, hh, r) - sdRoundRect(x, y - 1, hw, hh, r)
        const len = Math.hypot(gx, gy) || 1
        const t = 1 - inset / bezel
        const k = t * t
        dx = (gx / len) * k
        dy = (gy / len) * k
      }
      const i = (py * w + px) * 4
      d[i] = 128 + dx * 127
      d[i + 1] = 128 + dy * 127
      d[i + 2] = 128
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL()
}

function filterFor(w, h, r, bezel, scale) {
  const key = `${w}x${h}x${r}x${bezel}x${scale}`
  if (filters.has(key)) return filters.get(key)
  const id = `lg-${filters.size}`
  const f = document.createElementNS(SVG_NS, "filter")
  f.id = id
  f.setAttribute("x", "0")
  f.setAttribute("y", "0")
  f.setAttribute("width", "100%")
  f.setAttribute("height", "100%")
  f.setAttribute("color-interpolation-filters", "sRGB")
  const im = document.createElementNS(SVG_NS, "feImage")
  im.setAttribute("href", displacementMap(w, h, r, bezel))
  im.setAttribute("x", "0")
  im.setAttribute("y", "0")
  im.setAttribute("width", String(w))
  im.setAttribute("height", String(h))
  im.setAttribute("preserveAspectRatio", "none")
  im.setAttribute("result", "map")
  const dm = document.createElementNS(SVG_NS, "feDisplacementMap")
  dm.setAttribute("in", "SourceGraphic")
  dm.setAttribute("in2", "map")
  dm.setAttribute("scale", String(scale))
  dm.setAttribute("xChannelSelector", "R")
  dm.setAttribute("yChannelSelector", "G")
  f.append(im, dm)
  svgDefs().append(f)
  filters.set(key, id)
  return id
}

function applyRefraction(el) {
  const bg = el.querySelector(":scope > .lg__bg")
  if (!bg) return
  if (!refracts()) {
    bg.style.removeProperty("--lg-refract")
    el.classList.remove("lg--refract")
    return
  }
  const r = el.getBoundingClientRect()
  const w = Math.round(r.width), h = Math.round(r.height)
  if (w < 8 || h < 8) return
  const radius = Math.min(h / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || h / 2)
  // the bezel is the curved rim of the glass: about a third of the height
  const bezel = Math.max(6, Math.round(h * 0.42))
  const scale = Math.round(h * 0.3)
  const id = filterFor(w, h, Math.round(radius), bezel, scale)
  bg.style.setProperty("--lg-refract", `url(#${id})`)
  el.classList.add("lg--refract")
}

const resized = new Set()
let resizeTimer = 0
const ro = typeof ResizeObserver === "function"
  ? new ResizeObserver((entries) => {
      for (const e of entries) resized.add(e.target)
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => { for (const el of resized) applyRefraction(el); resized.clear() }, 120)
    })
  : null

function onPointer(e) {
  if (lessMotion.matches) return
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  el.style.setProperty("--lg-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`)
  el.style.setProperty("--lg-y", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`)
}

/** turns [el] into glass. Buttons get their label wrapped; containers (a group
 *  of icon buttons) only get the layers under their children. */
export function glassify(el) {
  if (el.dataset.lg) return
  const isButton = el.classList.contains("btn")
  el.dataset.lg = isButton ? "button" : "host"
  el.classList.add("lg")
  const layers = (isButton ? BUTTON_LAYERS : HOST_LAYERS).map((c) => {
    const s = document.createElement("span")
    s.className = c
    s.setAttribute("aria-hidden", "true")
    return s
  })
  if (isButton) {
    const content = document.createElement("span")
    content.className = "lg__content"
    // an icon (marked .lg__icon) sits in the first column; the empty third
    // column mirrors it, so the text is centred on the button, not the group
    const icon = el.querySelector(":scope > .lg__icon")
    const label = document.createElement("span")
    label.className = "lg__label"
    const lead = document.createElement("span")
    lead.className = "lg__lead"
    const trail = document.createElement("span")
    trail.className = "lg__trail"
    if (icon) lead.append(icon)
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 1 && n.tagName === "INPUT") continue
      label.append(n)
    }
    // inputs inside a label stay where they are (outside the visual layers)
    content.append(lead, label, trail)
    el.prepend(...layers)
    el.insertBefore(content, layers.at(-1).nextSibling)
  } else {
    el.prepend(...layers)
  }
  el.addEventListener("pointermove", onPointer)
  el.addEventListener("pointerenter", onPointer)
  applyRefraction(el)
  ro?.observe(el)
}

/** glass every matching element now and whenever new ones appear */
export function startGlass(root = document) {
  const sel = ".btn, .lg-host"
  const run = (node) => {
    if (node.nodeType !== 1) return
    if (node.matches?.(sel)) glassify(node)
    node.querySelectorAll?.(sel).forEach(glassify)
  }
  run(root.body ?? root)
  new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach(run) }).observe(root.body ?? root, { childList: true, subtree: true })
  // hidden screens measure 0×0: refresh their maps when they are shown
  new MutationObserver((ms) => {
    for (const m of ms) if (!m.target.hidden) m.target.querySelectorAll(".lg").forEach(applyRefraction)
  }).observe(root.body ?? root, { attributes: true, attributeFilter: ["hidden"], subtree: true })
  const refreshAll = () => document.querySelectorAll(".lg").forEach(applyRefraction)
  lessTransparency.addEventListener?.("change", refreshAll)
  document.documentElement.classList.toggle("lg-can-refract", refracts())
  document.documentElement.classList.toggle("lg-fallback", !refracts())
}
