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
