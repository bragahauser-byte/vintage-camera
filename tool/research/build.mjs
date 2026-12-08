// node tool/research/build.mjs — writes the camera fiches and parameter JSONs
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { cameras, ACCESS } from "./cameras.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const docs = join(root, "docs", "camera-research")
mkdirSync(join(docs, "parameters"), { recursive: true })

const round = (v) => (typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v)
const clean = (o) => JSON.parse(JSON.stringify(o, (_, v) => round(v)))

// what each basis means, repeated in every fiche
const legend = `| basis | significa |
|---|---|
| fact | está em fonte citada abaixo |
| derived | calculado a partir de fatos (fórmula na nota) |
| approximation | fontes divergem ou dão uma faixa; o valor fica dentro dela |
| tuned | escolha visual sem medição; pendente de A/B controlado |`

function flatten(obj, prefix = "") {
  const rows = []
  for (const [k, v] of Object.entries(obj)) {
    if (k === "basis" || k === "note") continue
    if (v && typeof v === "object" && !Array.isArray(v)) {
      if ("basis" in v) rows.push([prefix + k, v.basis, v.note ?? ""])
      rows.push(...flatten(v, prefix + k + ".").filter((r) => r[1] !== undefined))
    }
  }
  return rows
}

cameras.forEach((c, i) => {
  const n = String(i + 1).padStart(2, "0")
  const json = clean({ id: c.id, name: c.name, decade: c.decade, technology: c.technology, version: 1, accessed: ACCESS, ...c.params })
  writeFileSync(join(docs, "parameters", `${c.id}.json`), JSON.stringify(json, null, 2) + "\n")

  const facts = c.facts
    .map(([item, value, src, ev, conf]) => `| ${item} | ${value} | ${src} | ${ev.replace(/\|/g, "\\|")} | ${conf} |`)
    .join("\n")
  const basisRows = flatten(c.params)
    .map(([k, b, note]) => `| \`${k}\` | ${b} | ${note} |`)
    .join("\n")
  const md = `# ${c.name}

${c.decade} · ${c.technology}

Fontes acessadas em ${ACCESS}. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
${facts}

## Parâmetros implementados

Arquivo: [\`parameters/${c.id}.json\`](parameters/${c.id}.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
${basisRows}

${legend}

## O que falta para subir a confiança

- Ler a fonte primária que ficou inacessível (ver a tabela no README).
- Fotografar as cenas de teste (\`docs/camera-research/known-limitations.md#validação\`) e comparar lado a lado com amostras legítimas desta câmera, com histograma e ΔE2000 na carta de cor.
`
  writeFileSync(join(docs, `${n}-${c.id}.md`), md)
})
console.log(`${cameras.length} fichas e parâmetros escritos em ${docs}`)

// ── modular catalogue (configurations 11–16) ────────────────────────────────
import * as catalog from "./catalog.mjs"
import { compose, choices, LEGACY_FILM_BODIES } from "../../site/compose.js"
import { readFileSync } from "node:fs"

const filmData = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "film-data", "film-data.json"), "utf8"))
const cat = clean({
  accessed: catalog.ACCESS2,
  sources: catalog.sources,
  frames: catalog.frames,
  lenses: catalog.lenses,
  emulsions: catalog.emulsions,
  scans: catalog.scans,
  metering: catalog.metering,
  bodies: catalog.bodies,
  configs: catalog.configs,
  filmData,
})
writeFileSync(join(docs, "parameters", "catalog.json"), JSON.stringify(cat) + "\n")
const legacy = Object.fromEntries(LEGACY_FILM_BODIES.map((id) => [id, JSON.parse(readFileSync(join(docs, "parameters", `${id}.json`), "utf8"))]))

const src = (codes) => codes.split(/,\s*/).map((c) => (catalog.sources[c] ? `[${c}](${catalog.sources[c].url})` : c)).join(", ")
const factRows = (facts) => facts.map(([item, value, codes, conf]) => `| ${item} | ${value.replace(/\|/g, "\\|")} | ${src(codes)} | ${conf} |`).join("\n")
const fmt = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === "number" ? round(x) : x)).join(" / ") : v)

