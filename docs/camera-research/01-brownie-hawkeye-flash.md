# Kodak Brownie Hawkeye Flash Model

1950s · Filme 620 (rolo), caixa com lente menisco

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Fabricação (Flash Model) | set. 1950 – jul. 1961 | B1 | "Sept 1950-July 1961: This is the Brownie Hawkeye Flash Model" | alta |
| Filme | 620 | B1 | "Film size: 620" | alta |
| Negativo | 2¼ × 2¼ pol. (6 × 6 cm), 12 poses por rolo | B1, via busca | "Picture size: 2 1/4 X 2 1/4"" ; "each roll of 620 film gives you 12 exposures" | alta |
| Lente | menisco de elemento único, ~80–81 mm | B1, B3 | "Lens: Meniscus"; "81mm f/15 uncoated Single Element Meniscus"; "Focal Length: 80mm" | média |
| Abertura | fixa; f/11, f/15 ou ~f/16 conforme a fonte | B2, B3, B4 | fontes divergem: f/11, f/15, ~f/16 | baixa |
| Obturador | rotativo, instantâneo (~1/35–1/40 s) + B | B1, B2, B3 | "Shutter: Rotary"; "I*(1/35 sec), B"; "1/40 Single Speed" | média |
| Flash | acessório externo para lâmpadas de flash (pin e rosca), sincronizado | B1 | "capable of accepting a wide range of Kodak pin and screw flash attachments" | alta |
| Foco | fixo; distância mínima não confirmada (o briefing cita ~5 pés pelo manual) | — | manual sem camada de texto; não lido | baixa |

## Parâmetros implementados

Arquivo: [`parameters/brownie-hawkeye-flash.json`](parameters/brownie-hawkeye-flash.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact | 6×6 cm (quadro útil ~56×56 mm) |
| `optics` | approximation | f/11–f/16 nas fontes; f/13 no meio da faixa |
| `exposure` | approximation | 1/35–1/40 s; ISO 100 = negativo P&B moderno de rolo médio; latitude tuned |
| `flash` | fact | acessório externo: o app usa o flash real do celular e marca a foto como 'com flash' |
| `render.tone` | tuned |  |
| `render.color` | tuned | P&B pancromático |
| `render.lens` | tuned | menisco simples: centro nítido, bordas macias (curvatura de campo); sem medição |
| `render.grain` | tuned | negativo 6×6 em cópia de contato/ampliação pequena: grão relativo ao quadro bem menor que o 35 mm. tuned |
| `render.detail` | tuned |  |

| basis | significa |
|---|---|
| fact | está em fonte citada abaixo |
| derived | calculado a partir de fatos (fórmula na nota) |
| approximation | fontes divergem ou dão uma faixa; o valor fica dentro dela |
| tuned | escolha visual sem medição; pendente de A/B controlado |

## O que falta para subir a confiança

- Ler a fonte primária que ficou inacessível (ver a tabela no README).
- Fotografar as cenas de teste (`docs/camera-research/known-limitations.md#validação`) e comparar lado a lado com amostras legítimas desta câmera, com histograma e ΔE2000 na carta de cor.
