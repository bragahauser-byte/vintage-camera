# Fujifilm FinePix F30

2000s · Compacta digital, Super CCD HR 1/1,7"

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Disponível | 31/05/2006 | J1 | "Available \| 2006-05-31" | alta |
| Sensor | Super CCD HR 1/1,7", 6,3 MP (7,6 × 5,7 mm) | J1 | "6.3MP Super CCD HR" | alta |
| Lente | Fujinon 3×, 36–108 mm equiv., f/2.8–f/5.0 | J1 | a própria página se contradiz uma vez (36–128 mm, f/8 no resumo) | média |
| ISO | 100–3200 (e 80 na lista) | J1, J2 | "Auto, 80, 100, 200, 400, 800, 1600 and 3200" | alta |
| Obturador | 1/2000 s – 15 s | J1 | "1/2000 - 15 sec" | alta |
| Vídeo | 640×480 ou 320×240 a 30 qps, com som; codec não citado | J1 | "640 x 480 or 320 x 240 pixels, both at 30fps" | alta |
| Cor | boa, leve dominante quente; vermelhos e azuis fortes um pouco supersaturados | J1 | "Slight oversaturation of strong reds and blues" | alta |
| Ruído | baixo até 800; 1600/3200 com padrão forte e borrado; aspecto 'pintado' em 3200 | J1, J2 | "a 'painted' feel" | alta |
| Redução de ruído | visível nas sombras, efeito aquarela em ISO alto | J1 | "the watercolor effect from the camera's noise reduction" | alta |
| Nitidez | razoável, com realce de borda em alto contraste | J1 | "some edge-enhancement on high-contrast subjects" | alta |
| Balanço de branco | 8 ajustes; tungstênio fica quente mesmo em Auto | J1 | "pretty warm with both the Auto and Incandescent" | alta |

## Parâmetros implementados

Arquivo: [`parameters/fujifilm-f30.json`](parameters/fujifilm-f30.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact |  |
| `optics` | fact |  |
| `exposure` | fact |  |
| `flash` | tuned | alcance do flash não lido em fonte |
| `sensor` | fact |  |
| `sensor.noise` | tuned | ordem segue J1/J2: limpo até 800, salto em 1600–3200; croma bem controlado (J1) |
| `sensor.noiseReduction` | tuned |  |
| `jpeg` | approximation |  |
| `render.tone` | tuned |  |
| `render.color` | tuned | quente, vermelhos e azuis fortes (J1); diferente da SD1000 |
| `render.lens` | tuned |  |
| `render.sharpen` | tuned | realce de borda em alto contraste (J1) |
| `render.detail` | fact |  |

| basis | significa |
|---|---|
| fact | está em fonte citada abaixo |
| derived | calculado a partir de fatos (fórmula na nota) |
| approximation | fontes divergem ou dão uma faixa; o valor fica dentro dela |
| tuned | escolha visual sem medição; pendente de A/B controlado |

## O que falta para subir a confiança

- Ler a fonte primária que ficou inacessível (ver a tabela no README).
- Fotografar as cenas de teste (`docs/camera-research/known-limitations.md#validação`) e comparar lado a lado com amostras legítimas desta câmera, com histograma e ΔE2000 na carta de cor.
