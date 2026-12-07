# Contax T2

1990s · Compacta premium, filme 35 mm

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Lente | Carl Zeiss Sonnar T* 38 mm f/2.8, 5 elementos em 4 grupos | C1 | "Carl Zeiss T* Sonnar f2.8/38mm" ; "5 elements in 4 groups" | alta |
| Abertura | f/2.8–f/16 | C1 | "Aperture range 2.8-16" | alta |
| Obturador | 1 s – 1/500 s | C1 | "Shutter speeds 1 -1/500s" | alta |
| Foco | automático ou manual, 0,7 m ao infinito | C1 | "Automatic or manual focusing from 0.7 m to infinity" | alta |
| Exposição | prioridade de abertura ou programa; central ponderada, EV 3–17 | C1 | "centre-weighted average with AE lock" | alta |
| Sensibilidade | DX ISO 25–5000 | C1 | "DX range ISO 25 - 5000" | alta |
| Flash | embutido, 0,7–3 m com ISO 100, recarga ~3,5 s | C1 | "Flashrange 0.7-3m with lSO100"; "recycling time approx. 3.5 s" | alta |
| Corpo | titânio | C1 | "titanium body" | alta |
| Anos de produção | não confirmados em fonte lida | — | PDF técnico acima de 10 MB | — |

## Parâmetros implementados

Arquivo: [`parameters/contax-t2.json`](parameters/contax-t2.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact | 35 mm, 24×36 mm |
| `optics` | fact |  |
| `exposure` | fact | ISO 400 escolhido pelo app (dentro de DX 25–5000) |
| `flash` | derived | 0,7–3 m com ISO 100 → ×√(400/100) = 6 m com ISO 400 |
| `render.tone` | tuned |  |
| `render.color` | tuned |  |
| `render.lens` | tuned | lente nítida (fonte: Sonnar T*) mas o resultado é filme, não digital limpo |
| `render.grain` | tuned |  |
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