for (const cfg of catalog.configs) {
  const p = compose(cat, cfg.id, {}, legacy)
  writeFileSync(join(docs, "parameters", `${cfg.id}.json`), JSON.stringify(clean(p), null, 1) + "\n")
  const body = catalog.bodies.find((b) => b.id === cfg.body)
  const em = catalog.emulsions.find((e) => e.id === cfg.emulsion)
  const lens = catalog.lenses.find((l) => l.id === p.catalog.lens)
  const ch = choices(cat, cfg.id)
  const f = p.film
  const md = `# ${cfg.n} · ${cfg.name}

Configuração do catálogo modular: corpo **${body.name}**, lente **${lens.name}**, quadro **${catalog.frames[p.catalog.frame].name}**, emulsão **${em.name}**, digitalização **laboratório (inversão neutra)**.
Fonte única: [\`tool/research/catalog.mjs\`](../../tool/research/catalog.mjs) e [\`film-data/film-data.json\`](../../tool/research/film-data/film-data.json); composição em [\`site/compose.js\`](../../site/compose.js). Fontes acessadas em ${catalog.ACCESS2}.

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
${[...body.facts.map((r) => ["Corpo · " + r[0], r[1], r[2], r[3]]), ...em.facts.map((r) => ["Filme · " + r[0], r[1], r[2], r[3]])]
  .map(([item, value, codes, conf]) => `| ${item} | ${value.replace(/\|/g, "\\|")} | ${src(codes)} | ficha | ${conf} |`).join("\n")}

## O que pode ser trocado

- Emulsões compatíveis (formato ${body.format}): ${ch.emulsions.map((e) => e.short).join(", ")}
${ch.lenses.length ? `- Lentes (montagem ${body.mount}): ${ch.lenses.map((l) => l.short).join(", ")}. A lente usada fica registrada em cada foto.\n` : `- Lente: ${body.fixedLens ? `fixa (${lens.name})` : "não especificada: nenhuma óptica é inventada"}\n`}${ch.frames.length > 1 ? `- Quadros: ${ch.frames.map((x) => x.name).join(", ")}\n` : ""}
## Parâmetros derivados (perfil padrão)

Arquivo: [\`parameters/${cfg.id}.json\`](parameters/${cfg.id}.json).

| Parâmetro | Valor | basis |
|---|---|---|
| Curvas características | ${f.curvesFrom === em.id ? em.short : `${f.curvesFrom} (substituto)`} | ${f.basis.curves} |
| Gama R/G/B (−1 a +1 log H) | ${fmt(f.gamma)} | derived |
| Matriz espectral (camadas × sRGB) | ${fmt(f.matrix)} | ${f.basis.matrix} |
| MTF50 R/G/B (ciclos/mm) | ${fmt(f.mtf50)} | ${f.basis.mtf50} |
| Granulação RMS (48 µm) | ${f.rms48} | ${f.basis.rms48} |
| Correção do laboratório (stops sub/sobre) | ${f.lab.under} / ${f.lab.over} | ${f.basis.lab} |
| Interimagem (saturação entre camadas) | ${f.interimage} | ${f.basis.interimage} |
${f.halation ? `| Halation (limiar, raio, força) | ${f.halation.thresholdStops} stops sobre o cinza, ${f.halation.radiusMm} mm, ${f.halation.strength} | ${f.basis.halation} |\n` : ""}| Programa de exposição | f/${round(p.exposure.program.start[0])} ${round(1 / p.exposure.program.start[1])}⁻¹ s → f/${round(p.exposure.program.end[0])} ${round(1 / p.exposure.program.end[1])}⁻¹ s | ${p.exposure.basis} |

${p.exposure.note ?? ""}

## Limitações

Ver [known-limitations.md](known-limitations.md#catálogo-modular-e-emulsões). Nenhuma comparação A/B com fotos reais desta configuração foi feita ainda: as curvas e a granulação são dos fabricantes; a digitalização e a interimagem são escolhas (tuned).
`
  writeFileSync(join(docs, `${cfg.n}-${cfg.id}.md`), md)
}

