# Kodak Instamatic 104

1960s · Cartucho 126

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Lançamento | 1965 (linha Instamatic desde 1963) | I1, via busca | Camerapedia: lançamento e preço; Instamatic desde 1963 | média |
| Filme / formato | cartucho 126, 28 × 28 mm | I1, I3, via busca | "126 cartridge film, which is a 28 x 28mm image format" | alta |
| Lente | foco fixo, f/11, 43 mm | I2, via busca | "fixed focus lens f/11, 43mm" | média |
| Obturador | 1/90 s; 1/40 s com flashcube encaixado | I1, I2 | "1/90 sec. and (with flashcube attached) 1/40 sec." | média |
| Obturador (divergência) | registro do Science Museum: 1/60 s, 1/40 s com flashcube | I3 | trecho do resultado de busca; página inacessível (HTTP 429) | baixa |
| Flash | soquete para flashcube; o avanço do filme gira o cubo | I1, briefing | "flashcube socket" | média |

## Parâmetros implementados

Arquivo: [`parameters/instamatic-104.json`](parameters/instamatic-104.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact | 28×28 mm |
| `optics` | fact |  |
| `exposure` | fact | ISO 100 para negativo colorido atual em 126 (latitude tuned) |
| `flash` | fact | 4 disparos por cubo; o app conta e gira o cubo a cada foto com flash |
| `render.tone` | tuned |  |
| `render.color` | tuned | cópia de época, levemente quente |
| `render.lens` | tuned |  |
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
