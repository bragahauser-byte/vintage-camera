# Canon PowerShot SD1000 / Digital IXUS 70

2000s · Compacta digital, CCD 1/2,5"

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Lançamento | março de 2007 | D1 | "March 2007" | alta |
| Sensor | CCD 1/2,5", ~7,1 MP | D1 | "7.1 Megapixel, 1/2.5 inch type Charge Coupled Device (CCD)" | alta |
| Processador | DIGIC III | D2 | "DIGIC III with iSAPS technology" | alta |
| Lente | 5,8–17,4 mm (35–105 mm equiv.), f/2.8–4.9, 6 elementos em 5 grupos | D1, D2 | "5.8-17.4mm f/2.8-4.9" | alta |
| ISO | 80–1600 | D1 | "ISO 80/100/200/400/800/1600" | alta |
| Obturador | 15 s – 1/1500 s | D1 | "15-1/1500 sec." | alta |
| Flash | 0,5–3,5 m (W), 0,5–2,0 m (T) | D1 | "50cm – 3.5m (W)" | alta |
| Ruído | nenhum visível até ISO 200; ISO 400 com ruído e perda de detalhe; 1600 a evitar | D3 | "noise and slight loss of detail is apparent at ISO 400" | alta |
| Cor | natural, puxando para quente, sobretudo pele | D3 | "naturalistic bordering on warm" | alta |
| Nitidez | macia no padrão de fábrica | D3 | "The out-of-the camera images at the default setting are soft" | alta |
| Arquivo | JPEG Superfine 3072 × 2304 | D3 | "Superfine JPEG ... 3072 x 2304" | alta |

## Parâmetros implementados

Arquivo: [`parameters/canon-sd1000.json`](parameters/canon-sd1000.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact |  |
| `optics` | fact |  |
| `exposure` | fact |  |
| `flash` | fact |  |
| `sensor` | fact |  |
| `sensor.noise` | tuned | a curva segue a ordem descrita em D3; os valores não são medidos |
| `sensor.noiseReduction` | tuned |  |
| `jpeg` | approximation | Superfine; a tabela de quantização do DIGIC III não é conhecida |
| `render.tone` | tuned | curva de vídeo/JPEG com clipping duro |
| `render.color` | tuned | levemente quente (D3) |
| `render.lens` | tuned |  |
| `render.sharpen` | tuned | pouco realce: a câmera é macia de fábrica (D3) |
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