// one sheet per emulsion and per body, and the compatibility table
mkdirSync(join(docs, "films"), { recursive: true })
for (const em of catalog.emulsions) {
  const f = compose(cat, "generic135-superia400", { emulsion: em.formats.includes("135") ? em.id : "superia400" }, legacy).film
  writeFileSync(join(docs, "films", `${em.id}.md`), `# ${em.name}

ISO ${em.iso} · ${em.process} · ${em.formats.join(", ")} · ${em.balance}

| Item | Valor | Fonte | Confiança |
|---|---|---|---|
${factRows(em.facts)}

## Como entra no motor

| Parâmetro | Valor | basis | Nota |
|---|---|---|---|
| Curvas | ${em.curvesSubstitute ? `de ${em.curvesSubstitute}` : "próprias"} | ${f.basis.curves} | |
| Gama R/G/B | ${fmt(f.gamma)} | derived | |
| Matriz espectral | ${fmt(f.matrix)} | derived | caixas de 100 nm por primária sRGB |
| MTF50 R/G/B | ${fmt(f.mtf50)} ciclos/mm | ${f.basis.mtf50} | |
| RMS 48 µm | ${f.rms48} | ${em.grain.basis} | ${em.grain.note} |
| Laboratório | ${em.lab.under} sub / ${em.lab.over} sobre | ${em.lab.basis} | ${em.lab.note} |
| Interimagem | ${em.interimage.value} | ${em.interimage.basis} | ${em.interimage.note ?? ""} |
| Calor | ${em.warmth?.value ?? 0} | ${em.warmth?.basis ?? "—"} | ${em.warmth?.note ?? ""} |
${em.halation ? `| Halation | limiar ${em.halation.thresholdStops} stops, ${em.halation.radiusMm} mm, força ${em.halation.strength}, pesos R/G/B ${em.halation.weights.join("/")} | ${em.halation.basis} | ${em.halation.note} |\n` : ""}`)
}
mkdirSync(join(docs, "bodies"), { recursive: true })
for (const b of catalog.bodies.filter((b) => !b.legacy)) {
  writeFileSync(join(docs, "bodies", `${b.id}.md`), `# ${b.name}

${b.technology}

| Item | Valor | Fonte | Confiança |
|---|---|---|---|
${factRows(b.facts)}

Programa de exposição no app: ${b.program.note} (${b.program.basis}).
`)
}
const lensRows = catalog.lenses.map((l) => `| ${l.name} | ${l.mount} | ${l.construction} | ${l.optics.distortionPct}% | ${l.optics.vignetteEv} EV | ${l.optics.caPx} px | ${Object.entries(l.basis).map(([k, v]) => `${k}: ${v.split(" ").map((w) => (catalog.sources[w] ? `[${w}](${catalog.sources[w].url})` : w)).join(" ")}`).join("; ")} |`).join("\n")
const compatRows = [...catalog.bodies].map((b) => {
  const id = b.legacy ? b.legacy : catalog.configs.find((c) => c.body === b.id)?.id
  if (!id) return null
  const ch = choices(cat, id)
  return `| ${b.name} | ${b.format} | ${b.iso ? `${b.iso[0]}–${b.iso[1]}` : "—"} | ${ch.emulsions.map((e) => e.short).join(", ")} | ${b.mount ?? (b.fixedLens ? "fixa" : "—")} |`
}).filter(Boolean).join("\n")
const incompatible = ["brownie-hawkeye-flash (filme 620)", "instamatic-104 (cartucho 126)", "polaroid-sx70 (filme integral)", "kodak-funsaver (descartável, filme selado de fábrica)", "olympus-mju-ii (não verificamos a faixa DX numa fonte lida)", "sony-ccd-tr55, canon-sd1000, fujifilm-f30 (vídeo e digital)"]
writeFileSync(join(docs, "compatibilidade.md"), `# Corpos, lentes e filmes: compatibilidade

Gerado por \`node tool/research/build.mjs\` a partir de [\`catalog.mjs\`](../../tool/research/catalog.mjs). As regras são as do mundo real: formato do filme (135 ou 120), faixa de ISO que o corpo aceita, montagem da lente.

## Corpos × filmes

| Corpo | Formato | ISO aceito | Filmes do catálogo que entram | Lente |
|---|---|---|---|---|
${compatRows}

Não recebem filmes do catálogo: ${incompatible.join("; ")}.

O Superia X-TRA 400 só existe em 135 na folha lida (AF3-0217E), então não aparece nos corpos 120.

## Lentes

| Lente | Montagem | Construção | Distorção | Vinheta (aberta) | AC lateral | Fontes |
|---|---|---|---|---|---|---|
${lensRows}

AC lateral em px na borda de um arquivo full frame de 5616 px (5D Mark II, como nos testes do photozone). A vinheta cai com o diafragma: some em \`clearStops\` stops (leitura do texto das resenhas).
`)
console.log(`catálogo: ${catalog.configs.length} configurações, ${catalog.emulsions.length} emulsões, ${catalog.lenses.length} lentes`)
