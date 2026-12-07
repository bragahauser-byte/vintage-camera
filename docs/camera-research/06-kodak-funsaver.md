# Kodak FunSaver

late 1980s · Descartável, filme colorido 35 mm

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Filme | ISO 800 colorido, 27 ou 39 poses | F1 | "27 or 39 exposures of ISO 800 Kodak 35mm colour film" | média |
| Lente | ~30–32 mm, ~f/10–f/11 | F1 | "roughly 30–32mm with an f/10–f/11 aperture" | média |
| Obturador | fixo, ~1/100–1/140 s | F1 | "fixed around 1/100–1/140 sec" | média |
| Foco | fixo, ~1,2 m (4 pés) ao infinito; cai fora de 1–4 m | F1 | "Focus runs from about 4 feet to infinity"; "Sharpness drops outside the 1–4 metre range" | média |
| Flash | embutido, pilha AA, eficaz até 3–4 m | F1 | "the flash is effective up to 3–4 metres" | média |
| Página do fabricante | não lida (HTTP 429) | — | pendente | — |

## Parâmetros implementados

Arquivo: [`parameters/kodak-funsaver.json`](parameters/kodak-funsaver.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact | 35 mm, 24×36 mm |
| `optics` | approximation |  |
| `exposure` | approximation | dentro das faixas da review; latitude tuned |
| `flash` | approximation |  |
| `render.tone` | tuned |  |
| `render.color` | tuned | a cor depende da exposição (ver exposure); não há dominante fixa |
| `render.lens` | tuned |  |
| `render.grain` | tuned | grão de ISO 800, maior quando a foto sai escura |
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
