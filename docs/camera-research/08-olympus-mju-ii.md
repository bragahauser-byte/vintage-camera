# Olympus μ[mju:]-II / Stylus Epic

1990s · Compacta automática, filme 35 mm

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Lançamento | 1997 | O1, via busca | Wikipedia | média |
| Lente | 35 mm f/2.8 (f/2.8–f/11), 4 elementos em 4 grupos | O1, O2 | "4 elements in 4 groups" | média |
| Foco | AF ativo multifeixe, mínimo 0,35 m | O1, O2 | "focus down to 35 centimetres" | média |
| Obturador | 4 s – 1/1000 s | O1 (espelho) | fonte secundária única | baixa |
| Medição spot | não confirmada em fonte lida | — | — | — |
| Release e manual Olympus | inacessíveis (DNS / 403) | — | pendente | — |

## Parâmetros implementados

Arquivo: [`parameters/olympus-mju-ii.json`](parameters/olympus-mju-ii.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact | 35 mm, 24×36 mm |
| `optics` | fact |  |
| `exposure` | approximation |  |
| `flash` | tuned | alcance real não confirmado (manual inacessível) |
| `render.tone` | tuned |  |
| `render.color` | tuned |  |
| `render.lens` | tuned | diferente da T2: mais vinheta e cantos mais macios; sem amostras A/B ainda |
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
