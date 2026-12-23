// Builds the web preview into dist/site:
//   node tool/site/build.mjs [outDir]
// Copies site/ (page, styles, scripts, samples), the ten camera profiles, and
// a cameras.json made from the research sheets (spec tables with source and
// confidence), so the page never restates a fact the research does not hold.
// The engine (engine.js) is compiled separately with dart compile js.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { execSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../../", import.meta.url))
const out = process.argv[2] ?? join(root, "dist/site")
const research = join(root, "docs/camera-research")

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
// the sample renders stay in the repository (README credits) but are not
// published: the site is only the camera
cpSync(join(root, "site"), out, { recursive: true, filter: (src) => !/[\\/]samples([\\/]|$)/.test(src) })
mkdirSync(join(out, "profiles"), { recursive: true })

const order = [
  "brownie-hawkeye-flash", "instamatic-104", "polaroid-sx70", "lomo-lc-a", "sony-ccd-tr55",
  "kodak-funsaver", "contax-t2", "olympus-mju-ii", "canon-sd1000", "fujifilm-f30",
]
// the catalogue: bodies, lenses, frames, films and the configurations 11–16
const catalog = JSON.parse(readFileSync(join(research, "parameters", "catalog.json"), "utf8"))
cpSync(join(research, "parameters", "catalog.json"), join(out, "catalog.json"))
order.push(...catalog.configs.map((c) => c.id))
const sheets = readdirSync(research).filter((f) => /^\d\d-.*\.md$/.test(f))

const cameras = order.map((id) => {
  const profile = JSON.parse(readFileSync(join(research, "parameters", `${id}.json`), "utf8"))
  cpSync(join(research, "parameters", `${id}.json`), join(out, "profiles", `${id}.json`))
  const sheet = sheets.find((f) => f.slice(3, -3) === id)
  const md = readFileSync(join(research, sheet), "utf8")
  // "## Especificação" table: | Item | Valor | Fonte | Evidência | Confiança |
  const spec = []
  const block = md.split("## Especificação")[1]?.split("\n## ")[0] ?? ""
  for (const line of block.split("\n")) {
    const cells = line.split("|").slice(1, -1).map((c) => c.trim())
    if (cells.length < 5 || cells[0] === "Item" || /^-+$/.test(cells[0])) continue
    if (cells[4] === "—") continue // not confirmed in a source that could be read
    spec.push({ item: cells[0], value: cells[1], confidence: cells[4] })
  }
  const cfg = catalog.configs.find((c) => c.id === id)
  return {
    id,
    name: cfg ? cfg.name : profile.name,
    ...(cfg ? { short: cfg.short, sub: cfg.short.split(" · ")[1] ?? "", config: true } : {}),
    decade: profile.decade,
    technology: profile.technology,
    aspect: profile.format.aspect,
    frame: profile.format.frame ?? null,
    video: profile.format.video === true,
    digital: Boolean(profile.sensor),
    exposure: profile.exposure.mode,
    filmIso: profile.exposure.filmIso ?? null,
    isoRange: profile.exposure.isoRange ?? null,
    flash: profile.flash?.type ?? "none",
    sheet: `https://github.com/bragahauser-byte/vintage-camera/blob/main/docs/camera-research/${sheet}`,
    spec,
  }
})
writeFileSync(join(out, "cameras.json"), JSON.stringify(cameras, null, 1))
writeFileSync(join(out, ".nojekyll"), "")

// Cache busting. GitHub Pages serves every file with max-age=600, so after a
// publish a browser can pair the new page with the old script, style or
// engine for ten minutes. Every reference between our own files carries the
// version of this build, so one release is always loaded together.
const version = (process.env.GITHUB_SHA ?? (() => {
  try { return execSync("git rev-parse HEAD", { cwd: root }).toString().trim() } catch { return String(Date.now()) }
})()).slice(0, 10)
const stamp = (file, pairs) => {
  let t = readFileSync(join(out, file), "utf8")
  for (const [from, to] of pairs) {
    if (!t.includes(from)) throw new Error(`${file}: referência não encontrada: ${from}`)
    t = t.split(from).join(to)
  }
  writeFileSync(join(out, file), t)
}
const v = `?v=${version}`
stamp("index.html", [['href="tokens.css"', `href="tokens.css${v}"`], ['href="camera.css"', `href="camera.css${v}"`], ['href="poster.css"', `href="poster.css${v}"`], ['src="camera.js"', `src="camera.js${v}"`], ['href="manifest.webmanifest"', `href="manifest.webmanifest${v}"`], ['href="favicon.ico"', `href="favicon.ico${v}"`]])
stamp("camera.js", [
  ...["look", "store", "home", "glass", "compose"].map((m) => [`from "./${m}.js"`, `from "./${m}.js${v}"`]),
  ['import("./poster.js")', `import("./poster.js${v}")`],
  ['new Worker("worker.js")', `new Worker("worker.js${v}")`],
  ["fetch(`profiles/${id}.json`)", "fetch(`profiles/${id}.json" + v + "`)"],
  ['fetch("cameras.json")', `fetch("cameras.json${v}")`],
  ['fetch("catalog.json")', `fetch("catalog.json${v}")`],
])
stamp("poster.js", [
  ...["core", "fonts", "print", "render", "store"].map((m) => [`from "./poster-${m}.js"`, `from "./poster-${m}.js${v}"`]),
  ['new Worker("poster-heic.js")', `new Worker("poster-heic.js${v}")`],
])
stamp("poster-render.js", ["core", "fonts", "print"].map((m) => [`from "./poster-${m}.js"`, `from "./poster-${m}.js${v}"`]))
stamp("poster-print.js", [['from "./poster-core.js"', `from "./poster-core.js${v}"`]])
stamp("worker.js", [['importScripts("engine.js")', `importScripts("engine.js${v}")`]])
console.log(`site → ${out} (${cameras.length} câmeras e configurações, versão ${version})`)
